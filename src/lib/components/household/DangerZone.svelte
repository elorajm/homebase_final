<script lang="ts">
	import LogOut from '@lucide/svelte/icons/log-out';
	import Trash from '@lucide/svelte/icons/trash';
	import { buttonClass } from '#lib/components/ui/button-styles';
	import type { Household, HouseholdRole, Member } from '#lib/domain/types';
	import { isLastAdmin } from '#lib/domain/household';

	interface Props {
		household: Household;
		members: Member[];
		myRole: HouseholdRole;
		currentMemberId: string;
		/** True when this is the person's only household, which cannot be left or deleted. */
		onlyHousehold: boolean;
		busy?: boolean;
		onLeave: () => void;
		onDelete: () => void;
	}

	let {
		household,
		members,
		myRole,
		currentMemberId,
		onlyHousehold,
		busy = false,
		onLeave,
		onDelete
	}: Props = $props();

	const lastAdmin = $derived(isLastAdmin(members, currentMemberId));
	const leaveBlocked = $derived(
		onlyHousehold
			? 'This is your only household. Create or join another one first.'
			: lastAdmin
				? 'You are the only admin. Promote someone else before leaving.'
				: null
	);
	const deleteBlocked = $derived(
		onlyHousehold ? 'This is your only household. Create or join another one first.' : null
	);
</script>

<div class="flex flex-col divide-y divide-apricot-100">
	<div class="flex flex-col gap-3 py-4 first:pt-0 sm:flex-row sm:items-center sm:justify-between">
		<div>
			<p class="font-medium text-stone-900">Leave {household.name}</p>
			<p class="text-sm text-stone-600">
				{leaveBlocked ??
					'You will lose access to its chores, lists, and events. Your points history is kept.'}
			</p>
		</div>
		<button
			type="button"
			disabled={busy || leaveBlocked !== null}
			onclick={onLeave}
			class={buttonClass('secondary', 'shrink-0')}
		>
			<LogOut class="h-4 w-4" aria-hidden="true" />
			Leave household
		</button>
	</div>

	{#if myRole === 'admin'}
		<div class="flex flex-col gap-3 py-4 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
			<div>
				<p class="font-medium text-stone-900">Delete {household.name}</p>
				<p class="text-sm text-stone-600">
					{deleteBlocked ??
						'Removes the household and everything in it for every member. This cannot be undone.'}
				</p>
			</div>
			<button
				type="button"
				disabled={busy || deleteBlocked !== null}
				onclick={onDelete}
				class={buttonClass('danger', 'shrink-0')}
			>
				<Trash class="h-4 w-4" aria-hidden="true" />
				Delete household
			</button>
		</div>
	{/if}
</div>
