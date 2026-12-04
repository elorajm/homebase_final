<script lang="ts">
	import Avatar from '#lib/components/ui/Avatar.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import SectionCard from '#lib/components/ui/SectionCard.svelte';
	import { formatDate } from '#lib/domain/format';
	import type { IsoDate } from '#lib/domain/types';
	import type { ActivityItem } from '#lib/data/dashboard';

	interface Props {
		items: ActivityItem[];
		today: IsoDate;
		class?: string;
	}

	let { items, today, class: className = '' }: Props = $props();

	function when(date: IsoDate): string {
		return date === today ? 'Today' : formatDate(date);
	}
</script>

<SectionCard
	id="recent-activity"
	title="Recent activity"
	description="Chores finished or reopened, newest first"
	link={{ label: 'Leaderboard', href: '/(app)/leaderboard' }}
	class={className}
>
	{#if items.length === 0}
		<EmptyState
			title="No activity yet"
			description="Finished chores and their points will show up here."
		/>
	{:else}
		<ol class="divide-y divide-stone-100">
			{#each items as item (item.id)}
				<li class="flex items-start gap-3 py-3">
					<Avatar name={item.memberName} tone={item.avatarTone} size="sm" />
					<div class="min-w-0 flex-1">
						<p class="text-sm text-stone-900">
							<span class="font-medium">{item.memberName}</span>
							{item.kind === 'completed' ? 'completed' : 'reopened'}
							<span class="font-medium">{item.taskTitle}</span>
						</p>
						<p class="mt-0.5 text-xs text-stone-600">{when(item.occurredOn)}</p>
					</div>
					<Badge tone={item.kind === 'completed' ? 'success' : 'warning'}>
						{item.points > 0 ? '+' : ''}{item.points} pts
					</Badge>
				</li>
			{/each}
		</ol>
	{/if}
</SectionCard>
