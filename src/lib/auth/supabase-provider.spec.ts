import { describe, expect, it, vi } from 'vitest';
import { createSupabaseAuthProvider, type ProviderAuthApi } from './supabase-provider';

const ORIGIN = 'https://homebase.example';
const CONFIRM_URL = `${ORIGIN}/auth/confirm`;
const SESSION = { access_token: 'token-not-real' };
const USER = {
	id: 'user-1',
	email: 'sam@example.com',
	user_metadata: { display_name: 'Sam Rivera' }
};

/** A fake Supabase auth API that succeeds unless a test overrides one method. */
function fakeAuth(overrides: Partial<ProviderAuthApi> = {}): ProviderAuthApi {
	return {
		signInWithPassword: () =>
			Promise.resolve({ data: { user: USER, session: SESSION }, error: null }),
		signUp: () => Promise.resolve({ data: { user: USER, session: null }, error: null }),
		resetPasswordForEmail: () => Promise.resolve({ error: null }),
		updateUser: () => Promise.resolve({ error: null }),
		signOut: () => Promise.resolve({ error: null }),
		getUser: () => Promise.resolve({ data: { user: USER }, error: null }),
		...overrides
	};
}

describe('createSupabaseAuthProvider sign-in', () => {
	it('reports signed-in only when Supabase returned a session', async () => {
		const signInWithPassword = vi.fn(() =>
			Promise.resolve({ data: { user: USER, session: SESSION }, error: null })
		);
		const provider = createSupabaseAuthProvider({
			auth: fakeAuth({ signInWithPassword }),
			origin: ORIGIN
		});

		const result = await provider.signIn({
			email: 'sam@example.com',
			password: 'example-password'
		});

		expect(result).toEqual({ status: 'succeeded', next: 'signed-in' });
		expect(signInWithPassword).toHaveBeenCalledWith({
			email: 'sam@example.com',
			password: 'example-password'
		});
	});

	it('shows a safe message for invalid credentials', async () => {
		const provider = createSupabaseAuthProvider({
			auth: fakeAuth({
				signInWithPassword: () =>
					Promise.resolve({
						data: { user: null, session: null },
						error: {
							code: 'invalid_credentials',
							message: 'Invalid login credentials for sam@example.com'
						}
					})
			}),
			origin: ORIGIN
		});

		const result = await provider.signIn({ email: 'sam@example.com', password: 'wrong' });

		expect(result).toEqual({
			status: 'rejected',
			message: 'Check your email and password, then try again.'
		});
	});

	it('treats a missing session without an error as a failure, not a sign-in', async () => {
		const provider = createSupabaseAuthProvider({
			auth: fakeAuth({
				signInWithPassword: () =>
					Promise.resolve({ data: { user: null, session: null }, error: null })
			}),
			origin: ORIGIN
		});

		expect((await provider.signIn({ email: 'sam@example.com', password: 'x' })).status).toBe(
			'rejected'
		);
	});

	it('converts a thrown network error into a generic rejection', async () => {
		const provider = createSupabaseAuthProvider({
			auth: fakeAuth({
				signInWithPassword: () =>
					Promise.reject(new Error('fetch failed: connect ECONNREFUSED 10.0.0.1'))
			}),
			origin: ORIGIN
		});

		const result = await provider.signIn({ email: 'sam@example.com', password: 'x' });

		expect(result).toEqual({
			status: 'rejected',
			message: 'Something went wrong. Try again in a moment.'
		});
		expect(JSON.stringify(result)).not.toContain('ECONNREFUSED');
	});
});

describe('createSupabaseAuthProvider registration', () => {
	it('sends the display name and the confirmation link', async () => {
		const signUp = vi.fn(() =>
			Promise.resolve({ data: { user: USER, session: null }, error: null })
		);
		const provider = createSupabaseAuthProvider({ auth: fakeAuth({ signUp }), origin: ORIGIN });

		await provider.register({
			fullName: 'Sam Rivera',
			email: 'sam@example.com',
			password: 'example-password'
		});

		expect(signUp).toHaveBeenCalledWith({
			email: 'sam@example.com',
			password: 'example-password',
			options: { data: { display_name: 'Sam Rivera' }, emailRedirectTo: CONFIRM_URL }
		});
	});

	it('asks for email confirmation when no session is returned', async () => {
		const provider = createSupabaseAuthProvider({ auth: fakeAuth(), origin: ORIGIN });

		expect(
			await provider.register({
				fullName: 'Sam',
				email: 'sam@example.com',
				password: 'example-password'
			})
		).toEqual({ status: 'succeeded', next: 'check-email' });
	});

	it('uses the same generic message when the account already exists', async () => {
		const provider = createSupabaseAuthProvider({
			auth: fakeAuth({
				signUp: () =>
					Promise.resolve({
						data: { user: null, session: null },
						error: { code: 'user_already_exists', message: 'User already registered' }
					})
			}),
			origin: ORIGIN
		});

		const result = await provider.register({
			fullName: 'Sam',
			email: 'sam@example.com',
			password: 'example-password'
		});

		expect(result.status).toBe('rejected');
		if (result.status === 'rejected') expect(result.message).not.toContain('already registered');
	});
});

describe('createSupabaseAuthProvider password and session actions', () => {
	it('requests a reset that returns to the confirmation route, and reports only that the request was made', async () => {
		const resetPasswordForEmail = vi.fn(() => Promise.resolve({ error: null }));
		const provider = createSupabaseAuthProvider({
			auth: fakeAuth({ resetPasswordForEmail }),
			origin: ORIGIN
		});

		expect(await provider.requestPasswordReset('sam@example.com')).toEqual({
			status: 'succeeded',
			next: 'email-sent'
		});
		expect(resetPasswordForEmail).toHaveBeenCalledWith('sam@example.com', {
			redirectTo: CONFIRM_URL
		});
	});

	it('updates the password, and signs out of this browser only', async () => {
		const signOut = vi.fn(() => Promise.resolve({ error: null }));
		const provider = createSupabaseAuthProvider({ auth: fakeAuth({ signOut }), origin: ORIGIN });

		expect(await provider.updatePassword('a-new-password')).toEqual({
			status: 'succeeded',
			next: 'password-updated'
		});
		expect(await provider.signOut()).toEqual({ status: 'succeeded', next: 'signed-out' });
		expect(signOut).toHaveBeenCalledWith({ scope: 'local' });
	});

	it('reports a rejected password update with safe guidance', async () => {
		const provider = createSupabaseAuthProvider({
			auth: fakeAuth({
				updateUser: () => Promise.resolve({ error: { code: 'weak_password', message: 'too weak' } })
			}),
			origin: ORIGIN
		});

		expect(await provider.updatePassword('x')).toEqual({
			status: 'rejected',
			message: 'Choose a stronger password. Use a longer phrase that is hard to guess.'
		});
	});

	it('returns the current user from the verified user lookup, and null when there is none', async () => {
		const signedIn = createSupabaseAuthProvider({ auth: fakeAuth(), origin: ORIGIN });
		expect(await signedIn.getCurrentUser()).toEqual({
			id: 'user-1',
			email: 'sam@example.com',
			displayName: 'Sam Rivera'
		});

		const anonymous = createSupabaseAuthProvider({
			auth: fakeAuth({
				getUser: () => Promise.resolve({ data: { user: null }, error: { message: 'no session' } })
			}),
			origin: ORIGIN
		});
		expect(await anonymous.getCurrentUser()).toBeNull();
	});
});
