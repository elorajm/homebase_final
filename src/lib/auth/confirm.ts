import { safeNextPath } from './redirect';

/** Path of the route that verifies email confirmation and recovery links. */
export const CONFIRM_PATH = '/auth/confirm';

/** Confirmation-link types that the app accepts. Anything else is rejected. */
export const CONFIRM_TYPES = [
	'signup',
	'recovery',
	'invite',
	'email_change',
	'email',
	'magiclink'
] as const;
export type ConfirmType = (typeof CONFIRM_TYPES)[number];

export interface ConfirmParams {
	tokenHash: string;
	type: ConfirmType;
	next: string;
}

/** Where a confirmed link leads when the link does not name a `next` path. */
export interface ConfirmDestinations {
	/** Sign-up and other confirmations. */
	defaultNext: string;
	/** Password recovery, which must open the page for choosing a new password. */
	recoveryNext: string;
}

function isConfirmType(value: string): value is ConfirmType {
	return (CONFIRM_TYPES as readonly string[]).includes(value);
}

/**
 * Reads the query string of an email confirmation link.
 * Returns `null` when the token or type is missing or unknown, so the caller can send
 * the user back with a generic error.
 */
export function parseConfirmParams(
	params: URLSearchParams,
	destinations: ConfirmDestinations
): ConfirmParams | null {
	const tokenHash = params.get('token_hash');
	const type = params.get('type');

	if (!tokenHash || tokenHash.length > 256 || !type || !isConfirmType(type)) {
		return null;
	}

	const fallback = type === 'recovery' ? destinations.recoveryNext : destinations.defaultNext;
	return { tokenHash, type, next: safeNextPath(params.get('next'), fallback) };
}
