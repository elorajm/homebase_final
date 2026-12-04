<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import type { PageProps } from './$types';
	import Avatar from '#lib/components/ui/Avatar.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import FormField from '#lib/components/ui/FormField.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import PreviewNotice from '#lib/components/ui/PreviewNotice.svelte';
	import StatusMessage from '#lib/components/ui/StatusMessage.svelte';
	import { INPUT_CLASS } from '#lib/components/ui/form-styles';
	import { buttonClass } from '#lib/components/ui/button-styles';
	import { getAuthConnection, getAuthProvider } from '#lib/auth/context';
	import { formatDate } from '#lib/domain/format';
	import { householdErrorMessage } from '#lib/domain/household';

	let { data }: PageProps = $props();

	const provider = getAuthProvider();
	const connected = getAuthConnection();

	const profile = $derived(data.profile.status === 'ok' ? data.profile.data : null);

	// svelte-ignore state_referenced_locally
	let displayName = $state(data.currentUser.displayName);
	let nameError = $state<string | undefined>();
	let nameNotice = $state<string | null>(null);
	let nameBusy = $state(false);

	let newPassword = $state('');
	let confirmPassword = $state('');
	let passwordError = $state<string | undefined>();
	let passwordNotice = $state<string | null>(null);
	let passwordBusy = $state(false);

	async function saveProfile(event: SubmitEvent) {
		event.preventDefault();
		nameNotice = null;
		const trimmed = displayName.trim();
		if (trimmed.length === 0 || trimmed.length > 50) {
			nameError = 'Enter a display name of 1 to 50 characters.';
			return;
		}
		nameError = undefined;
		nameBusy = true;
		try {
			const saved = await data.sources.profile.updateDisplayName(data.currentUser.id, trimmed);
			displayName = saved.displayName;
			await invalidateAll();
			nameNotice = 'Your name was updated.';
		} catch (error) {
			nameError = householdErrorMessage(error);
		} finally {
			nameBusy = false;
		}
	}

	async function changePassword(event: SubmitEvent) {
		event.preventDefault();
		passwordNotice = null;
		if (newPassword.length < 8) {
			passwordError = 'Use at least 8 characters.';
			return;
		}
		if (newPassword !== confirmPassword) {
			passwordError = 'The two passwords do not match.';
			return;
		}
		passwordError = undefined;
		passwordBusy = true;
		try {
			const result = await provider.updatePassword(newPassword);
			if (result.status === 'succeeded') {
				passwordNotice = 'Your password was changed.';
				newPassword = '';
				confirmPassword = '';
			} else if (result.status === 'rejected') {
				passwordError = result.message;
			} else {
				passwordError = 'Sign-in is not connected, so the password cannot be changed here.';
			}
		} finally {
			passwordBusy = false;
		}
	}
</script>

<svelte:head>
	<title>Profile · HomeBase</title>
</svelte:head>

<PageHeader
	title="Your Profile"
	description="Your name, your households, and your password."
	breadcrumbs={[{ label: 'Home', href: '/(app)/dashboard' }, { label: 'Profile' }]}
/>

{#if !connected()}
	<div class="mb-6">
		<PreviewNotice
			message="This is sample data for the interface preview. Changes update this session, but nothing is saved."
		/>
	</div>
{/if}

<div class="grid gap-6 xl:grid-cols-3">
	<Card class="xl:col-span-2" labelledBy="profile-details-heading">
		<div class="flex flex-col gap-5 sm:flex-row sm:items-center">
			<Avatar name={displayName} tone="sage" size="lg" />
			<div class="min-w-0">
				<h2 id="profile-details-heading" class="text-xl font-semibold text-stone-900">
					{displayName}
				</h2>
				<p class="text-sm text-stone-600">{data.currentUser.email}</p>
				<p class="text-sm text-stone-600">
					Member since {formatDate(profile?.memberSince ?? data.currentUser.memberSince, 'long')}
				</p>
			</div>
		</div>

		{#if data.profile.status === 'error'}
			<div class="mt-6">
				<ErrorState title="Your profile could not be loaded" description={data.profile.message} />
			</div>
		{/if}

		<form novalidate onsubmit={saveProfile} class="mt-6 grid gap-5">
			<FormField
				id="display-name"
				label="Display name"
				hint="How you appear to your household. Up to 50 characters."
				error={nameError}
			>
				{#snippet children({ id, describedBy, invalid })}
					<input
						{id}
						type="text"
						bind:value={displayName}
						maxlength="50"
						autocomplete="name"
						disabled={nameBusy}
						aria-describedby={describedBy}
						aria-invalid={invalid}
						class={INPUT_CLASS}
					/>
				{/snippet}
			</FormField>
			<div class="flex justify-end">
				<button type="submit" disabled={nameBusy} class={buttonClass('primary')}>
					{nameBusy ? 'Saving…' : 'Save name'}
				</button>
			</div>
			{#if nameNotice}
				<StatusMessage>{nameNotice}</StatusMessage>
			{/if}
		</form>
	</Card>

	<Card labelledBy="households-heading">
		<h2 id="households-heading" class="text-lg font-semibold text-stone-900">Your households</h2>
		{#if data.households.length === 0}
			<p class="mt-2 text-sm text-stone-600">
				You are not in a household yet. Create or join one from Household Settings.
			</p>
		{:else}
			<ul class="mt-3 divide-y divide-stone-100">
				{#each data.households as household (household.id)}
					<li class="flex items-center justify-between gap-3 py-2.5">
						<div class="min-w-0">
							<p class="truncate text-sm font-medium text-stone-900">{household.name}</p>
							<p class="text-xs text-stone-600">{household.timeZone.replace(/_/g, ' ')}</p>
						</div>
						{#if household.id === data.activeHouseholdId}
							<Badge tone="mist">Current</Badge>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}
	</Card>

	<Card class="xl:col-span-3" labelledBy="password-heading">
		<h2 id="password-heading" class="text-lg font-semibold text-stone-900">Change password</h2>
		{#if connected()}
			<form novalidate onsubmit={changePassword} class="mt-4 grid gap-5 sm:grid-cols-2">
				<FormField id="new-password" label="New password" hint="At least 8 characters.">
					{#snippet children({ id, describedBy })}
						<input
							{id}
							type="password"
							bind:value={newPassword}
							autocomplete="new-password"
							disabled={passwordBusy}
							aria-describedby={describedBy}
							class={INPUT_CLASS}
						/>
					{/snippet}
				</FormField>
				<FormField id="confirm-password" label="Confirm new password" error={passwordError}>
					{#snippet children({ id, describedBy, invalid })}
						<input
							{id}
							type="password"
							bind:value={confirmPassword}
							autocomplete="new-password"
							disabled={passwordBusy}
							aria-describedby={describedBy}
							aria-invalid={invalid}
							class={INPUT_CLASS}
						/>
					{/snippet}
				</FormField>
				<div class="flex justify-end sm:col-span-2">
					<button type="submit" disabled={passwordBusy} class={buttonClass('secondary')}>
						{passwordBusy ? 'Changing…' : 'Change password'}
					</button>
				</div>
				{#if passwordNotice}
					<div class="sm:col-span-2"><StatusMessage>{passwordNotice}</StatusMessage></div>
				{/if}
			</form>
		{:else}
			<p class="mt-2 text-sm text-stone-600">
				Password changes are available once sign-in is connected.
			</p>
		{/if}
	</Card>
</div>
