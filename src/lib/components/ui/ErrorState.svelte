<script lang="ts">
	import type { Snippet } from 'svelte';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';

	interface Props {
		title: string;
		description: string;
		/** Buttons or links that help the person recover, such as a retry button. */
		children?: Snippet;
	}

	let { title, description, children }: Props = $props();
</script>

<div
	role="alert"
	class="flex flex-col items-center rounded-2xl border border-apricot-300 bg-apricot-50 px-6 py-10 text-center"
>
	<span
		class="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-apricot-100 text-apricot-800"
	>
		<TriangleAlert class="h-5 w-5" aria-hidden="true" />
	</span>
	<h3 class="mt-3 text-base font-semibold text-apricot-900">{title}</h3>
	<p class="mt-1 max-w-sm text-sm text-stone-700">{description}</p>
	{#if children}
		<div class="mt-4 flex flex-wrap justify-center gap-2">{@render children()}</div>
	{/if}
</div>
