<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import type { PageProps } from './$types';
	import Card from '#lib/components/ui/Card.svelte';
	import ConfirmDialog from '#lib/components/ui/ConfirmDialog.svelte';
	import Dialog from '#lib/components/ui/Dialog.svelte';
	import ErrorState from '#lib/components/ui/ErrorState.svelte';
	import FormField from '#lib/components/ui/FormField.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import PreviewNotice from '#lib/components/ui/PreviewNotice.svelte';
	import SectionCard from '#lib/components/ui/SectionCard.svelte';
	import StatusMessage from '#lib/components/ui/StatusMessage.svelte';
	import { INPUT_CLASS } from '#lib/components/ui/form-styles';
	import { buttonClass } from '#lib/components/ui/button-styles';
	import DangerZone from '#lib/components/household/DangerZone.svelte';
	import HouseholdDetailsForm from '#lib/components/household/HouseholdDetailsForm.svelte';
	import HouseholdList from '#lib/components/household/HouseholdList.svelte';
	import InvitationPanel from '#lib/components/household/InvitationPanel.svelte';
	import JoinHouseholdForm from '#lib/components/household/JoinHouseholdForm.svelte';
	import MemberList from '#lib/components/household/MemberList.svelte';
	import type { CreatedInvitation, InvitationSummary } from '#lib/data/household';
	import type { HouseholdDraft, InvitationDraft } from '#lib/domain/drafts';
	import { TIME_ZONES, canManageHousehold, householdErrorMessage } from '#lib/domain/household';
	import { ROLE_LABELS } from '#lib/domain/labels';
	import type { HouseholdRole, Member } from '#lib/domain/types';

	let { data }: PageProps = $props();

	/** An action waiting for the person to confirm it. */
	type Pending =
		| { kind: 'role'; member: Member; role: HouseholdRole }
		| { kind: 'remove'; member: Member }
		| { kind: 'leave' }
		| { kind: 'delete' }
		| { kind: 'revoke'; invitation: InvitationSummary };

	let pending = $state<Pending | null>(null);
	let createOpen = $state(false);
	let busy = $state(false);
	let notice = $state<string | null>(null);
	let actionError = $state<string | null>(null);
	let createdInvitation = $state<CreatedInvitation | null>(null);
	let deleteConfirmName = $state('');

	const settings = $derived(data.settings.status === 'ok' ? data.settings.data : null);
	const memberId = $derived(data.currentUser.id);
	const isAdmin = $derived(canManageHousehold(settings?.myRole));
	const onlyHousehold = $derived((settings?.memberships.length ?? 0) <= 1);

	/**
	 * Runs a change, then reloads every load function, because household changes also move
	 * the sidebar. On failure the message stays with the dialog that triggered it, if any.
	 */
	async function perform(action: () => Promise<void>, successMessage: string | null) {
		busy = true;
		actionError = null;
		try {
			await action();
			await invalidateAll();
			notice = successMessage;
			pending = null;
			createOpen = false;
		} catch (error) {
			actionError = householdErrorMessage(error);
		} finally {
			busy = false;
		}
	}

	function cancelPending() {
		if (busy) return;
		pending = null;
		actionError = null;
		deleteConfirmName = '';
	}

	function saveDetails(draft: HouseholdDraft) {
		if (!settings) return;
		const householdId = settings.household.id;
		void perform(
			() =>
				data.sources.household.updateHousehold(householdId, draft, memberId).then(() => undefined),
			'Household details updated.'
		);
	}

	function createHousehold(draft: HouseholdDraft) {
		void perform(
			() => data.sources.household.createHousehold(draft, memberId).then(() => undefined),
			`${draft.name} created. You are its admin, and it is now the household you are viewing.`
		);
	}

	function joinHousehold(code: string) {
		void perform(async () => {
			const household = await data.sources.household.joinHousehold(code, memberId);
			notice = `You joined ${household.name} as a member.`;
		}, null);
	}

	function switchHousehold(householdId: string) {
		void perform(() => data.sources.household.selectHousehold(householdId, memberId), null);
	}

	function createInvitation(draft: InvitationDraft) {
		if (!settings) return;
		const householdId = settings.household.id;
		void perform(async () => {
			createdInvitation = await data.sources.household.createInvitation(
				householdId,
				draft,
				memberId
			);
		}, null);
	}

	function confirmPending() {
		if (!settings || !pending) return;
		const householdId = settings.household.id;
		const action = pending;
		switch (action.kind) {
			case 'role':
				return void perform(
					() =>
						data.sources.household.changeRole(householdId, action.member.id, action.role, memberId),
					`${action.member.displayName} is now ${action.role === 'admin' ? 'an admin' : 'a member'}.`
				);
			case 'remove':
				return void perform(
					() => data.sources.household.removeMember(householdId, action.member.id, memberId),
					`${action.member.displayName} was removed from ${settings.household.name}.`
				);
			case 'leave':
				return void perform(
					() => data.sources.household.removeMember(householdId, memberId, memberId),
					`You left ${settings.household.name}.`
				);
			case 'delete':
				return void perform(
					() => data.sources.household.deleteHousehold(householdId, memberId),
					`${settings.household.name} was deleted.`
				);
			case 'revoke':
				return void perform(
					() =>
						data.sources.household.revokeInvitation(householdId, action.invitation.id, memberId),
					'Invitation revoked. The code no longer works.'
				);
		}
	}

	const pendingCopy = $derived.by(() => {
		if (!pending || !settings) return null;
		const name = settings.household.name;
		switch (pending.kind) {
			case 'role':
				return pending.role === 'admin'
					? {
							title: `Make ${pending.member.displayName} an admin?`,
							description: `Admins can change settings, manage members, create invitations, and delete ${name}.`,
							confirmLabel: 'Make admin',
							tone: 'primary' as const
						}
					: {
							title: `Make ${pending.member.displayName} a member?`,
							description: `They will keep their chores and points, but will no longer be able to manage ${name}.`,
							confirmLabel: 'Make member',
							tone: 'primary' as const
						};
			case 'remove':
				return {
					title: `Remove ${pending.member.displayName}?`,
					description: `They will lose access to ${name}. Their open chores become unassigned, and their points history is kept.`,
					confirmLabel: 'Remove member',
					tone: 'danger' as const
				};
			case 'leave':
				return {
					title: `Leave ${name}?`,
					description:
						'You will lose access to its chores, lists, and events. You can rejoin later with a new invitation code.',
					confirmLabel: 'Leave household',
					tone: 'danger' as const
				};
			case 'delete':
				return {
					title: `Delete ${name}?`,
					description:
						'This removes the household, its members, chores, lists, events, expenses, and points for everyone. It cannot be undone.',
					confirmLabel: 'Delete household',
					tone: 'danger' as const
				};
			case 'revoke':
				return {
					title: 'Revoke this invitation?',
					description: 'Anyone who still has the code will no longer be able to join with it.',
					confirmLabel: 'Revoke invitation',
					tone: 'danger' as const
				};
		}
	});

	const deleteNameMatches = $derived(
		settings !== null && deleteConfirmName.trim() === settings.household.name
	);
