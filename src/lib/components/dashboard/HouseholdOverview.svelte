<script lang="ts">
	import Avatar from '#lib/components/ui/Avatar.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import SectionCard from '#lib/components/ui/SectionCard.svelte';
	import { ROLE_LABELS } from '#lib/domain/labels';
	import type { Household } from '#lib/domain/types';
	import type { ChoreStats, MemberSummary } from '#lib/data/dashboard';

	interface Props {
		household: Household;
		members: MemberSummary[];
		stats: ChoreStats;
		currentUserId: string;
		class?: string;
	}

	let { household, members, stats, currentUserId, class: className = '' }: Props = $props();

	const openChores = $derived(stats.pending + stats.overdue);
	const byPoints = $derived([...members].sort((a, b) => b.points - a.points));
	const facts = $derived([
		{ label: 'Members', value: String(members.length) },
		{ label: 'Open chores', value: String(openChores) },
		{ label: 'Time zone', value: household.timeZone.replace(/_/g, ' ') },
		{ label: 'Currency', value: household.currencyCode }
	]);
</script>

<SectionCard
	id="household-overview"
	title={household.name}
	description="Household overview"
	link={{ label: 'Settings', href: '/(app)/household' }}
	class={className}
>
	<dl class="mb-5 grid grid-cols-2 gap-3 text-sm">
		{#each facts as fact (fact.label)}
			<div class="rounded-xl bg-stone-50 px-3 py-2">
				<dt class="text-xs font-medium text-stone-600">{fact.label}</dt>
				<dd class="mt-0.5 font-semibold text-stone-900">{fact.value}</dd>
			</div>
		{/each}
	</dl>

	{#if members.length === 0}
		<EmptyState
			title="No members yet"
			description="Invite someone from Household Settings to start sharing chores."
		/>
	{:else}
		<ul class="divide-y divide-stone-100" aria-label="Members, most points first">
			{#each byPoints as member (member.id)}
				<li class="flex items-center gap-3 py-2.5">
					<Avatar name={member.displayName} tone={member.avatarTone} size="sm" />
					<div class="min-w-0 flex-1">
						<p class="truncate text-sm font-medium text-stone-900">
							{member.displayName}
							{#if member.id === currentUserId}
								<span class="font-normal text-stone-600">(you)</span>
							{/if}
						</p>
					</div>
					{#if member.role === 'admin'}
						<Badge tone="sage">{ROLE_LABELS.admin}</Badge>
					{/if}
					<span class="w-14 text-right text-sm font-semibold text-sage-800">
						{member.points} pts
					</span>
				</li>
			{/each}
		</ul>
	{/if}
</SectionCard>
