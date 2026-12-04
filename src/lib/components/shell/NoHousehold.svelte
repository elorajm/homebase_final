<script lang="ts">
	import { resolve } from '$app/paths';
	import HousePlus from '@lucide/svelte/icons/house-plus';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import { buttonClass } from '#lib/components/ui/button-styles';

	interface Props {
		/** What this page would show once the person belongs to a household. */
		feature?: string;
	}

	let { feature = 'this page' }: Props = $props();
</script>

<EmptyState
	title="You are not in a household yet"
	description="Create a household, or join one with an invitation code from its admin, to use {feature}."
>
	<a href={resolve('/(app)/household')} class={buttonClass('primary')}>
		<HousePlus class="h-4 w-4" aria-hidden="true" />
		Create or join a household
	</a>
</EmptyState>
