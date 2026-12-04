<script lang="ts">
	import HousePlus from '@lucide/svelte/icons/house-plus';
	import Badge from '#lib/components/ui/Badge.svelte';
	import { buttonClass } from '#lib/components/ui/button-styles';
	import { ROLE_LABELS } from '#lib/domain/labels';
	import type { HouseholdMembership } from '#lib/data/household';

	interface Props {
		memberships: HouseholdMembership[];
		activeHouseholdId: string;
		busy?: boolean;
		onSwitch: (householdId: string) => void;
		onCreate: () => void;
	}

	let { memberships, activeHouseholdId, busy = false, onSwitch, onCreate }: Props = $props();
</script>

<ul class="divide-y divide-stone-100">
	{#each memberships as membership (membership.household.id)}
		{@const current = membership.household.id === activeHouseholdId}
		<li class="flex items-center justify-between gap-3 py-3">
			<div class="min-w-0">
				<p class="truncate font-medium text-stone-900">{membership.household.name}</p>
				<p class="text-xs text-stone-600">
					{membership.memberCount}
					{membership.memberCount === 1 ? 'member' : 'members'} · {membership.household.timeZone.replace(
						/_/g,
						' '
					)}
				</p>
			</div>
			<div class="flex shrink-0 items-center gap-2">
				<Badge tone={membership.role === 'admin' ? 'sage' : 'neutral'}>
					{ROLE_LABELS[membership.role]}
				</Badge>
				{#if current}
					<Badge tone="mist">Current</Badge>
				{:else}
					<button
						type="button"
						disabled={busy}
						onclick={() => onSwitch(membership.household.id)}
						class="rounded-lg px-3 py-1.5 text-sm font-medium text-mist-800 hover:bg-mist-50 disabled:opacity-50"
					>
						Switch
						<span class="sr-only">to {membership.household.name}</span>
					</button>
				{/if}
			</div>
		</li>
	{/each}
</ul>

<button
	type="button"
	onclick={onCreate}
	disabled={busy}
	class={buttonClass('secondary', 'mt-4 w-full sm:w-auto')}
>
	<HousePlus class="h-4 w-4" aria-hidden="true" />
	Create a household
</button>
