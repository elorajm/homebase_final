<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import FormField from '#lib/components/ui/FormField.svelte';
	import PreviewNotice from '#lib/components/ui/PreviewNotice.svelte';
	import { INPUT_CLASS } from '#lib/components/ui/form-styles';
	import { AUTH_MESSAGES, describeAuthResult } from '#lib/auth/messages';
	import { getAuthConnection, getAuthProvider } from '#lib/auth/context';
	import type { AuthProvider } from '#lib/auth/types';
	import { validateEmail, validateSignInPassword } from '#lib/auth/validation';

	interface Props {
		/** Defaults to the provider set by the root layout. Tests pass a fake here. */
		provider?: AuthProvider;
		/** Where to go after a successful sign-in. The sign-in page passes a checked in-app path. */
		nextPath?: string;
	}

	let { provider = getAuthProvider(), nextPath = resolve('/(app)/dashboard') }: Props = $props();
	const connected = getAuthConnection();

	let email = $state('');
	let password = $state('');
	let errors = $state<{ email?: string; password?: string }>({});
	let notice = $state<string | undefined>();
	let busy = $state(false);

	async function submit() {
		const next = {
			email: validateEmail(email),
			password: validateSignInPassword(password)
		};
		errors = next;
		notice = undefined;
		if (next.email || next.password) return;

		busy = true;
		try {
			const result = await provider.signIn({ email: email.trim(), password });
			if (result.status === 'succeeded' && result.next === 'signed-in') {
				// nextPath is a runtime value, so resolve() cannot type it. The sign-in page has already
				// limited it to a path inside the application with safeNextPath.
				// eslint-disable-next-line svelte/no-navigation-without-resolve
				await goto(nextPath, { invalidateAll: true });
				return;
			}
			notice = describeAuthResult(result, AUTH_MESSAGES.signIn);
		} finally {
			busy = false;
		}
	}

	function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		void submit();
	}
</script>

<form novalidate onsubmit={handleSubmit} class="flex flex-col gap-5" aria-describedby="login-note">
	<FormField id="login-email" label="Email address" error={errors.email}>
		{#snippet children({ id, describedBy, invalid })}
			<input
				{id}
				type="email"
				bind:value={email}
				required
				autocomplete="email"
				placeholder="name@example.com"
				aria-describedby={describedBy}
				aria-invalid={invalid}
				class={INPUT_CLASS}
			/>
		{/snippet}
	</FormField>

	<FormField id="login-password" label="Password" error={errors.password}>
		{#snippet children({ id, describedBy, invalid })}
			<input
				{id}
				type="password"
				bind:value={password}
				required
				autocomplete="current-password"
				aria-describedby={describedBy}
				aria-invalid={invalid}
				class={INPUT_CLASS}
			/>
		{/snippet}
	</FormField>

	<div class="-mt-2 flex justify-end">
		<a
			href={resolve('/(auth)/forgot-password')}
			class="text-sm font-medium text-mist-800 hover:underline"
		>
			Forgot password?
		</a>
	</div>

	<button
		type="submit"
		disabled={busy}
		class="inline-flex w-full items-center justify-center rounded-xl bg-sage-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-sage-800 disabled:cursor-not-allowed disabled:opacity-60"
	>
		Sign in
	</button>

	<p id="login-note" class="text-xs text-stone-600">
		{#if connected()}Your email and password are checked by the sign-in service. This preview does
			not store them.{:else}Authentication is not connected in this preview. Nothing you type here
			is sent or stored.{/if}
	</p>

	{#if notice}
		<PreviewNotice message={notice} />
	{/if}
</form>
