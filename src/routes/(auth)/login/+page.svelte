<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import AuthCard from '#lib/components/auth/AuthCard.svelte';
	import LoginForm from '#lib/components/auth/LoginForm.svelte';
	import PreviewNotice from '#lib/components/ui/PreviewNotice.svelte';
	import { getAuthConnection } from '#lib/auth/context';
	import { callbackErrorMessage } from '#lib/auth/messages';
	import { safeNextPath } from '#lib/auth/redirect';

	const connected = getAuthConnection();

	// Only in-app paths are used. Anything else falls back to the dashboard.
	const nextPath = $derived(
		safeNextPath(page.url.searchParams.get('redirectTo'), resolve('/(app)/dashboard'))
	);
	const linkError = $derived(callbackErrorMessage(page.url.searchParams.get('error')));
</script>

<svelte:head>
	<title>Sign in · HomeBase</title>
</svelte:head>

<AuthCard
	title="Sign in to HomeBase"
	description="Welcome back. Enter your email and password to continue."
>
	{#if linkError}
		<div class="mb-6">
			<PreviewNotice message={linkError} />
		</div>
	{/if}

	<LoginForm {nextPath} />

	<p class="mt-6 border-t border-stone-100 pt-6 text-center text-sm text-stone-700">
		New to HomeBase?
		<a href={resolve('/(auth)/register')} class="font-semibold text-mist-800 hover:underline">
			Create an account
		</a>
	</p>
</AuthCard>

{#if !connected()}
	<p class="mt-6 text-center text-sm">
		<a href={resolve('/(app)/dashboard')} class="font-medium text-mist-800 hover:underline">
			Browse the sample dashboard without signing in
		</a>
	</p>
{/if}
