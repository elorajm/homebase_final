<script lang="ts">
	import MapPin from '@lucide/svelte/icons/map-pin';
	import Clock from '@lucide/svelte/icons/clock';
	import UserRound from '@lucide/svelte/icons/user-round';
	import { buttonClass } from '#lib/components/ui/button-styles';
	import { formatDate, formatTime } from '#lib/domain/format';
	import type { CalendarEvent, Member } from '#lib/domain/types';

	interface Props {
		event: CalendarEvent;
		/** The member the event is for, when it has one. */
		assignee?: Member;
		/** Shown when the current person may change the event. */
		onEdit?: (event: CalendarEvent) => void;
		onDelete?: (event: CalendarEvent) => void;
		busy?: boolean;
	}

	let { event, assignee, onEdit, onDelete, busy = false }: Props = $props();

	const timeLabel = $derived(
		event.startTime && event.endTime
			? `${formatTime(event.startTime)} to ${formatTime(event.endTime)}${event.endsNextDay ? ' the next day' : ''}`
			: 'All day'
	);
</script>

<article
	aria-labelledby="event-{event.id}-title"
	class="rounded-2xl border border-mist-100 bg-white p-5 shadow-sm"
>
	<p class="text-xs font-semibold tracking-wide text-mist-800 uppercase">
		{formatDate(event.date, 'long')}
	</p>
	<h3 id="event-{event.id}-title" class="mt-1 text-base font-semibold text-stone-900">
		{event.title}
	</h3>
	<ul class="mt-3 flex flex-col gap-1.5 text-sm text-stone-700">
		<li class="flex items-center gap-2">
			<Clock class="h-4 w-4 shrink-0 text-stone-600" aria-hidden="true" />
			<span>{timeLabel}</span>
		</li>
		{#if event.location}
			<li class="flex items-center gap-2">
				<MapPin class="h-4 w-4 shrink-0 text-stone-600" aria-hidden="true" />
				<span>{event.location}</span>
			</li>
		{/if}
		{#if assignee}
			<li class="flex items-center gap-2">
				<UserRound class="h-4 w-4 shrink-0 text-stone-600" aria-hidden="true" />
				<span>For {assignee.displayName}</span>
			</li>
		{/if}
	</ul>
	{#if event.description}
		<p class="mt-3 border-t border-stone-100 pt-3 text-sm text-stone-600">{event.description}</p>
	{/if}
	{#if onEdit || onDelete}
		<div class="mt-4 flex flex-wrap gap-2 border-t border-stone-100 pt-3">
			{#if onEdit}
				<button
					type="button"
					disabled={busy}
					onclick={() => onEdit(event)}
					class={buttonClass('secondary', 'px-3 py-1.5 text-sm')}
				>
					Edit<span class="sr-only"> {event.title}</span>
				</button>
			{/if}
			{#if onDelete}
				<button
					type="button"
					disabled={busy}
					onclick={() => onDelete(event)}
					class="rounded-lg px-3 py-1.5 text-sm font-medium text-apricot-800 hover:bg-apricot-50 disabled:opacity-50"
				>
					Delete<span class="sr-only"> {event.title}</span>
				</button>
			{/if}
		</div>
	{/if}
</article>
