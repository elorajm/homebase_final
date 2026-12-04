import type { AuthResult } from './types';

/**
 * Wording for authentication results.
 *
 * `AUTH_MESSAGES` is shown while the placeholder provider is active. Each message says what did not
 * happen, so nothing suggests an account was created or an email was sent.
 * `SUCCESS_MESSAGES` is shown after Supabase reports success, and each message states only what
 * actually happened.
 */
export const AUTH_MESSAGES = {
	signIn:
		'Sign-in is not connected in this preview yet. No account was checked, and you are not signed in.',
	register: 'Account creation is not connected in this preview yet. No account was created.',
	passwordReset: 'Password reset is not connected in this preview yet. No email was sent.',
	passwordUpdate:
		'Password changes are not connected in this preview yet. Your password was not changed.',
	received: 'Your request was received.'
} as const;

export const SUCCESS_MESSAGES = {
	checkEmail: 'Check your email for a confirmation link to finish creating your account.',
	emailSent: 'If an account exists for that email address, a password reset link is on its way.',
	passwordUpdated: 'Your password was updated.',
	signedOut: 'You are signed out.'
} as const;

/**
 * Explains why the browser landed on a sign-in page after an email link or a protected page.
 * The codes come from our own redirects, so each message describes the situation directly.
 */
const CALLBACK_MESSAGES: Record<string, string> = {
	'invalid-link': 'This link is not valid. Request a new one.',
	'expired-link': 'This link has expired or was already used. Request a new one.',
	'not-configured': 'Sign-in is not connected in this preview, so the link cannot be used.'
};

/** Returns the message for an error code from a redirect, or `undefined` when there is none. */
export function callbackErrorMessage(code: string | null): string | undefined {
	return code === null ? undefined : CALLBACK_MESSAGES[code];
}

/**
 * Turns an authentication result into the message shown under a form.
 * `fallback` is the placeholder message for the action, used while the provider is not connected.
 * A `signed-in` result returns an empty string, because the form navigates instead of showing a message.
 */
export function describeAuthResult(result: AuthResult, fallback: string): string {
	switch (result.status) {
		case 'not-connected':
			return fallback;
		case 'rejected':
			return result.message;
		case 'succeeded':
			switch (result.next) {
				case 'signed-in':
					return '';
				case 'check-email':
					return SUCCESS_MESSAGES.checkEmail;
				case 'email-sent':
					return SUCCESS_MESSAGES.emailSent;
				case 'password-updated':
					return SUCCESS_MESSAGES.passwordUpdated;
				case 'signed-out':
					return SUCCESS_MESSAGES.signedOut;
			}
	}
}
