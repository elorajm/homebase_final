<script lang="ts">
	import type { Snippet } from 'svelte';
	import { resolve } from '$app/paths';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Card from './Card.svelte';
	import type { AppRoute } from '#lib/routes';

	interface Props {
		/** Used for the heading's `id`, so the section is labelled for assistive technology. */
		id: string;
		title: string;
		description?: string;
		/** A "see everything" link shown next to the heading. */
		link?: { label: string; href: AppRoute };
		class?: string;
		children: Snippet;
	}

	let { id, title, description, link, class: className = '', children }: Props = $props();
</script>

<Card class={className} labelledBy="{id}-heading">
	<div class="mb-4 flex items-start justify-between gap-3">
		<div class="min-w-0">
			<h2 id="{id}-heading" class="text-lg font-semibold text-stone-900">{title}</h2>
			{#if description}
				<p class="text-sm text-stone-600">{description}</p>
			{/if}
		</div>
		{#if link}
			<a
				href={resolve(link.href)}
				class="inline-flex shrink-0 items-center gap-1 rounded-md text-sm font-medium text-mist-800 hover:underline"
			>
				{link.label}
				<ArrowRight class="h-4 w-4" aria-hidden="true" />
			</a>
		{/if}
	</div>
	{@render children()}
</Card>
