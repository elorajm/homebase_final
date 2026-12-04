import { redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { completeEmailLink } from '#lib/server/confirm-link';
import type { RequestHandler } from './$types';

/**
 * Completes an email link: sign-up confirmation, email change, or password recovery.
 *
 * Recovery links open the page for choosing a new password. Failures send the visitor to
 * sign-in with a generic error code.
 */
export const GET: RequestHandler = async ({ url, locals }) => {
	const target = await completeEmailLink(locals.supabase, url.searchParams, {
		login: resolve('/(auth)/login'),
		defaultNext: resolve('/(app)/dashboard'),
		recoveryNext: resolve('/(auth)/reset-password')
	});
	redirect(303, target);
};
