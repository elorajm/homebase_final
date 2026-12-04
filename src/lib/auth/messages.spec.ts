import { describe, expect, it } from 'vitest';
import {
	AUTH_MESSAGES,
	callbackErrorMessage,
	describeAuthResult,
	SUCCESS_MESSAGES
} from './messages';

describe('callbackErrorMessage', () => {
	it('explains each error that an email link or a redirect can send', () => {
		expect(callbackErrorMessage('invalid-link')).toBe('This link is not valid. Request a new one.');
		expect(callbackErrorMessage('expired-link')).toContain('expired or was already used');
		expect(callbackErrorMessage('not-configured')).toContain('not connected');
	});

	it('returns nothing for a missing or unknown code, so no unexpected text appears', () => {
		expect(callbackErrorMessage(null)).toBeUndefined();
		expect(callbackErrorMessage('<script>')).toBeUndefined();
	});
});

describe('describeAuthResult', () => {
	it('uses the placeholder message while the provider is not connected', () => {
		expect(describeAuthResult({ status: 'not-connected' }, AUTH_MESSAGES.register)).toBe(
			AUTH_MESSAGES.register
		);
	});

	it('shows the provider message for a rejected request', () => {
		expect(describeAuthResult({ status: 'rejected', message: 'Try again later.' }, '')).toBe(
			'Try again later.'
		);
	});

	it('returns no message for a sign-in, because the form navigates instead', () => {
		expect(describeAuthResult({ status: 'succeeded', next: 'signed-in' }, '')).toBe('');
	});

	it('describes each successful step with wording that matches what happened', () => {
		expect(describeAuthResult({ status: 'succeeded', next: 'check-email' }, '')).toBe(
			SUCCESS_MESSAGES.checkEmail
		);
		expect(describeAuthResult({ status: 'succeeded', next: 'email-sent' }, '')).toBe(
			SUCCESS_MESSAGES.emailSent
		);
		expect(describeAuthResult({ status: 'succeeded', next: 'password-updated' }, '')).toBe(
			SUCCESS_MESSAGES.passwordUpdated
		);
		expect(describeAuthResult({ status: 'succeeded', next: 'signed-out' }, '')).toBe(
			SUCCESS_MESSAGES.signedOut
		);
	});

	it('never describes a placeholder action as completed or sent', () => {
		const wording = Object.values(AUTH_MESSAGES).join(' ').toLowerCase();

		expect(wording).not.toMatch(
			/account (has been )?created\b|email (has been )?sent|welcome|you are now signed in/
		);
		expect(AUTH_MESSAGES.register).toContain('No account was created.');
		expect(AUTH_MESSAGES.passwordReset).toContain('No email was sent.');
	});

	it('never says an email was sent when the request only asks for one', () => {
		expect(SUCCESS_MESSAGES.emailSent).toContain('If an account exists');
		expect(SUCCESS_MESSAGES.checkEmail).toContain('Check your email');
	});
});
