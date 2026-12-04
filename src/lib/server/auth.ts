import { redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import type { AuthUser } from '#lib/auth/types';
import { toAuthUser } from '#lib/auth/user';

/** The two request values the guards read. The real `App.Locals` satisfies this shape. */
export type GuardLocals = Pick<App.Locals, 'safeGetSession'> & { supabase: object | null };

/** Route ID of the page for choosing a new password. A recovery link signs the visitor in first. */
export const RESET_ROUTE_ID = '/(auth)/reset-password';

/**
 * Sends a visitor to sign in, and then back to `path`, which is the page's pathname and query.
 * The sign-in page checks the value again before using it.
 */
export function loginRedirectTarget(path: string): string {
	const params = new URLSearchParams({ redirectTo: path });
	return `${resolve('/(auth)/login')}?${params.toString()}`;
}

/**
 * Returns the verified signed-in user, or redirects to sign-in.
 * The user comes from a verified lookup, not from the session cookie alone.
 */
export async function requireAuthenticatedUser(locals: GuardLocals, url: URL): Promise<AuthUser> {
	const { user } = await locals.safeGetSession();
	if (!user) {
		redirect(303, loginRedirectTarget(`${url.pathname}${url.search}`));
	}
	return toAuthUser(user);
}

/**
 * Protects the signed-in application. Without a Supabase configuration there are no accounts,
 * so the sample preview stays open, as described in docs/setup.md.
 */
export async function protectAppRoute(locals: GuardLocals, url: URL): Promise<void> {
	if (!locals.supabase) return;
	await requireAuthenticatedUser(locals, url);
}

/**
 * Sends a signed-in visitor from the sign-in, registration, or reset-request pages to the dashboard.
 * The password-reset page is exempt, because the recovery link signs the visitor in there.
 */
export async function redirectSignedInVisitor(
	locals: GuardLocals,
	routeId: string | null
): Promise<void> {
	if (!locals.supabase || routeId === RESET_ROUTE_ID) return;
	const { user } = await locals.safeGetSession();
	if (user) {
		redirect(303, resolve('/(app)/dashboard'));
	}
}
