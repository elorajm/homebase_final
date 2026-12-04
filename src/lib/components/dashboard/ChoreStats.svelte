<script lang="ts">
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import Clock from '@lucide/svelte/icons/clock';
	import ListTodo from '@lucide/svelte/icons/list-todo';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import ProgressBar from '#lib/components/ui/ProgressBar.svelte';
	import StatCard from '#lib/components/ui/StatCard.svelte';
	import type { ChoreStats } from '#lib/data/dashboard';

	interface Props {
		stats: ChoreStats;
	}

	let { stats }: Props = $props();

	const percentDone = $derived(
		stats.total === 0 ? 0 : Math.round((stats.completed / stats.total) * 100)
	);
	const overdueHint = $derived(
		stats.overdue === 0
			? 'Nothing is past due'
			: stats.overdue === 1
				? 'One chore is past due'
				: `${stats.overdue} chores are past due`
	);
</script>

<section aria-labelledby="chore-stats-heading" class="mb-6">
	<h2 id="chore-stats-heading" class="sr-only">Chore statistics</h2>
	<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
		<StatCard
			label="Total chores"
			value={String(stats.total)}
			hint="Everything on the household list"
			icon={ListTodo}
		/>
		<StatCard
			label="Pending"
			value={String(stats.pending)}
			hint="Open and due today or later"
			icon={Clock}
			tone="mist"
		/>
		<StatCard
			label="Completed"
			value={String(stats.completed)}
			hint="{percentDone}% of all chores done"
			icon={CircleCheck}
		/>
		<StatCard
			label="Overdue"
			value={String(stats.overdue)}
			hint={overdueHint}
			icon={TriangleAlert}
			tone="apricot"
		/>
	</div>
	{#if stats.total > 0}
		<div class="mt-4 flex items-center gap-3">
			<ProgressBar
				label="Chores completed"
				value={stats.completed}
				max={stats.total}
				valueText="{stats.completed} of {stats.total} chores completed"
			/>
			<span class="shrink-0 text-sm font-medium text-stone-600">{percentDone}% done</span>
		</div>
	{/if}
</section>
