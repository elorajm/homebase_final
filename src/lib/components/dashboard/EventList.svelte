<script lang="ts">
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import SectionCard from '#lib/components/ui/SectionCard.svelte';
	import { formatDate, formatTime } from '#lib/domain/format';
	import type { CalendarEvent, IsoDate, Member } from '#lib/domain/types';

	interface Props {
		events: CalendarEvent[];
		members: Member[];
		today: IsoDate;
		class?: string;
	}

	let { events, members, today, class: className = '' }: Props = $props();

	const memberById = $derived(new Map(members.map((member) => [member.id, member])));

	function when(event: CalendarEvent): string {
		const day = event.date === today ? 'Today' : formatDate(event.date);
		if (!event.startTime) return `${day}, all day`;
		return `${day}, ${formatTime(event.startTime)}`;
	}
</script>

<SectionCard
	id="upcoming-events"
	title="Upcoming events"
	description="From the household calendar"
	link={{ label: 'Calendar', href: '/(app)/calendar' }}
	class={className}
>
	{#if events.length === 0}
		<EmptyState
			title="No events coming up"
			description="Events added to the calendar appear here for the next month."
		/>
	{:else}
		<ul class="flex flex-col gap-3">
			{#each events as event (event.id)}
				{@const assignee = event.assigneeId ? memberById.get(event.assigneeId) : undefined}
				<li class="flex items-start gap-3 rounded-xl bg-mist-50 px-4 py-3">
					<span
						class="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-mist-800"
					>
						<CalendarDays class="h-4 w-4" aria-hidden="true" />
					</span>
					<div class="min-w-0">
						<p class="font-medium text-stone-900">{event.title}</p>
						<p class="text-sm text-stone-600">
							{when(event)}{#if assignee}
								· For {assignee.displayName}{/if}
						</p>
					</div>
				</li>
			{/each}
		</ul>
	{/if}
</SectionCard>
