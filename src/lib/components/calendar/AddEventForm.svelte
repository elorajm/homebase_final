<script lang="ts">
	import type { EventDraft } from '#lib/domain/drafts';
	import FormField from '#lib/components/ui/FormField.svelte';
	import StatusMessage from '#lib/components/ui/StatusMessage.svelte';
	import { buttonClass } from '#lib/components/ui/button-styles';
	import { CHECKBOX_CLASS, INPUT_CLASS } from '#lib/components/ui/form-styles';
	import {
		EVENT_DESCRIPTION_MAX,
		EVENT_LOCATION_MAX,
		EVENT_TITLE_MAX,
		endsNextDay,
		validateEventDraft,
		type EventFieldErrors
	} from '#lib/domain/calendar';
	import type { IsoDate, Member } from '#lib/domain/types';

	interface Props {
		/** The date a new event starts on, usually the day selected in the calendar. */
		defaultDate: IsoDate;
		members: Member[];
		/**
		 * Receives a valid draft. Return `false` (or reject) to keep the entered values, for
		 * example when the data source refuses the change.
		 */
		onAdd: (draft: EventDraft) => void | boolean | Promise<void | boolean>;
		/** Existing values when editing. Without it the form creates an event and resets after. */
		initial?: EventDraft;
		submitLabel?: string;
		onCancel?: () => void;
		busy?: boolean;
		/** Keeps field IDs unique when the form appears twice on one page. */
		idPrefix?: string;
		/** True when changes are saved to the household's calendar, false in the sample preview. */
		persistent?: boolean;
	}

	let {
		defaultDate,
		members,
		onAdd,
		initial,
		submitLabel = 'Add event',
		onCancel,
		busy = false,
		idPrefix = 'event',
		persistent = true
	}: Props = $props();

	// svelte-ignore state_referenced_locally
	const editing = initial !== undefined;

	// svelte-ignore state_referenced_locally
	let title = $state(initial?.title ?? '');
	// svelte-ignore state_referenced_locally
	let date = $state<IsoDate>(initial?.date ?? defaultDate);
	// svelte-ignore state_referenced_locally
	let allDay = $state(initial ? initial.startTime === null : false);
	// svelte-ignore state_referenced_locally
	let startTime = $state(initial?.startTime ?? '18:00');
	// svelte-ignore state_referenced_locally
	let endTime = $state(initial?.endTime ?? '19:00');
	// svelte-ignore state_referenced_locally
	let location = $state(initial?.location ?? '');
	// svelte-ignore state_referenced_locally
	let description = $state(initial?.description ?? '');
	// svelte-ignore state_referenced_locally
	let assigneeId = $state(initial?.assigneeId ?? '');

	let errors = $state<EventFieldErrors>({});
	let saved = $state(false);
	let submitting = $state(false);
	let touchedDate = $state(false);

	const locked = $derived(busy || submitting);
	const crossesMidnight = $derived(
		!allDay && endsNextDay({ startTime: startTime || null, endTime: endTime || null })
	);

	// A new event follows the selected day until the person picks a date themselves.
	$effect(() => {
		if (!editing && !touchedDate) date = defaultDate;
	});

	function reset() {
		title = '';
		location = '';
		description = '';
		assigneeId = '';
		allDay = false;
		touchedDate = false;
	}

	async function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		saved = false;
		const checked = validateEventDraft(
			{
				title,
				date,
				startTime: allDay ? null : startTime || null,
				endTime: allDay ? null : endTime || null,
				location,
				description,
				assigneeId: assigneeId === '' ? null : assigneeId
			},
			members.map((member) => member.id)
		);
		if (!checked.ok) {
			errors = checked.errors;
			return;
		}
		errors = {};

		submitting = true;
		try {
			const accepted = (await onAdd(checked.value)) !== false;
			if (!accepted || editing) return;
			reset();
			saved = true;
		} catch {
			// The page reports the failure. Keep the values so they can be corrected or retried.
		} finally {
			submitting = false;
		}
	}
</script>

<form
	novalidate
	onsubmit={handleSubmit}
	class="grid gap-5 sm:grid-cols-2"
	aria-describedby={editing ? undefined : `${idPrefix}-note`}
