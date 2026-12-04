<script lang="ts">
	import KeyRound from '@lucide/svelte/icons/key-round';
	import Badge from '#lib/components/ui/Badge.svelte';
	import CopyButton from '#lib/components/ui/CopyButton.svelte';
	import FormField from '#lib/components/ui/FormField.svelte';
	import { INPUT_CLASS } from '#lib/components/ui/form-styles';
	import { buttonClass } from '#lib/components/ui/button-styles';
	import type { CreatedInvitation, InvitationSummary } from '#lib/data/household';
	import type { InvitationDraft } from '#lib/domain/drafts';
	import { formatDate } from '#lib/domain/format';
	import {
		INVITATION_MAX_USES,
		validateInvitationDraft,
		type InvitationFieldErrors
	} from '#lib/domain/household';
	import { INVITATION_STATUS_LABELS } from '#lib/domain/labels';

	interface Props {
		invitations: InvitationSummary[];
		/** The code just created, shown once with a copy button. */
		created: CreatedInvitation | null;
		busy?: boolean;
		onCreate: (draft: InvitationDraft) => void;
		/** Asks to revoke. The page confirms before applying it. */
		onRevoke: (invitation: InvitationSummary) => void;
		onDismissCreated: () => void;
	}

	let {
		invitations,
		created,
		busy = false,
		onCreate,
		onRevoke,
		onDismissCreated
	}: Props = $props();

	const EXPIRY_OPTIONS = [1, 3, 7, 14, 30];

	let expiresInDays = $state(7);
	// A number input binds a number, or null while the field is empty.
	let maxUses = $state<number | null>(1);
	let errors = $state<InvitationFieldErrors>({});

	const STATUS_TONES = {
		active: 'success',
		expired: 'neutral',
		revoked: 'neutral',
		exhausted: 'neutral'
	} as const;

	function submit(event: SubmitEvent) {
		event.preventDefault();
		const checked = validateInvitationDraft({
			expiresInDays,
			maxUses: maxUses ?? Number.NaN
		});
		if (!checked.ok) {
			errors = checked.errors;
			return;
		}
		errors = {};
		onCreate(checked.value);
	}
</script>

<div class="flex flex-col gap-6">
	<form
		novalidate
		onsubmit={submit}
		class="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-start"
		aria-describedby="invitation-note"
	>
		<FormField id="invite-expiry" label="Code expires after" error={errors.expiresInDays}>
			{#snippet children({ id, describedBy, invalid })}
				<select
					{id}
					bind:value={expiresInDays}
					disabled={busy}
					aria-describedby={describedBy}
					aria-invalid={invalid}
					class={INPUT_CLASS}
				>
					{#each EXPIRY_OPTIONS as days (days)}
						<option value={days}>{days} {days === 1 ? 'day' : 'days'}</option>
					{/each}
				</select>
			{/snippet}
		</FormField>

		<FormField
			id="invite-uses"
			label="Maximum uses"
			error={errors.maxUses}
			hint="From 1 to {INVITATION_MAX_USES} people."
		>
			{#snippet children({ id, describedBy, invalid })}
				<input
					{id}
					type="number"
					inputmode="numeric"
					min="1"
					max={INVITATION_MAX_USES}
					step="1"
					bind:value={maxUses}
					disabled={busy}
					aria-describedby={describedBy}
					aria-invalid={invalid}
					class={INPUT_CLASS}
				/>
			{/snippet}
		</FormField>

		<!-- Aligns with the inputs, which sit below their labels. -->
		<button type="submit" disabled={busy} class={buttonClass('primary', 'sm:mt-[1.625rem]')}>
			{busy ? 'Creating…' : 'Create invitation'}
		</button>

		<p id="invitation-note" class="text-xs text-stone-600 sm:col-span-3">
			Each code is shown once. Share it with the person you are inviting; they join as a member.
		</p>
	</form>

	{#if created}
		<div
			role="status"
			class="rounded-2xl border border-sage-300 bg-sage-50 p-4 sm:flex sm:items-center sm:justify-between sm:gap-4"
		>
			<div class="flex items-start gap-3">
				<span
					class="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sage-100 text-sage-800"
				>
					<KeyRound class="h-5 w-5" aria-hidden="true" />
				</span>
				<div class="min-w-0">
					<p class="text-sm font-medium text-sage-900">
						New invitation code. Copy it now; it will not be shown again.
					</p>
					<p class="mt-1 font-mono text-lg font-semibold tracking-wider text-stone-900 select-all">
						{created.code}
					</p>
					<p class="mt-1 text-xs text-stone-600">
						Expires {formatDate(created.invitation.expiresOn)}. Up to {created.invitation.maxUses}
						{created.invitation.maxUses === 1 ? 'use' : 'uses'}.
					</p>
				</div>
			</div>
			<div class="mt-3 flex flex-wrap items-center gap-2 sm:mt-0 sm:shrink-0">
				<CopyButton text={created.code} label="Copy code" />
				<button type="button" onclick={onDismissCreated} class={buttonClass('ghost')}>Done</button>
			</div>
		</div>
	{/if}

	<!-- `relative` keeps screen-reader-only text inside the scroll area on narrow screens. -->
	<div class="relative overflow-x-auto">
		<table class="w-full min-w-[34rem] text-left text-sm">
			<caption class="sr-only">Invitations for this household</caption>
			<thead>
				<tr
					class="border-b border-stone-200 text-xs font-semibold tracking-wide text-stone-600 uppercase"
				>
					<th scope="col" class="py-3 pr-4">Created</th>
					<th scope="col" class="py-3 pr-4">Expires</th>
					<th scope="col" class="py-3 pr-4">Uses</th>
					<th scope="col" class="py-3 pr-4">Status</th>
					<th scope="col" class="py-3 text-right"><span class="sr-only">Actions</span></th>
				</tr>
			</thead>
			<tbody class="divide-y divide-stone-100">
				{#each invitations as invitation (invitation.id)}
					<tr>
						<td class="py-3 pr-4 whitespace-nowrap text-stone-700">
							{formatDate(invitation.createdOn)}
						</td>
						<td class="py-3 pr-4 whitespace-nowrap text-stone-700">
							{formatDate(invitation.expiresOn)}
						</td>
						<td class="py-3 pr-4 text-stone-700">{invitation.useCount} of {invitation.maxUses}</td>
						<td class="py-3 pr-4">
							<Badge tone={STATUS_TONES[invitation.status]}>
								{INVITATION_STATUS_LABELS[invitation.status]}
							</Badge>
						</td>
						<td class="py-3 text-right">
							{#if invitation.status === 'active'}
								<button
									type="button"
									disabled={busy}
									onclick={() => onRevoke(invitation)}
									class="rounded-lg px-3 py-1.5 text-sm font-medium text-apricot-800 hover:bg-apricot-50 disabled:opacity-50"
								>
									Revoke
									<span class="sr-only">invitation created {formatDate(invitation.createdOn)}</span>
								</button>
							{/if}
						</td>
					</tr>
				{:else}
					<tr>
						<td colspan="5" class="py-6 text-center text-stone-600">
							No invitations yet. Create one above to invite someone.
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</div>
