<script lang="ts">
	import UserPlus from '@lucide/svelte/icons/user-plus';
	import FormField from '#lib/components/ui/FormField.svelte';
	import { INPUT_CLASS } from '#lib/components/ui/form-styles';
	import { buttonClass } from '#lib/components/ui/button-styles';
	import {
		formatInvitationCode,
		isWellFormedInvitationCode,
		normalizeInvitationCode
	} from '#lib/domain/household';

	interface Props {
		busy?: boolean;
		/** Submits a well-formed code. The page reports the result. */
		onJoin: (code: string) => void;
		/** A sample code the preview accepts, shown as a hint. */
		hintCode?: string;
	}

	let { busy = false, onJoin, hintCode }: Props = $props();

	let code = $state('');
	let error = $state<string | undefined>();

	function submit(event: SubmitEvent) {
		event.preventDefault();
		const normalized = normalizeInvitationCode(code);
		if (!isWellFormedInvitationCode(normalized)) {
			error = 'Enter the 16-character code you were given, such as XXXX-XXXX-XXXX-XXXX.';
			return;
		}
		error = undefined;
		code = formatInvitationCode(normalized);
		onJoin(normalized);
	}
</script>

<form novalidate onsubmit={submit} class="flex flex-col gap-4 sm:flex-row sm:items-start">
	<div class="flex-1">
		<FormField
			id="join-code"
			label="Invitation code"
			{error}
			hint={hintCode
				? `Spaces, hyphens, and case do not matter. Try ${hintCode} to join the sample household.`
				: 'Spaces, hyphens, and case do not matter.'}
		>
			{#snippet children({ id, describedBy, invalid })}
				<input
					{id}
					type="text"
					bind:value={code}
					autocomplete="off"
					autocapitalize="characters"
					spellcheck="false"
					placeholder="XXXX-XXXX-XXXX-XXXX"
					disabled={busy}
					aria-describedby={describedBy}
					aria-invalid={invalid}
					class="{INPUT_CLASS} font-mono tracking-wider"
				/>
			{/snippet}
		</FormField>
	</div>
	<!-- Aligns with the input, which sits below its label. -->
	<button type="submit" disabled={busy} class={buttonClass('primary', 'sm:mt-[1.625rem]')}>
		<UserPlus class="h-4 w-4" aria-hidden="true" />
		{busy ? 'Joining…' : 'Join household'}
	</button>
</form>
