<script lang="ts">
	import type { TaskDraft } from '#lib/domain/drafts';
	import FormField from '#lib/components/ui/FormField.svelte';
	import { INPUT_CLASS } from '#lib/components/ui/form-styles';
	import StatusMessage from '#lib/components/ui/StatusMessage.svelte';
	import { buttonClass } from '#lib/components/ui/button-styles';
	import { RECURRENCE_LABELS } from '#lib/domain/labels';
	import {
		TASK_DESCRIPTION_MAX,
		TASK_POINTS_MAX,
		TASK_TITLE_MAX,
		validateTaskDraft,
		type TaskFieldErrors
	} from '#lib/domain/tasks';
	import { PRIORITY_LABELS } from '#lib/components/ui/tones';
	import type { Member, TaskPriority, TaskRecurrence } from '#lib/domain/types';

	interface Props {
		members: Member[];
		/**
		 * Receives a valid draft. Return `false` (or reject) to keep the entered values, for
		 * example when the data source refuses the change.
		 */
		onAdd: (draft: TaskDraft) => void | boolean | Promise<void | boolean>;
		/** Existing values when editing. Without it the form creates a task and resets after. */
		initial?: TaskDraft;
		submitLabel?: string;
		onCancel?: () => void;
		busy?: boolean;
		/** Keeps field IDs unique when the form appears twice on one page. */
		idPrefix?: string;
	}

	let {
		members,
		onAdd,
		initial,
		submitLabel = 'Add task',
		onCancel,
		busy = false,
		idPrefix = 'task'
	}: Props = $props();

	const editing = initial !== undefined;

	// svelte-ignore state_referenced_locally
	let title = $state(initial?.title ?? '');
	// svelte-ignore state_referenced_locally
	let description = $state(initial?.description ?? '');
	// svelte-ignore state_referenced_locally
	let assigneeId = $state(initial?.assigneeId ?? '');
	// svelte-ignore state_referenced_locally
	let dueDate = $state(initial?.dueDate ?? '');
	// svelte-ignore state_referenced_locally
	let priority = $state<TaskPriority>(initial?.priority ?? 'medium');
	// svelte-ignore state_referenced_locally
	let recurrence = $state<TaskRecurrence>(initial?.recurrence ?? 'none');
	// A number input binds a number, or null while the field is empty.
	// svelte-ignore state_referenced_locally
	let points = $state<number | null>(initial?.pointsValue ?? 5);

	let errors = $state<TaskFieldErrors>({});
	let saved = $state(false);
	let submitting = $state(false);

	const PRIORITIES: TaskPriority[] = ['high', 'medium', 'low'];
	const RECURRENCES: TaskRecurrence[] = ['none', 'daily', 'weekly', 'monthly'];
	const locked = $derived(busy || submitting);

	function reset() {
		title = '';
		description = '';
		assigneeId = '';
		dueDate = '';
		priority = 'medium';
		recurrence = 'none';
		points = 5;
	}

	async function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		saved = false;
		const checked = validateTaskDraft(
			{
				title,
				description,
				assigneeId: assigneeId === '' ? null : assigneeId,
				priority,
				pointsValue: points ?? Number.NaN,
				dueDate,
				recurrence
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
	aria-describedby={editing ? undefined : 'add-task-note'}
>
	<div class="sm:col-span-2">
		<FormField id="{idPrefix}-title" label="Task title" error={errors.title}>
			{#snippet children({ id, describedBy, invalid })}
				<input
					{id}
					type="text"
					bind:value={title}
					required
					maxlength={TASK_TITLE_MAX}
					autocomplete="off"
					placeholder="For example, Vacuum the stairs"
					disabled={locked}
					aria-describedby={describedBy}
					aria-invalid={invalid}
					class={INPUT_CLASS}
				/>
			{/snippet}
		</FormField>
	</div>

	<div class="sm:col-span-2">
		<FormField id="{idPrefix}-description" label="Details (optional)" error={errors.description}>
			{#snippet children({ id, describedBy, invalid })}
				<textarea
					{id}
					bind:value={description}
					rows="3"
					maxlength={TASK_DESCRIPTION_MAX}
					disabled={locked}
					aria-describedby={describedBy}
					aria-invalid={invalid}
					class={INPUT_CLASS}></textarea>
			{/snippet}
		</FormField>
	</div>

	<FormField id="{idPrefix}-assignee" label="Assign to" error={errors.assigneeId}>
		{#snippet children({ id, describedBy, invalid })}
			<select
				{id}
				bind:value={assigneeId}
				disabled={locked}
				aria-describedby={describedBy}
				aria-invalid={invalid}
				class={INPUT_CLASS}
			>
				<option value="">Unassigned</option>
				{#each members as member (member.id)}
					<option value={member.id}>{member.displayName}</option>
				{/each}
			</select>
		{/snippet}
	</FormField>

	<FormField id="{idPrefix}-due" label="Due date" error={errors.dueDate}>
		{#snippet children({ id, describedBy, invalid })}
			<input
				{id}
				type="date"
				bind:value={dueDate}
				required
				disabled={locked}
				aria-describedby={describedBy}
				aria-invalid={invalid}
				class={INPUT_CLASS}
			/>
		{/snippet}
	</FormField>

	<fieldset class="flex flex-col gap-2" disabled={locked}>
		<legend class="text-sm font-medium text-stone-800">Priority</legend>
		<div class="flex flex-wrap gap-2">
			{#each PRIORITIES as option (option)}
				<label
					class="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm has-[:checked]:border-sage-700 has-[:checked]:bg-sage-50 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-mist-300"
				>
					<input
						type="radio"
						name="{idPrefix}-priority"
						value={option}
						bind:group={priority}
						class="text-sage-700 focus:ring-mist-200"
					/>
					{PRIORITY_LABELS[option].replace(' priority', '')}
				</label>
			{/each}
		</div>
	</fieldset>

	<FormField
		id="{idPrefix}-points"
		label="Points"
		hint="Whole number from 0 to {TASK_POINTS_MAX}. Awarded to the assignee on completion."
		error={errors.pointsValue}
	>
		{#snippet children({ id, describedBy, invalid })}
			<input
				{id}
				type="number"
				min="0"
				max={TASK_POINTS_MAX}
				step="1"
				inputmode="numeric"
				bind:value={points}
				disabled={locked}
				aria-describedby={describedBy}
				aria-invalid={invalid}
				class={INPUT_CLASS}
			/>
		{/snippet}
	</FormField>

	<FormField id="{idPrefix}-recurrence" label="Repeats">
		{#snippet children({ id, describedBy })}
			<select
				{id}
				bind:value={recurrence}
				disabled={locked}
				aria-describedby={describedBy}
				class={INPUT_CLASS}
			>
				{#each RECURRENCES as option (option)}
					<option value={option}>{RECURRENCE_LABELS[option]}</option>
				{/each}
			</select>
		{/snippet}
	</FormField>

	<div class="flex flex-col gap-3 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
		{#if editing}
			<p class="text-xs text-stone-600">
				Changing the points does not alter awards already recorded.
			</p>
		{:else}
			<p id="add-task-note" class="text-xs text-stone-600">
				Preview only. The task is added to this screen and is not saved.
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
			<StatusMessage>Task added to this preview. It is not saved.</StatusMessage>
		</div>
	{/if}
</form>
