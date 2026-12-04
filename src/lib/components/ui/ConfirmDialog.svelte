<script lang="ts">
	import type { Snippet } from 'svelte';
	import Dialog from './Dialog.svelte';
	import { buttonClass } from './button-styles';

	interface Props {
		id: string;
		open: boolean;
		title: string;
		description: string;
		confirmLabel: string;
		/** `danger` for removals and deletions, `primary` for everything else. */
		tone?: 'primary' | 'danger';
		busy?: boolean;
		/** Disables the confirm button until an extra condition is met, such as a typed name. */
		confirmDisabled?: boolean;
		error?: string | null;
		onConfirm: () => void;
		onCancel: () => void;
		/** Extra content between the description and the buttons, such as a confirmation field. */
		children?: Snippet;
	}

	let {
		id,
		open,
		title,
		description,
		confirmLabel,
		tone = 'primary',
		busy = false,
		confirmDisabled = false,
		error = null,
		onConfirm,
		onCancel,
		children
	}: Props = $props();
</script>

<Dialog {id} {open} {title} {description} onClose={onCancel}>
	{#if children}
		<div class="mb-4">{@render children()}</div>
	{/if}
	{#if error}
		<p role="alert" class="mb-4 text-sm font-medium text-apricot-800">{error}</p>
	{/if}
	<div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
		<button type="button" onclick={onCancel} disabled={busy} class={buttonClass('secondary')}>
			Cancel
		</button>
		<button
			type="button"
			onclick={onConfirm}
			disabled={busy || confirmDisabled}
			class={buttonClass(tone)}
		>
			{busy ? 'Working…' : confirmLabel}
		</button>
	</div>
</Dialog>
