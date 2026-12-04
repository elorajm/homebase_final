<script lang="ts">
	import { resolve } from '$app/paths';
	import AuthCard from '#lib/components/auth/AuthCard.svelte';
	import ResetPasswordForm from '#lib/components/auth/ResetPasswordForm.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Choose a new password · HomeBase</title>
</svelte:head>

<AuthCard
	title="Choose a new password"
	description={data.state === 'expired'
		? 'This reset link is no longer valid.'
		: 'Enter a new password for your HomeBase account.'}
>
	{#if data.state === 'expired'}
		<p class="text-sm text-stone-700">
			Reset links work once and expire after a short time. Request a new link to continue.
		</p>
		<p class="mt-6 text-center text-sm">
			<a
				href={resolve('/(auth)/forgot-password')}
				class="font-semibold text-mist-800 hover:underline"
			>
				Request a new reset link
			</a>
		</p>
	{:else}
		<ResetPasswordForm />
	{/if}
</AuthCard>
