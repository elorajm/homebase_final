import type { LayoutServerLoad } from './$types';
import { toAuthUser } from '#lib/auth/user';

export const load: LayoutServerLoad = async ({ locals, cookies }) => {
	const { session, user } = await locals.safeGetSession();

	return {
		authUser: user ? toAuthUser(user) : null,
		// The expiry lets the browser notice a session change. Tokens are never sent to the page.
		sessionExpiresAt: session?.expires_at ?? null,
		supabaseConfigured: locals.supabase !== null,
		// The request's cookies let the universal layout build a server-side client during SSR,
		// so page loads can query the database as the signed-in user on both sides.
		cookies: cookies.getAll()
	};
};
