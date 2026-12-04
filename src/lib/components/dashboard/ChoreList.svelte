<script lang="ts">
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import SectionCard from '#lib/components/ui/SectionCard.svelte';
	import TaskCard from '#lib/components/tasks/TaskCard.svelte';
	import type { AppRoute } from '#lib/routes';
	import type { IsoDate, Member, Task } from '#lib/domain/types';

	interface Props {
		id: string;
		title: string;
		description?: string;
		link?: { label: string; href: AppRoute };
		chores: Task[];
		members: Member[];
		today: IsoDate;
		/** Chores that exist but were left out of `chores` to keep the list short. */
		remaining?: number;
		empty: { title: string; description: string };
		onToggle: (taskId: string) => void;
		/** True while a toggle is being saved, so the checkboxes cannot be double-clicked. */
		busy?: boolean;
		class?: string;
	}

	let {
		id,
		title,
		description,
		link,
		chores,
		members,
		today,
		remaining = 0,
		empty,
		onToggle,
		busy = false,
		class: className = ''
	}: Props = $props();

	const memberById = $derived(new Map(members.map((member) => [member.id, member])));
</script>

<SectionCard {id} {title} {description} {link} class={className}>
	{#if chores.length === 0}
		<EmptyState title={empty.title} description={empty.description} />
	{:else}
		<ul class="flex flex-col gap-3" aria-busy={busy}>
			{#each chores as chore (chore.id)}
				<li>
					<TaskCard
						task={chore}
						assignee={memberById.get(chore.assigneeId ?? '')}
						{today}
						onToggle={busy ? () => {} : onToggle}
						compact
					/>
				</li>
			{/each}
		</ul>
		{#if remaining > 0}
			<p class="mt-3 text-sm text-stone-600">
				and {remaining} more {remaining === 1 ? 'chore' : 'chores'} after these
			</p>
		{/if}
	{/if}
</SectionCard>
