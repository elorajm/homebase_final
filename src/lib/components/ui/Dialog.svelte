<script lang="ts">
	import type { Snippet } from 'svelte';
	import X from '@lucide/svelte/icons/x';

	interface Props {
		id: string;
		open: boolean;
		title: string;
		description?: string;
		/** Called when the dialog closes for any reason, including the Escape key. */
		onClose: () => void;
		children: Snippet;
	}

	let { id, open, title, description, onClose, children }: Props = $props();

	let element = $state<HTMLDialogElement | null>(null);

	$effect(() => {
		if (!element) return;
		if (open && !element.open) element.showModal();
		else if (!open && element.open) element.close();
	});

	function onBackdropClick(event: MouseEvent) {
		if (event.target === element) onClose();
	}
</script>

<!-- A native dialog handles focus trapping, the Escape key, and the inert background. -->
<dialog
	{id}
	bind:this={element}
	onclose={onClose}
	onclick={onBackdropClick}
	aria-labelledby="{id}-title"
	aria-describedby={description ? `${id}-description` : undefined}
	class="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-sage-100 bg-white p-0 text-stone-900 shadow-xl backdrop:bg-stone-900/40"
>
	<div class="p-5 sm:p-6">
		<div class="flex items-start justify-between gap-4">
			<div class="min-w-0">
				<h2 id="{id}-title" class="text-lg font-semibold text-stone-900">{title}</h2>
				{#if description}
					<p id="{id}-description" class="mt-1 text-sm text-stone-600">{description}</p>
				{/if}
			</div>
			<button
				type="button"
				onclick={onClose}
				class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-stone-600 hover:bg-stone-100"
			>
				<X class="h-4 w-4" aria-hidden="true" />
				<span class="sr-only">Close dialog</span>
			</button>
		</div>
		<div class="mt-4">
			{@render children()}
		</div>
	</div>
</dialog>