>
	<div class="sm:col-span-2">
		<FormField id="{idPrefix}-title" label="Event title" error={errors.title}>
			{#snippet children({ id, describedBy, invalid })}
				<input
					{id}
					type="text"
					bind:value={title}
					required
					maxlength={EVENT_TITLE_MAX}
					autocomplete="off"
					placeholder="For example, Piano lesson"
					disabled={locked}
					aria-describedby={describedBy}
					aria-invalid={invalid}
					class={INPUT_CLASS}
				/>
			{/snippet}
		</FormField>
	</div>

	<FormField id="{idPrefix}-date" label="Date" error={errors.date}>
		{#snippet children({ id, describedBy, invalid })}
			<input
				{id}
				type="date"
				bind:value={date}
				oninput={() => (touchedDate = true)}
				required
				disabled={locked}
				aria-describedby={describedBy}
				aria-invalid={invalid}
				class={INPUT_CLASS}
			/>
		{/snippet}
	</FormField>

	<div class="flex items-end">
		<label class="inline-flex items-center gap-2 text-sm font-medium text-stone-800">
			<input type="checkbox" bind:checked={allDay} disabled={locked} class={CHECKBOX_CLASS} />
			All-day event
		</label>
	</div>

	{#if !allDay}
		<FormField id="{idPrefix}-start" label="Starts" error={errors.time}>
			{#snippet children({ id, describedBy, invalid })}
				<input
					{id}
					type="time"
					bind:value={startTime}
					required
					disabled={locked}
					aria-describedby={describedBy}
					aria-invalid={invalid}
					class={INPUT_CLASS}
				/>
			{/snippet}
		</FormField>

		<FormField
			id="{idPrefix}-end"
			label="Ends"
			hint={crossesMidnight ? 'Ends the next morning, after midnight.' : undefined}
		>
			{#snippet children({ id, describedBy, invalid })}
				<input
					{id}
					type="time"
					bind:value={endTime}
					required
					disabled={locked}
					aria-describedby={describedBy}
					aria-invalid={invalid}
					class={INPUT_CLASS}
				/>
			{/snippet}
		</FormField>
	{/if}

	<FormField id="{idPrefix}-assignee" label="For (optional)" error={errors.assigneeId}>
		{#snippet children({ id, describedBy, invalid })}
			<select
				{id}
				bind:value={assigneeId}
				disabled={locked}
				aria-describedby={describedBy}
				aria-invalid={invalid}
				class={INPUT_CLASS}
			>
				<option value="">Whole household</option>
				{#each members as member (member.id)}
					<option value={member.id}>{member.displayName}</option>
				{/each}
			</select>
		{/snippet}
	</FormField>

	<FormField id="{idPrefix}-location" label="Location (optional)" error={errors.location}>
		{#snippet children({ id, describedBy, invalid })}
			<input
				{id}
				type="text"
				bind:value={location}
				maxlength={EVENT_LOCATION_MAX}
				disabled={locked}
				aria-describedby={describedBy}
				aria-invalid={invalid}
				class={INPUT_CLASS}
			/>
		{/snippet}
	</FormField>

	<div class="sm:col-span-2">
		<FormField id="{idPrefix}-description" label="Notes (optional)" error={errors.description}>
			{#snippet children({ id, describedBy, invalid })}
				<textarea
					{id}
					bind:value={description}
					rows="2"
					maxlength={EVENT_DESCRIPTION_MAX}
					disabled={locked}
					aria-describedby={describedBy}
					aria-invalid={invalid}
					class={INPUT_CLASS}></textarea>
			{/snippet}
		</FormField>
	</div>

	<div class="flex flex-col gap-3 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
		{#if editing}
			<p class="text-xs text-stone-600">Changes apply for every member of the household.</p>
		{:else}
			<p id="{idPrefix}-note" class="text-xs text-stone-600">
				{persistent
					? 'Everyone in the household sees the event.'
					: 'Preview only. The event is shown on this screen and is not saved.'}
			</p>
		{/if}
		<div class="flex flex-col-reverse gap-2 sm:flex-row">
			{#if onCancel}
				<button type="button" onclick={onCancel} disabled={locked} class={buttonClass('secondary')}>
					Cancel
				</button>
			{/if}
			<button type="submit" disabled={locked} class={buttonClass('primary', 'px-5')}>
				{locked ? 'Saving…' : submitLabel}
			</button>
		</div>
	</div>

	{#if saved}
		<div class="sm:col-span-2">
			<StatusMessage>
				{persistent ? 'Event added.' : 'Event added to this preview. It is not saved.'}
			</StatusMessage>
		</div>
	{/if}
</form>