</script>

<svelte:head>
	<title>Household Settings · HomeBase</title>
</svelte:head>

<PageHeader
	title="Household Settings"
	description="Manage the household name, its members, roles, and invitation codes."
	breadcrumbs={[{ label: 'Home', href: '/(app)/dashboard' }, { label: 'Household Settings' }]}
/>

<div class="mb-6 flex flex-col gap-3">
	<PreviewNotice
		message="This is sample data for the interface preview. Changes update every page in this session, but nothing is saved."
	/>
	{#if notice}
		<StatusMessage>{notice}</StatusMessage>
	{/if}
	{#if actionError && !pending && !createOpen}
		<ErrorState title="That change was not applied" description={actionError} />
	{/if}
</div>

{#if data.needsHousehold}
	{@const defaultZone = TIME_ZONES.find((zone) => zone === data.currentUser.timeZone) ?? 'UTC'}
	<div class="grid gap-6 xl:grid-cols-2">
		<SectionCard
			id="first-household"
			title="Start a household"
			description="You become its first admin and can invite others with a code."
		>
			<p class="mb-4 text-sm text-stone-600">
				A household holds the chores, lists, events, and expenses you share with the people you live
				with.
			</p>
			<button
				type="button"
				onclick={() => {
					actionError = null;
					createOpen = true;
				}}
				disabled={busy}
				class={buttonClass('primary')}
			>
				Create a household
			</button>
		</SectionCard>

		<SectionCard
			id="join-household"
			title="Join a household"
			description="Enter an invitation code from one of its admins."
		>
			<JoinHouseholdForm {busy} onJoin={joinHousehold} hintCode={data.joinHint} />
		</SectionCard>
	</div>

	<Dialog
		id="create-household"
		open={createOpen}
		title="Create a household"
		description="You become its first admin and can invite others with a code."
		onClose={() => {
			if (!busy) createOpen = false;
		}}
	>
		{#if actionError && createOpen}
			<p role="alert" class="mb-4 text-sm font-medium text-apricot-800">{actionError}</p>
		{/if}
		{#if createOpen}
			<HouseholdDetailsForm
				idPrefix="new-household"
				initial={{ name: '', timeZone: defaultZone, currencyCode: 'USD' }}
				submitLabel="Create household"
				{busy}
				onSubmit={createHousehold}
				onCancel={() => (createOpen = false)}
			/>
		{/if}
	</Dialog>
{:else if data.settings.status === 'error'}
	<ErrorState title="The household could not be loaded" description={data.settings.message}>
		<button
			type="button"
			class={buttonClass('primary')}
			disabled={busy}
			onclick={() => perform(() => Promise.resolve(), null)}
		>
			{busy ? 'Trying again…' : 'Try again'}
		</button>
	</ErrorState>
{:else if settings}
	{#if !isAdmin}
		<p class="mb-6 rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm text-stone-700">
			You are a {ROLE_LABELS[settings.myRole].toLowerCase()} of {settings.household.name}. Only
			admins can change its details, manage members, or create invitation codes.
		</p>
	{/if}

	<div class="grid gap-6 xl:grid-cols-2">
		<SectionCard
			id="household-details"
			title="Household details"
			description={isAdmin ? 'Changes apply to every member.' : 'Read only.'}
		>
			{#key settings.household.id + settings.household.name}
				<HouseholdDetailsForm
					idPrefix="household"
					initial={{
						name: settings.household.name,
						timeZone: settings.household.timeZone,
						currencyCode: settings.household.currencyCode
					}}
					submitLabel="Save details"
					disabled={!isAdmin}
					{busy}
					onSubmit={saveDetails}
				/>
			{/key}
		</SectionCard>

		<SectionCard
			id="members"
			title="Members"
			description="{settings.members.length} {settings.members.length === 1
				? 'person'
				: 'people'} in {settings.household.name}"
		>
			<MemberList
				members={settings.members}
				currentMemberId={memberId}
				canManage={isAdmin}
				{busy}
				onChangeRole={(member: Member, role: HouseholdRole) =>
					(pending = { kind: 'role', member, role })}
				onRemove={(member: Member) =>
					(pending = member.id === memberId ? { kind: 'leave' } : { kind: 'remove', member })}
			/>
			<p class="mt-4 text-xs text-stone-600">
				Admins manage settings, chores, members, and invitations. Members complete their own chores
				and share lists, events, and expenses.
			</p>
		</SectionCard>

		{#if isAdmin}
			<SectionCard
				id="invitations"
				title="Invitation codes"
				description="Codes let new people join as members. They expire, can be revoked, and are shown only once."
				class="min-w-0 xl:col-span-2"
			>
				<InvitationPanel
					invitations={settings.invitations}
					created={createdInvitation}
					{busy}
					onCreate={createInvitation}
					onRevoke={(invitation: InvitationSummary) => (pending = { kind: 'revoke', invitation })}
					onDismissCreated={() => (createdInvitation = null)}
				/>
			</SectionCard>
		{/if}

		<SectionCard
			id="your-households"
			title="Your households"
			description="Switch between households, or start a new one."
		>
			<HouseholdList
				memberships={settings.memberships}
				activeHouseholdId={settings.household.id}
				{busy}
				onSwitch={switchHousehold}
				onCreate={() => {
					actionError = null;
					createOpen = true;
				}}
			/>
		</SectionCard>

		<SectionCard
			id="join-household"
			title="Join a household"
			description="Enter an invitation code from one of its admins."
		>
			<JoinHouseholdForm {busy} onJoin={joinHousehold} hintCode={data.joinHint} />
		</SectionCard>

		<Card class="border-apricot-200 xl:col-span-2" labelledBy="danger-heading">
			<h2 id="danger-heading" class="text-lg font-semibold text-apricot-900">Leave or delete</h2>
			<p class="mb-4 text-sm text-stone-600">These actions ask for confirmation first.</p>
			<DangerZone
				household={settings.household}
				members={settings.members}
				myRole={settings.myRole}
				currentMemberId={memberId}
				{onlyHousehold}
				{busy}
				onLeave={() => (pending = { kind: 'leave' })}
				onDelete={() => {
					deleteConfirmName = '';
					pending = { kind: 'delete' };
				}}
			/>
		</Card>
	</div>

	<Dialog
		id="create-household"
		open={createOpen}
		title="Create a household"
		description="You become its first admin and can invite others with a code."
		onClose={() => {
			if (!busy) createOpen = false;
		}}
	>
		{#if actionError && createOpen}
			<p role="alert" class="mb-4 text-sm font-medium text-apricot-800">{actionError}</p>
		{/if}
		{#if createOpen}
			<HouseholdDetailsForm
				idPrefix="new-household"
				initial={{
					name: '',
					timeZone: settings.household.timeZone,
					currencyCode: settings.household.currencyCode
				}}
				submitLabel="Create household"
				{busy}
				onSubmit={createHousehold}
				onCancel={() => (createOpen = false)}
			/>
		{/if}
	</Dialog>

	{#if pendingCopy}
		<ConfirmDialog
			id="confirm-action"
			open={pending !== null}
			title={pendingCopy.title}
			description={pendingCopy.description}
			confirmLabel={pendingCopy.confirmLabel}
			tone={pendingCopy.tone}
			{busy}
			error={actionError}
			confirmDisabled={pending?.kind === 'delete' && !deleteNameMatches}
			onConfirm={confirmPending}
			onCancel={cancelPending}
		>
			{#if pending?.kind === 'delete'}
				<FormField
					id="delete-confirm-name"
					label="Type the household name to confirm"
					hint={settings.household.name}
				>
					{#snippet children({ id, describedBy })}
						<input
							{id}
							type="text"
							bind:value={deleteConfirmName}
							autocomplete="off"
							aria-describedby={describedBy}
							class={INPUT_CLASS}
						/>
					{/snippet}
				</FormField>
			{/if}
		</ConfirmDialog>
	{/if}
{/if}
