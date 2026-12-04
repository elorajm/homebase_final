/** The minimum part of the Supabase auth client that session reading needs. */
export interface SessionAuthApi<TSession, TUser> {
	getSession(): Promise<{ data: { session: TSession | null }; error: unknown }>;
	getUser(): Promise<{ data: { user: TUser | null }; error: unknown }>;
}

export interface VerifiedSession<TSession, TUser> {
	session: TSession | null;
	user: TUser | null;
}

/**
 * Reads the request's session and verifies the user with the Auth server.
 *
 * `getSession()` refreshes tokens when they are close to expiry, and the server client
 * writes the refreshed cookies back. `getSession()` does not authenticate the user, since
 * cookies can be forged, so `getUser()` makes the final check. A session is returned only
 * when both steps succeed.
 */
export async function readVerifiedSession<TSession, TUser>(
	auth: SessionAuthApi<TSession, TUser>
): Promise<VerifiedSession<TSession, TUser>> {
	const sessionResult = await auth.getSession();
	const session = sessionResult.data.session;
	if (!session) {
		return { session: null, user: null };
	}

	const userResult = await auth.getUser();
	if (userResult.error || !userResult.data.user) {
		return { session: null, user: null };
	}

	return { session, user: userResult.data.user };
}
