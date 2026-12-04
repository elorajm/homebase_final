import type { User } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import {
	loginRedirectTarget,
	protectAppRoute,
	redirectSignedInVisitor,
	requireAuthenticatedUser,
	type GuardLocals
} from './auth';

/** Builds a Supabase `User` with the fields the app reads. The other fields are optional. */
function makeUser(overrides: Partial<Pick<User, 'id' | 'email' | 'user_metadata'>>): User {
	return {
		id: 'user-default',
		app_metadata: {},
		user_metadata: {},
		aud: 'authenticated',
		created_at: '2026-11-20T00:00:00Z',
		...overrides
	};
}

/** Locals for a request. `configured` decides whether the guards talk to Supabase at all. */
function localsFor(user: User | null, configured = true): GuardLocals {
	return {
		supabase: configured ? {} : null,
		safeGetSession: () => Promise.resolve({ session: null, user })
	};
}

const TASKS_URL = new URL('https://homebase.example/tasks?filter=mine');

describe('loginRedirectTarget', () => {
	it('sends visitors to sign-in with the page they wanted, including its query', () => {
		expect(loginRedirectTarget('/tasks?filter=mine')).toBe(
			'/login?redirectTo=%2Ftasks%3Ffilter%3Dmine'
		);
	});
});

describe('requireAuthenticatedUser', () => {
	it('redirects a visitor without a verified user to sign-in, keeping the destination', async () => {
		await expect(requireAuthenticatedUser(localsFor(null), TASKS_URL)).rejects.toMatchObject({
			status: 303,
			location: '/login?redirectTo=%2Ftasks%3Ffilter%3Dmine'
		});
	});

	it('returns the signed-in user as an application user', async () => {
		const user = await requireAuthenticatedUser(
			localsFor(
				makeUser({ id: 'user-1', email: 'sam@example.com', user_metadata: { display_name: 'Sam' } })
			),
			new URL('https://homebase.example/dashboard')
		);

		expect(user).toEqual({ id: 'user-1', email: 'sam@example.com', displayName: 'Sam' });
	});
});

describe('protectAppRoute', () => {
	it('redirects a visitor without a session to sign-in when Supabase is configured', async () => {
		await expect(protectAppRoute(localsFor(null), TASKS_URL)).rejects.toMatchObject({
			status: 303,
			location: '/login?redirectTo=%2Ftasks%3Ffilter%3Dmine'
		});
	});

	it('lets a signed-in visitor through', async () => {
		await expect(
			protectAppRoute(localsFor(makeUser({ email: 'sam@example.com' })), TASKS_URL)
		).resolves.toBeUndefined();
	});

	it('keeps the sample preview open when Supabase is not configured', async () => {
		await expect(protectAppRoute(localsFor(null, false), TASKS_URL)).resolves.toBeUndefined();
	});
});

describe('redirectSignedInVisitor', () => {
	it('sends a signed-in visitor on sign-in pages to the dashboard', async () => {
		await expect(
			redirectSignedInVisitor(localsFor(makeUser({})), '/(auth)/login')
		).rejects.toMatchObject({ status: 303, location: '/dashboard' });
	});

	it('leaves a visitor without a session on the sign-in pages', async () => {
		await expect(
			redirectSignedInVisitor(localsFor(null), '/(auth)/login')
		).resolves.toBeUndefined();
	});

	it('does not redirect from the password-reset page, because the recovery link signs the visitor in', async () => {
		await expect(
			redirectSignedInVisitor(localsFor(makeUser({})), '/(auth)/reset-password')
		).resolves.toBeUndefined();
	});

	it('does nothing when Supabase is not configured', async () => {
		await expect(
			redirectSignedInVisitor(localsFor(makeUser({}), false), '/(auth)/login')
		).resolves.toBeUndefined();
	});
});
