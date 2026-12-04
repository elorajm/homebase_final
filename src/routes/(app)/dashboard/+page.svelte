<script lang="ts">
	import { invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';
	import ActivityFeed from '#lib/components/dashboard/ActivityFeed.svelte';
	import ChoreList from '#lib/components/dashboard/ChoreList.svelte';
	import ChoreStats from '#lib/components/dashboard/ChoreStats.svelte';
	import EventList from '#lib/components/dashboard/EventList.svelte';
	import DashboardNav from '#lib/components/dashboard/DashboardNav.svelte';
	import HouseholdOverview from '#lib/components/dashboard/HouseholdOverview.svelte';
	import WelcomeBanner from '#lib/components/dashboard/WelcomeBanner.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import PreviewNotice from '#lib/components/ui/PreviewNotice.svelte';
	import { buttonClass } from '#lib/components/ui/button-styles';
	import { DASHBOARD_DEPENDENCY } from '#lib/data';
	import NoHousehold from '#lib/components/shell/NoHousehold.svelte';
	import { SAMPLE_TODAY } from '#lib/mock/sample-data';
	import { subscribeToHousehold } from '#lib/supabase/realtime';

	let { data }: PageProps = $props();

	let busy = $state(false);
	let toggleError = $state<string | null>(null);

	const firstName = $derived(data.currentUser.displayName.split(' ')[0] ?? '');
	const dashboard = $derived(data.dashboard.status === 'ok' ? data.dashboard.data : null);

	const summary = $derived.by(() => {
		if (!dashboard) return undefined;
		const open = dashboard.todaysChores.length;
		if (open === 0) return 'Nothing needs attention today.';
		const chores = open === 1 ? 'chore needs' : 'chores need';
		const overdue = dashboard.stats.overdue;
		return overdue > 0
			? `${open} ${chores} attention today, including ${overdue} overdue.`
			: `${open} ${chores} attention today.`;
	});

	// Other members' chores, points, and events arrive through Realtime and rerun the load.
	$effect(() => {
		const client = data.supabase;
		const householdId = data.householdId;
		if (!client || !householdId) return;
		const subscription = subscribeToHousehold(
			client,
			householdId,
			['calendar_events', 'tasks', 'task_completions', 'point_transactions'],
			() => void invalidate(DASHBOARD_DEPENDENCY)
		);
		return () => subscription.unsubscribe();
	});

	async function toggleChore(taskId: string) {
		busy = true;
		toggleError = null;
		try {
			await data.sources.dashboard.toggleTask(data.householdId, taskId, data.currentUser.id);
			await invalidate(DASHBOARD_DEPENDENCY);
		} catch (error) {
			toggleError =
				error instanceof Error ? error.message : 'That change could not be saved. Try again.';
		} finally {
			busy = false;
		}
	}

	async function retry() {
		busy = true;
		try {
			await invalidate(DASHBOARD_DEPENDENCY);
		} finally {
			busy = false;
		}
	}
</script>

<svelte:head>
	<title>Dashboard · HomeBase</title>
</svelte:head>

<WelcomeBanner
	{firstName}
	householdName={dashboard?.household.name ?? 'your household'}
	today={dashboard?.today ?? SAMPLE_TODAY}
	{summary}
/>

{#if data.needsHousehold}
	<NoHousehold feature="the dashboard" />
{:else if data.dashboard.status === 'error'}
	<ErrorState title="The dashboard could not be loaded" description={data.dashboard.message}>
		<button type="button" class={buttonClass('primary')} onclick={retry} disabled={busy}>
			{busy ? 'Trying again…' : 'Try again'}
		</button>
		<a href={resolve('/(app)/dashboard')} class={buttonClass('secondary')}>
			Back to the dashboard
		</a>
	</ErrorState>
	<DashboardNav />
{:else if dashboard}
	<div class="mb-6">
		<PreviewNotice
			message="This is sample data for the interface preview. Ticking a chore updates every section, but nothing is saved."
		/>
	</div>

	{#if toggleError}
		<div class="mb-6">
			<ErrorState title="That change was not saved" description={toggleError} />
		</div>
	{/if}

	<ChoreStats stats={dashboard.stats} />

	<div class="grid gap-6 xl:grid-cols-3">
		<HouseholdOverview
			household={dashboard.household}
			members={dashboard.members}
			stats={dashboard.stats}
			currentUserId={data.currentUser.id}
			class="xl:order-2"
		/>

		<ChoreList
			id="todays-chores"
			title="Today's chores"
			description="Overdue chores come first"
			link={{ label: 'All chores', href: '/(app)/tasks' }}
			chores={dashboard.todaysChores}
			members={dashboard.members}
			today={dashboard.today}
			empty={{
				title: 'Nothing due today',
				description: 'Enjoy the quiet day, or add a chore for later in the week.'
			}}
			onToggle={toggleChore}
			{busy}
			class="xl:order-1 xl:col-span-2"
		/>

		<ChoreList
			id="upcoming-chores"
			title="Upcoming chores"
			description="Open chores due after today"
			link={{ label: 'Calendar', href: '/(app)/calendar' }}
			chores={dashboard.upcomingChores}
			members={dashboard.members}
			today={dashboard.today}
			remaining={dashboard.upcomingRemaining}
			empty={{
				title: 'Nothing scheduled',
				description: 'Chores with a future due date will appear here.'
			}}
			onToggle={toggleChore}
			{busy}
			class="xl:order-3 xl:col-span-2"
		/>

		<EventList
			events={dashboard.upcomingEvents}
			members={dashboard.members}
			today={dashboard.today}
			class="xl:order-4"
		/>

		<ActivityFeed items={dashboard.recentActivity} today={dashboard.today} class="xl:order-5" />
	</div>

	<DashboardNav />
{/if}
