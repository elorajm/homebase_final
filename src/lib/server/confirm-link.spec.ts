import { describe, expect, it, vi } from 'vitest';
import { completeEmailLink, type ConfirmClient, type ConfirmPaths } from './confirm-link';

const PATHS: ConfirmPaths = {
	login: '/login',
	defaultNext: '/dashboard',
	recoveryNext: '/reset-password'
};

/** A fake client whose verification succeeds unless a test passes an error. */
function fakeClient(error: unknown = null) {
	const verifyOtp = vi.fn<ConfirmClient['auth']['verifyOtp']>(() => Promise.resolve({ error }));
	return { client: { auth: { verifyOtp } } satisfies ConfirmClient, verifyOtp };
}

describe('completeEmailLink', () => {
	it('sends the visitor to sign-in when Supabase is not configured', async () => {
		expect(
			await completeEmailLink(null, new URLSearchParams('token_hash=a&type=signup'), PATHS)
		).toBe('/login?error=not-configured');
	});

	it('rejects a link with a missing or unknown type without contacting Supabase', async () => {
		const { client, verifyOtp } = fakeClient();

		expect(
			await completeEmailLink(client, new URLSearchParams('token_hash=a&type=login'), PATHS)
		).toBe('/login?error=invalid-link');
		expect(verifyOtp).not.toHaveBeenCalled();
	});

	it('exchanges a sign-up token and continues to the dashboard', async () => {
		const { client, verifyOtp } = fakeClient();

		const target = await completeEmailLink(
			client,
			new URLSearchParams('token_hash=token-value&type=signup'),
			PATHS
		);

		expect(target).toBe('/dashboard');
		expect(verifyOtp).toHaveBeenCalledWith({ type: 'signup', token_hash: 'token-value' });
	});

	it('sends a recovery link to the new-password page', async () => {
		const { client, verifyOtp } = fakeClient();

		const target = await completeEmailLink(
			client,
			new URLSearchParams('token_hash=token-value&type=recovery'),
			PATHS
		);

		expect(target).toBe('/reset-password');
		expect(verifyOtp).toHaveBeenCalledWith({ type: 'recovery', token_hash: 'token-value' });
	});

	it('reports an expired or used link with a generic error code, and keeps the provider message out', async () => {
		const { client } = fakeClient({
			code: 'otp_expired',
			message: 'Token has expired or is invalid'
		});

		const target = await completeEmailLink(
			client,
			new URLSearchParams('token_hash=token-value&type=recovery'),
			PATHS
		);

		expect(target).toBe('/login?error=expired-link');
		expect(target).not.toContain('token-value');
	});

	it('keeps an in-app next path from the link', async () => {
		const { client } = fakeClient();

		expect(
			await completeEmailLink(
				client,
				new URLSearchParams('token_hash=a&type=signup&next=/tasks'),
				PATHS
			)
		).toBe('/tasks');
	});
});
