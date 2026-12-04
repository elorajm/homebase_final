import { parseConfirmParams, type ConfirmDestinations, type ConfirmType } from '#lib/auth/confirm';

/** The part of the Supabase client that confirmation links use. The real client satisfies it. */
export interface ConfirmClient {
	auth: {
		verifyOtp(params: { type: ConfirmType; token_hash: string }): Promise<{ error: unknown }>;
	};
}

export interface ConfirmPaths extends ConfirmDestinations {
	login: string;
}

/**
 * Completes an email link and returns the path to redirect to.
 *
 * The one-time token is exchanged on the server, so the session cookies are written to this
 * response. Failures return sign-in with a generic error code. The token is never logged or
 * returned to the page.
 */
export async function completeEmailLink(
	supabase: ConfirmClient | null,
	params: URLSearchParams,
	paths: ConfirmPaths
): Promise<string> {
	if (!supabase) return `${paths.login}?error=not-configured`;

	const confirm = parseConfirmParams(params, paths);
	if (!confirm) return `${paths.login}?error=invalid-link`;

	const { error } = await supabase.auth.verifyOtp({
		type: confirm.type,
		token_hash: confirm.tokenHash
	});
	if (error) return `${paths.login}?error=expired-link`;

	return confirm.next;
}
