<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import Copy from '@lucide/svelte/icons/copy';
	import { buttonClass, type ButtonVariant } from './button-styles';

	interface Props {
		/** The text placed on the clipboard. */
		text: string;
		/** Visible label, such as "Copy code". The status message names what was copied. */
		label?: string;
		variant?: ButtonVariant;
	}

	let { text, label = 'Copy', variant = 'secondary' }: Props = $props();

	let state = $state<'idle' | 'copied' | 'failed'>('idle');
	let resetTimer: ReturnType<typeof setTimeout> | undefined;

	async function copy() {
		clearTimeout(resetTimer);
		state = (await writeToClipboard(text)) ? 'copied' : 'failed';
		resetTimer = setTimeout(() => (state = 'idle'), 2500);
	}

	/** Uses the async clipboard API, then falls back to a selection copy for older browsers. */
	async function writeToClipboard(value: string): Promise<boolean> {
		try {
			if (navigator.clipboard?.writeText) {
				await navigator.clipboard.writeText(value);
				return true;
			}
		} catch {
			// Fall through to the selection copy below.
		}
		try {
			const area = document.createElement('textarea');
			area.value = value;
			area.setAttribute('readonly', '');
			area.style.position = 'fixed';
			area.style.opacity = '0';
			document.body.appendChild(area);
			area.select();
			const copied = document.execCommand('copy');
			document.body.removeChild(area);
			return copied;
		} catch {
			return false;
		}
	}
</script>

<button type="button" onclick={copy} class={buttonClass(variant)}>
	{#if state === 'copied'}
		<Check class="h-4 w-4" aria-hidden="true" />
		Copied
	{:else}
		<Copy class="h-4 w-4" aria-hidden="true" />
		{label}
	{/if}
</button>
<span role="status" class="sr-only">
	{#if state === 'copied'}Copied to the clipboard.{:else if state === 'failed'}Copying failed.
		Select the text and copy it by hand.{/if}
</span>
{#if state === 'failed'}
	<span aria-hidden="true" class="text-xs text-apricot-800">
		Copy failed. Select the code instead.
	</span>
{/if}
