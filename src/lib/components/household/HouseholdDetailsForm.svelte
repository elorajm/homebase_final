<script lang="ts">
	import FormField from '#lib/components/ui/FormField.svelte';
	import { INPUT_CLASS } from '#lib/components/ui/form-styles';
	import { buttonClass } from '#lib/components/ui/button-styles';
	import type { HouseholdDraft } from '#lib/domain/drafts';
	import {
		CURRENCIES,
		HOUSEHOLD_NAME_MAX,
		TIME_ZONES,
		validateHouseholdDraft,
		type HouseholdFieldErrors
	} from '#lib/domain/household';

	interface Props {
		/** Keeps field IDs unique when the form appears twice on one page. */
		idPrefix: string;
		initial: HouseholdDraft;
		submitLabel: string;
		/** Read-only view for members who cannot edit. */
		disabled?: boolean;
		busy?: boolean;
		onSubmit: (draft: HouseholdDraft) => void;
		onCancel?: () => void;
	}

	let {
		idPrefix,
		initial,
		submitLabel,
		disabled = false,
		busy = false,
		onSubmit,
		onCancel
	}: Props = $props();

	// svelte-ignore state_referenced_locally
	let name = $state(initial.name);
	// svelte-ignore state_referenced_locally
	let timeZone = $state(initial.timeZone);
	// svelte-ignore state_referenced_locally
	let currencyCode = $state(initial.currencyCode);
	let errors = $state<HouseholdFieldErrors>({});

	const locked = $derived(disabled || busy);

	function submit(event: SubmitEvent) {
		event.preventDefault();
		const checked = validateHouseholdDraft({ name, timeZone, currencyCode });
		if (!checked.ok) {
			errors = checked.errors;
			return;
		}
		errors = {};
		name = checked.value.name;
		onSubmit(checked.value);
	}
</script>

<form novalidate onsubmit={submit} class="grid gap-5 sm:grid-cols-2">
	<div class="sm:col-span-2">
		<FormField
			id="{idPrefix}-name"
			label="Household name"
			error={errors.name}
			hint="Up to {HOUSEHOLD_NAME_MAX} characters."
		>
			{#snippet children({ id, describedBy, invalid })}
				<input
					{id}
					type="text"
					bind:value={name}
					maxlength={HOUSEHOLD_NAME_MAX}
					disabled={locked}
					required
					aria-describedby={describedBy}
					aria-invalid={invalid}
					class={INPUT_CLASS}
				/>
			{/snippet}
		</FormField>
	</div>

	<FormField
		id="{idPrefix}-timezone"
		label="Time zone"
		hint="Used for due dates and the calendar."
		error={errors.timeZone}
	>
		{#snippet children({ id, describedBy, invalid })}
			<select
				{id}
				bind:value={timeZone}
				disabled={locked}
				aria-describedby={describedBy}
				aria-invalid={invalid}
				class={INPUT_CLASS}
			>
				{#each TIME_ZONES as zone (zone)}
					<option value={zone}>{zone.replace(/_/g, ' ')}</option>
				{/each}
			</select>
		{/snippet}
	</FormField>

	<FormField
		id="{idPrefix}-currency"
		label="Currency"
		hint="Used for expense totals."
		error={errors.currencyCode}
	>
		{#snippet children({ id, describedBy, invalid })}
			<select
				{id}
				bind:value={currencyCode}
				disabled={locked}
				aria-describedby={describedBy}
				aria-invalid={invalid}
				class={INPUT_CLASS}
			>
				{#each CURRENCIES as code (code)}
					<option value={code}>{code}</option>
				{/each}
			</select>
		{/snippet}
	</FormField>

	{#if !disabled}
		<div class="flex flex-col-reverse gap-2 sm:col-span-2 sm:flex-row sm:justify-end">
			{#if onCancel}
				<button type="button" onclick={onCancel} disabled={busy} class={buttonClass('secondary')}>
					Cancel
				</button>
			{/if}
			<button type="submit" disabled={busy} class={buttonClass('primary')}>
				{busy ? 'Saving…' : submitLabel}
			</button>
		</div>
	{/if}
</form>
