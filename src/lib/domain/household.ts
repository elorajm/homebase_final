import type { HouseholdDraft, InvitationDraft } from './drafts';
import type { HouseholdRole, Invitation, InvitationStatus, IsoDate, Member } from './types';

/**
 * Household rules shared by the forms and the data sources. The limits mirror the API and
 * database constraints in docs/api.md section 5 and docs/database.md section 4.
 */

/** Error codes the household data source can raise. They match the API error codes. */
export type HouseholdErrorCode =
	| 'FORBIDDEN'
	| 'NOT_FOUND'
	| 'VALIDATION_FAILED'
	| 'LAST_ADMIN_REQUIRED'
	| 'INVITATION_INVALID'
	| 'ALREADY_MEMBER'
	| 'CONFLICT';

export const HOUSEHOLD_ERROR_MESSAGES: Record<HouseholdErrorCode, string> = {
	FORBIDDEN: 'Only household admins can do that.',
	NOT_FOUND: 'That household or member could not be found.',
	VALIDATION_FAILED: 'Check the highlighted fields and try again.',
	LAST_ADMIN_REQUIRED:
		'A household needs at least one admin. Promote someone else first, or delete the household.',
	INVITATION_INVALID: 'That code is not valid. It may be mistyped, expired, revoked, or used up.',
	ALREADY_MEMBER: 'You are already a member of that household.',
	CONFLICT: 'That change conflicts with the current state. Reload and try again.'
};

export class HouseholdError extends Error {
	readonly code: HouseholdErrorCode;

	constructor(code: HouseholdErrorCode, message = HOUSEHOLD_ERROR_MESSAGES[code]) {
		super(message);
		this.name = 'HouseholdError';
		this.code = code;
	}
}

/** Turns any thrown value into a message the page can show. */
export function householdErrorMessage(error: unknown): string {
	if (error instanceof HouseholdError) return error.message;
	if (error instanceof Error && error.message) return error.message;
	return 'Something went wrong. Try again.';
}

/** Time zones offered by the household forms. The API validates against the full IANA list. */
export const TIME_ZONES = [
	'America/Anchorage',
	'America/Los_Angeles',
	'America/Denver',
	'America/Phoenix',
	'America/Chicago',
	'America/New_York',
	'America/Toronto',
	'America/Mexico_City',
	'America/Sao_Paulo',
	'Europe/London',
	'Europe/Berlin',
	'Europe/Madrid',
	'Asia/Tokyo',
	'Australia/Sydney',
	'Pacific/Honolulu',
	'UTC'
] as const;

export const CURRENCIES = ['USD', 'CAD', 'EUR', 'GBP', 'AUD', 'MXN', 'JPY'] as const;

export const HOUSEHOLD_NAME_MAX = 80;

export type HouseholdFieldErrors = Partial<Record<keyof HouseholdDraft, string>>;

export type ValidationResult<T, E> = { ok: true; value: T } | { ok: false; errors: E };

/** Trims the name and checks every field against the API rules. */
export function validateHouseholdDraft(
	draft: HouseholdDraft
): ValidationResult<HouseholdDraft, HouseholdFieldErrors> {
	const errors: HouseholdFieldErrors = {};
	const name = draft.name.trim();
	if (name.length === 0 || name.length > HOUSEHOLD_NAME_MAX) {
		errors.name = `Enter a household name of 1 to ${HOUSEHOLD_NAME_MAX} characters.`;
	}
	if (!TIME_ZONES.includes(draft.timeZone as (typeof TIME_ZONES)[number])) {
		errors.timeZone = 'Choose a time zone from the list.';
	}
	if (!/^[A-Z]{3}$/.test(draft.currencyCode)) {
		errors.currencyCode = 'Choose a three-letter currency code.';
	}
	if (Object.keys(errors).length > 0) return { ok: false, errors };
	return { ok: true, value: { name, timeZone: draft.timeZone, currencyCode: draft.currencyCode } };
}

export const INVITATION_EXPIRY_MAX_DAYS = 30;
export const INVITATION_MAX_USES = 20;

export type InvitationFieldErrors = Partial<Record<keyof InvitationDraft, string>>;

export function validateInvitationDraft(
	draft: InvitationDraft
): ValidationResult<InvitationDraft, InvitationFieldErrors> {
	const errors: InvitationFieldErrors = {};
	if (
		!Number.isInteger(draft.expiresInDays) ||
		draft.expiresInDays < 1 ||
		draft.expiresInDays > INVITATION_EXPIRY_MAX_DAYS
	) {
		errors.expiresInDays = `Choose an expiry from 1 to ${INVITATION_EXPIRY_MAX_DAYS} days.`;
	}
	if (
		!Number.isInteger(draft.maxUses) ||
		draft.maxUses < 1 ||
		draft.maxUses > INVITATION_MAX_USES
	) {
		errors.maxUses = `Enter a whole number of uses from 1 to ${INVITATION_MAX_USES}.`;
	}
	if (Object.keys(errors).length > 0) return { ok: false, errors };
	return { ok: true, value: { ...draft } };
}

/**
 * Invitation codes use 16 characters from an alphabet without 0, O, 1, and I, so a code
 * read aloud or copied by hand is unambiguous. Codes are shown as four groups of four.
 */
export const INVITATION_CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
export const INVITATION_CODE_LENGTH = 16;

/** Removes spaces and hyphens and upper-cases the code, as the API does before hashing. */
export function normalizeInvitationCode(input: string): string {
	return input.replace(/[\s-]/g, '').toUpperCase();
}

export function isWellFormedInvitationCode(normalized: string): boolean {
	if (normalized.length !== INVITATION_CODE_LENGTH) return false;
	return [...normalized].every((character) => INVITATION_CODE_ALPHABET.includes(character));
}

/** Formats a normalized code as `XXXX-XXXX-XXXX-XXXX`. */
export function formatInvitationCode(normalized: string): string {
	return normalized.match(/.{1,4}/g)?.join('-') ?? normalized;
}

/** Produces a normalized code. `random` is injectable so tests stay deterministic. */
export function generateInvitationCode(random: () => number = Math.random): string {
	let code = '';
	for (let index = 0; index < INVITATION_CODE_LENGTH; index += 1) {
		const position = Math.min(
			INVITATION_CODE_ALPHABET.length - 1,
			Math.floor(random() * INVITATION_CODE_ALPHABET.length)
		);
		code += INVITATION_CODE_ALPHABET.charAt(position);
	}
	return code;
}

/** Admins manage details, members, roles, and invitations. See docs/system.md section 6. */
export function canManageHousehold(role: HouseholdRole | undefined): boolean {
	return role === 'admin';
}

export function adminCount(members: readonly Member[]): number {
	return members.filter((member) => member.role === 'admin').length;
}

/** True when demoting or removing this member would leave the household without an admin. */
export function isLastAdmin(members: readonly Member[], memberId: string): boolean {
	const member = members.find((candidate) => candidate.id === memberId);
	return member?.role === 'admin' && adminCount(members) === 1;
}

/**
 * Derives an invitation's status from its stored fields. A revoked invitation stays
 * revoked even if it has not expired. Expiry is checked against `today`.
 */
export function invitationStatus(invitation: Invitation, today: IsoDate): InvitationStatus {
	if (invitation.revokedOn !== null) return 'revoked';
	if (invitation.expiresOn < today) return 'expired';
	if (invitation.useCount >= invitation.maxUses) return 'exhausted';
	return 'active';
}
