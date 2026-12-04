import { describe, expect, it } from 'vitest';
import { readVerifiedSession } from './session';

const SESSION = { access_token: 'token-not-real' };
const USER = { id: 'user-1' };

describe('readVerifiedSession', () => {
	it('returns the session only after the user is verified with the Auth server', async () => {
		const result = await readVerifiedSession({
			getSession: () => Promise.resolve({ data: { session: SESSION }, error: null }),
			getUser: () => Promise.resolve({ data: { user: USER }, error: null })
		});

		expect(result).toEqual({ session: SESSION, user: USER });
	});

	it('returns nothing when there is no session, without asking the Auth server', async () => {
		let verified = false;
		const result = await readVerifiedSession({
			getSession: () => Promise.resolve({ data: { session: null }, error: null }),
			getUser: () => {
				verified = true;
				return Promise.resolve({ data: { user: USER }, error: null });
			}
		});

		expect(result).toEqual({ session: null, user: null });
		expect(verified).toBe(false);
	});

	it('rejects a session the Auth server does not verify, even if cookies contain one', async () => {
		const result = await readVerifiedSession({
			getSession: () => Promise.resolve({ data: { session: SESSION }, error: null }),
			getUser: () => Promise.resolve({ data: { user: null }, error: { message: 'invalid JWT' } })
		});

		expect(result).toEqual({ session: null, user: null });
	});
});
