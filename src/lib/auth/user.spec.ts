import { describe, expect, it } from 'vitest';
import { toAuthUser } from './user';

describe('toAuthUser', () => {
	it('uses the trimmed display name from sign-up metadata', () => {
		expect(
			toAuthUser({
				id: 'user-1',
				email: 'sam@example.com',
				user_metadata: { display_name: '  Sam Rivera  ' }
			})
		).toEqual({ id: 'user-1', email: 'sam@example.com', displayName: 'Sam Rivera' });
	});

	it('falls back to the email local part, not the full address', () => {
		expect(toAuthUser({ id: 'user-2', email: 'alex.rivera@example.com' }).displayName).toBe(
			'alex.rivera'
		);
	});

	it('falls back to a neutral name when neither metadata nor email is usable', () => {
		expect(
			toAuthUser({ id: 'user-3', email: null, user_metadata: { display_name: '   ' } })
		).toEqual({
			id: 'user-3',
			email: '',
			displayName: 'Household member'
		});
	});

	it('ignores non-string metadata and limits the name to 50 characters', () => {
		expect(
			toAuthUser({ id: 'user-4', email: 'x@example.com', user_metadata: { display_name: 42 } })
				.displayName
		).toBe('x');
		expect(
			toAuthUser({ id: 'user-5', user_metadata: { display_name: 'n'.repeat(70) } }).displayName
		).toHaveLength(50);
	});
});
