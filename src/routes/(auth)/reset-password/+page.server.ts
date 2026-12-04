import type { PageServerLoad } from './$types';

/**
 * Tells the page whether a recovery session is present. Without one, the form cannot change
 * anything, so the page explains that the link expired or was already used.
 */
export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.supabase) return { state: 'not-connected' as const };
	const { user } = await locals.safeGetSession();
	return { state: user ? ('ready' as const) : ('expired' as const) };
};
