<script lang="ts">
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { goto, invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { navigating } from '$app/state';
	import type { PageProps } from './$types';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import ConfirmDialog from '#lib/components/ui/ConfirmDialog.svelte';
	import Dialog from '#lib/components/ui/Dialog.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import PreviewNotice from '#lib/components/ui/PreviewNotice.svelte';
	import StatusMessage from '#lib/components/ui/StatusMessage.svelte';
	import { buttonClass } from '#lib/components/ui/button-styles';
	import MonthCalendar from '#lib/components/calendar/MonthCalendar.svelte';
	import EventCard from '#lib/components/calendar/EventCard.svelte';
	import AddEventForm from '#lib/components/calendar/AddEventForm.svelte';
	import NoHousehold from '#lib/components/shell/NoHousehold.svelte';
	import { CALENDAR_DEPENDENCY } from '#lib/data';
	import type { EventDraft } from '#lib/domain/drafts';
	import { canEditEvent, choresOn, eventsOn, CalendarError } from '#lib/domain/calendar';
	import { shiftDate, weekOf, type CalendarView } from '#lib/domain/dates';
	import { formatDate, formatTime } from '#lib/domain/format';
	import { RECURRENCE_LABELS } from '#lib/domain/labels';
	import type { CalendarEvent, IsoDate } from '#lib/domain/types';
	import { subscribeToHousehold } from '#lib/supabase/realtime';

	let { data }: PageProps = $props();

	let busy = $state(false);
	let notice = $state<string | null>(null);
	let actionError = $state<string | null>(null);
	let editing = $state<CalendarEvent | null>(null);
	let deleting = $state<CalendarEvent | null>(null);
	let live = $state<'connected' | 'disconnected' | null>(null);

	const calendar = $derived(data.calendar.status === 'ok' ? data.calendar.data : null);
	const memberId = $derived(data.currentUser.id);
	const today = $derived(calendar?.today ?? data.selectedDate);
	// Without a date in the URL the calendar opens on today in the household's time zone.
	const selectedDate = $derived<IsoDate>(data.dateRequested ? data.selectedDate : today);
	const view = $derived(data.view);
	const memberById = $derived(
		new Map((calendar?.members ?? []).map((member) => [member.id, member]))
	);
	const selectedEvents = $derived(calendar ? eventsOn(calendar.events, selectedDate) : []);
	const selectedChores = $derived(calendar ? choresOn(calendar.chores, selectedDate) : []);
	const week = $derived(weekOf(selectedDate));
	const loading = $derived(navigating.to?.route.id === '/(app)/calendar');

	const VIEW_LABELS: Record<CalendarView, string> = { month: 'Month', week: 'Week', day: 'Day' };
	const VIEWS: CalendarView[] = ['month', 'week', 'day'];

	function go(date: IsoDate, nextView: CalendarView = view) {
		const params = new URLSearchParams({ date, view: nextView });
		// The path comes from resolve(); only the query string is appended.
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(`${resolve('/(app)/calendar')}?${params.toString()}`, {
			replace: true,
			// Keep the person's scroll position and focused button while the range reloads.
			reset: false
		});
	}

	function move(delta: number) {
		go(shiftDate(selectedDate, view, delta));
	}

	// Keep the loaded month in step with the household's today when no date was requested.
	$effect(() => {
		if (calendar && !data.dateRequested && data.selectedDate.slice(0, 7) !== today.slice(0, 7)) {
			go(today);
		}
	});

	// Other members' changes arrive through Realtime and rerun this page's load.
	$effect(() => {
		const client = data.supabase;
		const householdId = data.householdId;
		if (!client || !householdId) return;
		const subscription = subscribeToHousehold(
			client,
			householdId,
			['calendar_events', 'tasks', 'task_completions'],
			() => void invalidate(CALENDAR_DEPENDENCY),
			{ onStatus: (status) => (live = status) }
		);
		return () => subscription.unsubscribe();
	});

	/** Runs a change, then reruns the calendar load so every list on the page follows. */
	async function perform(action: () => Promise<string | null>): Promise<boolean> {
		busy = true;
		actionError = null;
		try {
			const message = await action();
			await invalidate(CALENDAR_DEPENDENCY);
			notice = message;
			return true;
		} catch (error) {
			actionError =
				error instanceof CalendarError || error instanceof Error
					? error.message
					: 'The change could not be saved. Try again.';
			return false;
		} finally {
			busy = false;
		}
	}

	function addEvent(draft: EventDraft): Promise<boolean> {
		return perform(async () => {
			const event = await data.sources.calendar.createEvent(data.householdId, draft, memberId);
			if (event.date !== selectedDate) go(event.date);
			return `Added “${event.title}” on ${formatDate(event.date)}.`;
		});
	}

	function saveEdit(draft: EventDraft): Promise<boolean> {
		if (!editing) return Promise.resolve(false);
		const eventId = editing.id;
		return perform(async () => {
			const event = await data.sources.calendar.updateEvent(
				data.householdId,
				eventId,
				draft,
				memberId
			);
			editing = null;
			return `Updated “${event.title}”.`;
		});
	}

	function confirmDelete() {
		if (!deleting) return;
		const event = deleting;
		void perform(async () => {
			await data.sources.calendar.deleteEvent(data.householdId, event.id, memberId);
			deleting = null;
			return `Deleted “${event.title}”.`;
		});
	}

	function draftOf(event: CalendarEvent): EventDraft {
		return {
			title: event.title,
			date: event.date,
			startTime: event.startTime,
			endTime: event.endTime,
			location: event.location,
			description: event.description,
			assigneeId: event.assigneeId
		};
	}

	function editable(event: CalendarEvent): boolean {
		return canEditEvent(event, calendar?.myRole, memberId);
	}

	function countsOn(date: IsoDate): { events: number; chores: number } {
		return {
			events: calendar ? calendar.events.filter((event) => event.date === date).length : 0,
			chores: calendar ? calendar.chores.filter((chore) => chore.date === date).length : 0
		};
	}

	const rangeTitle = $derived.by(() => {
		if (view === 'day') return formatDate(selectedDate, 'long');
		if (view === 'week') {
			const first = week[0] ?? selectedDate;
			const last = week[6] ?? selectedDate;
			return `${formatDate(first)} to ${formatDate(last)}`;
		}
		return formatDate(selectedDate, 'long');
	});
</script>

<svelte:head>
	<title>Calendar · HomeBase</title>
</svelte:head>

<PageHeader
	title="Household Calendar"
	description="Events and chores for everyone in the household."
	breadcrumbs={[{ label: 'Home', href: '/(app)/dashboard' }, { label: 'Calendar' }]}
/>

<div class="mb-6 flex flex-col gap-3">
	{#if !data.persistent}
		<PreviewNotice
			message="This is sample data for the interface preview. Events you add stay on this screen and are not saved."
		/>
	{/if}
	{#if notice}
		<StatusMessage>{notice}</StatusMessage>
	{/if}
	{#if actionError && !editing && !deleting}
		<ErrorState title="That change was not applied" description={actionError} />
	{/if}
</div>

{#if data.needsHousehold}
	<NoHousehold feature="the calendar" />
{:else if data.calendar.status === 'error'}
	<ErrorState title="The calendar could not be loaded" description={data.calendar.message}>
		<button
			type="button"
			class={buttonClass('primary')}
			disabled={busy}
			onclick={() => perform(() => Promise.resolve(null))}
		>
			{busy ? 'Trying again…' : 'Try again'}
		</button>
	</ErrorState>
{:else if calendar}
	<div class="grid gap-6 xl:grid-cols-3" aria-busy={loading || busy}>
		<div class="flex flex-col gap-6 xl:col-span-2">
			<Card labelledBy="calendar-view-heading">
				<h2 id="calendar-view-heading" class="sr-only">{VIEW_LABELS[view]} view</h2>
				<div class="mb-4 flex flex-wrap items-center justify-between gap-3">
					<div class="flex flex-wrap items-center gap-2">
						<button
							type="button"
							onclick={() => go(today)}
							disabled={selectedDate === today}
							class={buttonClass('secondary', 'px-3 py-1.5 text-sm')}
						>
							Today
						</button>
						{#if view !== 'month'}
							<button
								type="button"
								onclick={() => move(-1)}
								class="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-stone-300 bg-white text-stone-700 hover:bg-stone-50"
							>
								<ChevronLeft class="h-4 w-4" aria-hidden="true" />
								<span class="sr-only">Previous {view}</span>
							</button>
							<button
								type="button"
								onclick={() => move(1)}
								class="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-stone-300 bg-white text-stone-700 hover:bg-stone-50"
							>
								<ChevronRight class="h-4 w-4" aria-hidden="true" />
								<span class="sr-only">Next {view}</span>
							</button>
							<p class="text-sm font-semibold text-stone-900" aria-live="polite">{rangeTitle}</p>
						{/if}
					</div>
					<div
						class="inline-flex rounded-xl border border-stone-300 bg-white p-0.5"
						role="group"
						aria-label="Calendar view"
					>
						{#each VIEWS as option (option)}
							<button
								type="button"
								aria-pressed={view === option}
								onclick={() => go(selectedDate, option)}
								class="rounded-lg px-3 py-1.5 text-sm font-medium transition-colors {view === option
									? 'bg-sage-700 text-white'
									: 'text-stone-700 hover:bg-stone-50'}"
							>
								{VIEW_LABELS[option]}
							</button>
						{/each}
					</div>
				</div>

				{#if view === 'month'}
					<MonthCalendar
						year={Number(selectedDate.slice(0, 4))}
						month={Number(selectedDate.slice(5, 7))}
						events={calendar.events}
						chores={calendar.chores}
						{today}
						{selectedDate}
						onSelect={(date: IsoDate) => go(date)}
						onPrevious={() => move(-1)}
						onNext={() => move(1)}
					/>
				{:else if view === 'week'}
					<ul class="grid grid-cols-7 gap-1" aria-label="Days of the week">
						{#each week as date (date)}
							{@const counts = countsOn(date)}
							<li>
								<button
									type="button"
									aria-pressed={selectedDate === date}
									aria-current={date === today ? 'date' : undefined}
									onclick={() => go(date)}
									class="flex h-20 w-full flex-col items-center gap-1 rounded-xl p-1.5 text-center transition-colors sm:h-24 {selectedDate ===
									date
										? 'bg-white ring-2 ring-sage-700'
										: 'bg-white ring-1 ring-stone-100 hover:bg-sage-50'}"
								>
									<span class="text-xs font-semibold text-stone-600">
										{formatDate(date).split(',')[0]?.split(' ')[0]}
									</span>
									<span
										class="inline-flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold {date ===
										today
											? 'bg-sage-700 text-white'
											: 'text-stone-900'}"
									>
										{Number(date.slice(8))}
									</span>
									<span class="mt-auto flex flex-wrap justify-center gap-1" aria-hidden="true">
										{#each [...Array(Math.min(counts.events, 3)).keys()] as dot (dot)}
											<span class="h-1.5 w-1.5 rounded-full bg-mist-600"></span>
										{/each}
										{#each [...Array(Math.min(counts.chores, 3)).keys()] as dot (dot)}
											<span class="h-1.5 w-1.5 rounded-full bg-apricot-500"></span>
										{/each}
									</span>
									<span class="sr-only">
										{formatDate(date, 'long')}{date === today ? ', today' : ''}, {counts.events}
										{counts.events === 1 ? 'event' : 'events'}, {counts.chores}
										{counts.chores === 1 ? 'chore' : 'chores'}
									</span>
								</button>
							</li>
						{/each}
					</ul>
				{/if}
			</Card>

			<Card labelledBy="agenda-heading">
				<div class="flex flex-wrap items-center gap-2">
					<h2 id="agenda-heading" class="text-lg font-semibold text-stone-900">
						{formatDate(selectedDate, 'long')}
					</h2>
					{#if selectedDate === today}
						<Badge tone="success">Today</Badge>
					{/if}
					{#if loading}
						<span class="text-sm text-stone-600" role="status">Loading…</span>
					{/if}
				</div>
				<div class="mt-4 flex flex-col gap-4">
					{#if selectedEvents.length === 0 && selectedChores.length === 0}
						<EmptyState
							title="Nothing scheduled"
							description="Choose another day, or add an event below."
						/>
					{/if}
					{#if selectedEvents.length > 0}
						<ul class="grid gap-4 md:grid-cols-2" aria-label="Events">
							{#each selectedEvents as event (event.id)}
								<li>
									<EventCard
										{event}
										assignee={event.assigneeId ? memberById.get(event.assigneeId) : undefined}
										onEdit={editable(event)
											? (target: CalendarEvent) => (editing = target)
											: undefined}
										onDelete={editable(event)
											? (target: CalendarEvent) => (deleting = target)
											: undefined}
										{busy}
									/>
								</li>
							{/each}
						</ul>
					{/if}
					{#if selectedChores.length > 0}
						<div>
							<h3 class="text-sm font-semibold text-stone-800">Chores due</h3>
							<ul
								class="mt-2 divide-y divide-stone-100 rounded-xl border border-stone-100 bg-white"
							>
								{#each selectedChores as chore (`${chore.taskId}-${chore.date}`)}
									{@const assignee = chore.assigneeId
										? memberById.get(chore.assigneeId)
										: undefined}
									<li class="flex items-center justify-between gap-3 px-4 py-3 text-sm">
										<div class="min-w-0">
											<p
												class="font-medium {chore.completed
													? 'text-stone-600 line-through'
													: 'text-stone-900'}"
											>
												{chore.title}
											</p>
											<p class="text-xs text-stone-600">
												{assignee ? assignee.displayName : 'Unassigned'}
												{#if chore.recurrence !== 'none'}
													· {RECURRENCE_LABELS[chore.recurrence]}{/if}
											</p>
										</div>
										<span class="shrink-0 text-stone-600">{chore.completed ? 'Done' : 'Due'}</span>
									</li>
								{/each}
							</ul>
						</div>
					{/if}
				</div>
			</Card>
		</div>

		<div class="flex flex-col gap-6">
			<Card labelledBy="upcoming-events-heading">
				<h2 id="upcoming-events-heading" class="text-lg font-semibold text-stone-900">
					Upcoming events
				</h2>
				<ul class="mt-4 flex flex-col gap-3">
					{#each calendar.upcoming as event (event.id)}
						<li>
							<button
								type="button"
								onclick={() => go(event.date, 'day')}
								class="w-full rounded-xl bg-mist-50 px-4 py-3 text-left hover:bg-mist-100"
							>
								<p class="font-medium text-stone-900">{event.title}</p>
								<p class="text-sm text-stone-600">
									{event.date === today ? 'Today' : formatDate(event.date)}{#if event.startTime}, {formatTime(
											event.startTime
										)}{:else}, all day{/if}
								</p>
							</button>
						</li>
					{:else}
						<li class="text-sm text-stone-600">No upcoming events.</li>
					{/each}
				</ul>
				{#if data.persistent}
					<p class="mt-4 text-xs text-stone-600" role="status">
						{live === 'disconnected'
							? 'Live updates are unavailable right now. Refresh to see other members’ changes.'
							: 'Changes by other members appear here automatically.'}
					</p>
				{/if}
			</Card>

			<Card id="add-event" labelledBy="add-event-heading">
				<h2 id="add-event-heading" class="text-lg font-semibold text-stone-900">Add an event</h2>
				<p class="mt-1 mb-5 text-sm text-stone-600">
					Add a dentist visit, a game, or a family dinner.
				</p>
				<AddEventForm
					defaultDate={selectedDate}
					members={calendar.members}
					onAdd={addEvent}
					{busy}
					persistent={data.persistent}
				/>
			</Card>
		</div>
	</div>

	<Dialog
		id="edit-event"
		open={editing !== null}
		title="Edit event"
		description={editing ? `Changes to “${editing.title}” apply for every member.` : undefined}
		onClose={() => {
			if (!busy) editing = null;
		}}
	>
		{#if actionError && editing}
			<p role="alert" class="mb-4 text-sm font-medium text-apricot-800">{actionError}</p>
		{/if}
		{#if editing}
			{#key editing.id}
				<AddEventForm
					idPrefix="edit-event"
					defaultDate={editing.date}
					members={calendar.members}
					initial={draftOf(editing)}
					submitLabel="Save changes"
					onAdd={saveEdit}
					onCancel={() => (editing = null)}
					{busy}
					persistent={data.persistent}
				/>
			{/key}
		{/if}
	</Dialog>

	<ConfirmDialog
		id="delete-event"
		open={deleting !== null}
		title={deleting ? `Delete “${deleting.title}”?` : 'Delete event?'}
		description="The event is removed from the calendar for every member. This cannot be undone."
		confirmLabel="Delete event"
		tone="danger"
		{busy}
		error={deleting ? actionError : null}
		onConfirm={confirmDelete}
		onCancel={() => {
			if (!busy) deleting = null;
		}}
	/>
{/if}
