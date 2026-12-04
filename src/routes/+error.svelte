<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import { buttonClass } from '#lib/components/ui/button-styles';

	/**
	 * Root error page. SvelteKit renders it for any status an error boundary did not handle.
	 * In production, unexpected errors arrive here as a generic `Internal Error` message, so no
	 * stack trace or database text is shown. Known statuses get a plain explanation.
	 */
	const status = $derived(page.status);
	const title = $derived(
		status === 404
			? 'Page not found'
			: status === 403
				? 'You do not have access to that'
				: status === 401
					? 'Please sign in'
					: 'Something went wrong'
	);
	const description = $derived(
		status === 404
			? 'That address does not exist. Check the link, or go back to the dashboard.'
			: status === 403 || status === 401
				? (page.error?.message ?? 'Sign in with an account that belongs to this household.')
				: 'The page could not be loaded. Try again, and if it keeps happening, let the household admin know.'
	);
</script>

<svelte:head>
	<title>{title} · HomeBase</title>
</svelte:head>

<main id="main-content" class="mx-auto flex min-h-screen w-full max-w-xl items-center px-4 py-10">
	<div class="w-full">
		<ErrorState {title} {description}>
			<a href={resolve('/(app)/dashboard')} class={buttonClass('primary')}>Go to the dashboard</a>
			<button type="button" onclick={() => location.reload()} class={buttonClass('ghost')}>
				Try again
			</button>
		</ErrorState>
		<p class="mt-4 text-center text-xs text-stone-500">Error {status}</p>
	</div>
</main>
