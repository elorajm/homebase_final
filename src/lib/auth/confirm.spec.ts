import { describe, expect, it } from 'vitest';
import { parseConfirmParams, type ConfirmDestinations } from './confirm';
import { safeNextPath } from './redirect';

const DESTINATIONS: ConfirmDestinations = {
	defaultNext: '/dashboard',
	recoveryNext: '/reset-password'
};

describe('parseConfirmParams', () => {
	it('reads a valid recovery link and keeps an in-app next path', () => {
		const params = new URLSearchParams('token_hash=abc123&type=recovery&next=/tasks');

		expect(parseConfirmParams(params, DESTINATIONS)).toEqual({
			tokenHash: 'abc123',
			type: 'recovery',
			next: '/tasks'
		});
	});

	it('sends a recovery link without a next path to the new-password page', () => {
		const params = new URLSearchParams('token_hash=abc123&type=recovery');

		expect(parseConfirmParams(params, DESTINATIONS)?.next).toBe('/reset-password');
	});

	it('sends a sign-up confirmation without a next path to the dashboard', () => {
		const params = new URLSearchParams('token_hash=abc123&type=signup');

		expect(parseConfirmParams(params, DESTINATIONS)?.next).toBe('/dashboard');
	});

	it('rejects a missing token, an unknown type, or an oversized token', () => {
		expect(parseConfirmParams(new URLSearchParams('type=recovery'), DESTINATIONS)).toBeNull();
		expect(
			parseConfirmParams(new URLSearchParams('token_hash=a&type=login'), DESTINATIONS)
		).toBeNull();
		expect(
			parseConfirmParams(
				new URLSearchParams(`token_hash=${'t'.repeat(300)}&type=signup`),
				DESTINATIONS
			)
		).toBeNull();
	});

	it('replaces an external next parameter with the default for the link type', () => {
		const signup = new URLSearchParams('token_hash=abc&type=signup&next=https://evil.example');
		const recovery = new URLSearchParams('token_hash=abc&type=recovery&next=//evil.example/reset');

		expect(parseConfirmParams(signup, DESTINATIONS)?.next).toBe('/dashboard');
		expect(parseConfirmParams(recovery, DESTINATIONS)?.next).toBe('/reset-password');
	});
});

describe('safeNextPath', () => {
	it('keeps paths inside the application', () => {
		expect(safeNextPath('/tasks?filter=mine', '/')).toBe('/tasks?filter=mine');
	});

	it('rejects anything that could leave the site or hide a redirect', () => {
		expect(safeNextPath('//evil.example', '/')).toBe('/');
		expect(safeNextPath('https://evil.example', '/')).toBe('/');
		expect(safeNextPath('/\\evil.example', '/')).toBe('/');
		expect(safeNextPath('/tasks\u0000', '/')).toBe('/');
		expect(safeNextPath(null, '/')).toBe('/');
		expect(safeNextPath('tasks', '/')).toBe('/');
	});
});
