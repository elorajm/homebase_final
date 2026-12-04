<script lang="ts">
	import ShieldCheck from '@lucide/svelte/icons/shield-check';
	import Avatar from '#lib/components/ui/Avatar.svelte';
	import Badge from '#lib/components/ui/Badge.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import { ROLE_LABELS } from '#lib/domain/labels';
	import { isLastAdmin } from '#lib/domain/household';
	import type { HouseholdRole, Member } from '#lib/domain/types';

	interface Props {
		members: Member[];
		currentMemberId: string;
		/** True for admins, who can change roles and remove members. */
		canManage?: boolean;
		busy?: boolean;
		/** Asks to change a member's role. The page confirms before applying it. */
		onChangeRole?: (member: Member, role: HouseholdRole) => void;
		/** Asks to remove a member, or to leave when the member is the current person. */
		onRemove?: (member: Member) => void;
	}

	let {
		members,
		currentMemberId,
		canManage = false,
		busy = false,
		onChangeRole,
		onRemove
	}: Props = $props();

	const ACTION_CLASS =
		'rounded-lg px-3 py-1.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50';
</script>

{#if members.length === 0}
	<EmptyState title="No members" description="Invite someone with an invitation code." />
{:else}
	<ul class="divide-y divide-stone-100">
		{#each members as member (member.id)}
			{@const isSelf = member.id === currentMemberId}
			{@const lastAdmin = isLastAdmin(members, member.id)}
			{@const nextRole = member.role === 'admin' ? 'member' : 'admin'}
			<li class="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
				<div class="flex min-w-0 items-center gap-3">
					<Avatar name={member.displayName} tone={member.avatarTone} />
					<div class="min-w-0">
						<p class="truncate font-medium text-stone-900">
							{member.displayName}
							{#if isSelf}
								<span class="text-xs font-medium text-sage-800">(you)</span>
							{/if}
						</p>
						{#if lastAdmin}
							<p class="text-xs text-stone-600">Only admin. Promote someone else to change this.</p>
						{/if}
					</div>
				</div>

				<div class="flex flex-wrap items-center gap-2 sm:justify-end">
					<Badge tone={member.role === 'admin' ? 'sage' : 'neutral'}>
						{#if member.role === 'admin'}
							<ShieldCheck class="h-3 w-3" aria-hidden="true" />
						{/if}
						{ROLE_LABELS[member.role]}
					</Badge>

					{#if canManage && onChangeRole}
						<button
							type="button"
							disabled={busy || (nextRole === 'member' && lastAdmin)}
							onclick={() => onChangeRole(member, nextRole)}
							class="{ACTION_CLASS} text-mist-800 hover:bg-mist-50"
						>
							{nextRole === 'admin' ? 'Make admin' : 'Make member'}
							<span class="sr-only">: {member.displayName}</span>
						</button>
					{/if}

					{#if onRemove && (isSelf || canManage)}
						<button
							type="button"
							disabled={busy || lastAdmin}
							onclick={() => onRemove(member)}
							class="{ACTION_CLASS} text-apricot-800 hover:bg-apricot-50"
						>
							{isSelf ? 'Leave' : 'Remove'}
							<span class="sr-only">{isSelf ? 'this household' : member.displayName}</span>
						</button>
					{/if}
				</div>
			</li>
		{/each}
	</ul>
{/if}
