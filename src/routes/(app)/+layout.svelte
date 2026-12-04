<script lang="ts">
	import { goto, invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import AppShell from '#lib/components/shell/AppShell.svelte';
	import { getAuthProvider } from '#lib/auth/context';
	import { householdSource } from '#lib/data';
	import type { LayoutProps } from './$types';

	/** The signed-in application shell. Authentication pages live in the (auth) group instead. */
	let { data, children }: LayoutProps = $props();

	const provider = getAuthProvider();

	async function signOut() {
		await provider.signOut();
		// Reload every load function, so the sign-in page and the shell see that no one is signed in.
		await goto(resolve('/(auth)/login'), { invalidateAll: true });
	}

	/** Switching households changes what every page shows, so every load function reruns. */
	async function selectHousehold(householdId: string) {
		await householdSource.selectHousehold(householdId, data.currentUser.id);
		await invalidateAll();
	}
</script>

<AppShell
	currentUser={data.currentUser}
	households={data.households}
	initialHouseholdId={data.activeHouseholdId}
	dataNote={data.dataNote}
	onSelectHousehold={selectHousehold}
	onSignOut={data.authUser ? signOut : undefined}
>
	{@render children()}
</AppShell>
