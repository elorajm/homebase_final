<script lang="ts">
	import { resolve } from '$app/paths';
	import Plus from '@lucide/svelte/icons/plus';
	import { buttonClass } from '#lib/components/ui/button-styles';
	import { formatDate } from '#lib/domain/format';
	import type { IsoDate } from '#lib/domain/types';

	interface Props {
		firstName: string;
		householdName: string;
		today: IsoDate;
		/** A one-line summary of the day, such as how many chores need attention. */
		summary?: string;
	}

	let { firstName, householdName, today, summary }: Props = $props();
</script>

<header class="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
	<div class="min-w-0">
		<p class="text-sm font-medium text-sage-800">{formatDate(today, 'long')}</p>
		<h1 class="mt-1 text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl">
			Welcome back, {firstName}
		</h1>
		<p class="mt-1 max-w-2xl text-sm text-stone-600 sm:text-base">
			Here is what is happening at {householdName} today.
		</p>
		{#if summary}
			<p class="mt-0.5 max-w-2xl text-sm font-medium text-stone-700 sm:text-base">{summary}</p>
		{/if}
	</div>

	<nav aria-label="Quick actions" class="flex flex-wrap gap-2">
		<a href={resolve('/(app)/tasks#add-task')} class={buttonClass('primary')}>
			<Plus class="h-4 w-4" aria-hidden="true" />
			Add a chore
		</a>
		<a href={resolve('/(app)/groceries#add-item')} class={buttonClass('secondary')}>
			Add grocery item
		</a>
		<a href={resolve('/(app)/calendar#add-event')} class={buttonClass('secondary')}>Add event</a>
		<a href={resolve('/(app)/expenses#add-expense')} class={buttonClass('secondary')}>
			Log an expense
		</a>
	</nav>
</header>
