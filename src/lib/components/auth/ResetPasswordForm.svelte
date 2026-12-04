<script lang="ts">
	import { resolve } from '$app/paths';
	import FormField from '#lib/components/ui/FormField.svelte';
	import PreviewNotice from '#lib/components/ui/PreviewNotice.svelte';
	import { INPUT_CLASS } from '#lib/components/ui/form-styles';
	import { AUTH_MESSAGES, describeAuthResult } from '#lib/auth/messages';
	import { getAuthConnection, getAuthProvider } from '#lib/auth/context';
	import type { AuthProvider, AuthResult } from '#lib/auth/types';
	import {
		MIN_PASSWORD_LENGTH,
		validateNewPassword,
		validatePasswordConfirmation
	} from '#lib/auth/validation';

	interface Props {
		/** Defaults to the provider set by the root layout. Tests pass a fake here. */
		provider?: AuthProvider;
	}

	let { provider = getAuthProvider() }: Props = $props();
	const connected = getAuthConnection();

	let password = $state('');
	let confirmation = $state('');
	let errors = $state<{ password?: string; confirmation?: string }>({});
	let notice = $state<string | undefined>();
	let updated = $state(false);
	let busy = $state(false);

	async function submit() {
		const next = {
			password: validateNewPassword(password),
			confirmation: validatePasswordConfirmation(password, confirmation)
		};
		errors = next;
		notice = undefined;
		if (next.password || next.confirmation) return;

		busy = true;
		try {
			const result: AuthResult = await provider.updatePassword(password);
			updated = result.status === 'succeeded';
			notice = describeAuthResult(result, AUTH_MESSAGES.passwordUpdate);
		} finally {
			busy = false;
		}
	}

	function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		void submit();
	}
</script>

<form
	novalidate
	onsubmit={handleSubmit}
	class="flex flex-col gap-5"
	aria-describedby="new-password-note"
>
	<FormField
		id="new-password"
		label="New password"
		hint="At least {MIN_PASSWORD_LENGTH} characters."
		error={errors.password}
	>
		{#snippet children({ id, describedBy, invalid })}
			<input
				{id}
				type="password"
				bind:value={password}
				required
				autocomplete="new-password"
				aria-describedby={describedBy}
				aria-invalid={invalid}
				class={INPUT_CLASS}
			/>
		{/snippet}
	</FormField>

	<FormField id="new-password-confirm" label="Confirm new password" error={errors.confirmation}>
		{#snippet children({ id, describedBy, invalid })}
			<input
				{id}
				type="password"
				bind:value={confirmation}
				required
				autocomplete="new-password"
				aria-describedby={describedBy}
				aria-invalid={invalid}
				class={INPUT_CLASS}
			/>
		{/snippet}
	</FormField>

	<button
		type="submit"
		disabled={busy || updated}
		class="inline-flex w-full items-center justify-center rounded-xl bg-sage-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-sage-800 disabled:cursor-not-allowed disabled:opacity-60"
	>
		Save new password
	</button>

	<p id="new-password-note" class="text-xs text-stone-600">
		{#if connected()}Your new password is sent to the sign-in service. This preview does not store
			it.{:else}Password changes are not connected in this preview. Nothing you type here is sent or
			stored.{/if}
	</p>

	{#if notice}
		<PreviewNotice message={notice} />
	{/if}

	{#if updated}
		<a
			href={resolve('/(app)/dashboard')}
			class="text-center text-sm font-semibold text-mist-800 hover:underline"
		>
			Continue to your dashboard
		</a>
	{/if}
</form>
