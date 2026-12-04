import { describe, expect, it } from 'vitest';
import { describeAuthError } from './errors';

describe('describeAuthError', () => {
	it('gives specific guidance for known codes', () => {
		expect(
			describeAuthError({ code: 'invalid_credentials', message: 'Invalid login credentials' })
		).toBe('Check your email and password, then try again.');
		expect(describeAuthError({ code: 'email_not_confirmed', message: 'x' })).toContain(
			'Confirm your email'
		);
		expect(describeAuthError({ code: 'weak_password', message: 'x' })).toContain(
			'stronger password'
		);
	});

	it('uses the same wording for an existing account and a new one, so accounts cannot be probed', () => {
		const existing = describeAuthError({
			code: 'user_already_exists',
			message: 'User already registered'
		});
		const emailExists = describeAuthError({ code: 'email_exists', message: 'Email exists' });

		expect(existing).toBe(emailExists);
		expect(existing).not.toContain('already');
	});

	it('treats HTTP 429 as a rate limit even without a known code', () => {
		expect(describeAuthError({ message: 'too many', status: 429 })).toContain('Too many attempts');
	});

	it('never shows the raw error message', () => {
		const raw = 'Database error for user sam@example.com';
		const message = describeAuthError({ message: raw, status: 500 });

		expect(message).toBe('Something went wrong. Try again in a moment.');
		expect(message).not.toContain('sam@example.com');
	});
});
