<script lang="ts">
	import './layout.css';
	import { invalidate } from '$app/navigation';
	import { page } from '$app/state';
	import favicon from '#lib/assets/favicon.svg';
	import { setAuthProvider } from '#lib/auth/context';
	import { placeholderAuthProvider } from '#lib/auth/provider';
	import { createSupabaseAuthProvider } from '#lib/auth/supabase-provider';
	import type { LayoutProps } from './$types';

	/** Global styles and the favicon apply to every route group, so they live in the root layout. */
	let { data, children }: LayoutProps = $props();

	// The placeholder stays in place until a valid Supabase configuration creates a browser client.
	const provider = $derived(
		data.supabase
			? createSupabaseAuthProvider({ auth: data.supabase.auth, origin: page.url.origin })
			: placeholderAuthProvider
	);
	setAuthProvider(
		() => provider,
		() => data.supabaseConfigured
	);

	// Reload the layout data when the session changes, such as after a token refresh or sign-out.
	$effect(() => {
		const client = data.supabase;
		if (!client) return;

		const { data: listener } = client.auth.onAuthStateChange((_event, session) => {
			const expiresAt = session?.expires_at ?? null;
			if (expiresAt !== data.sessionExpiresAt) {
				void invalidate('supabase:auth');
			}
		});
		return () => listener.subscription.unsubscribe();
	});
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

{@render children()}
