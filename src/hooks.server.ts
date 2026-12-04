import type { Handle } from '@sveltejs/kit/hooks';
import { currentSupabaseConfig } from '#lib/supabase/environment';
import { createServerSupabase } from '#lib/server/supabase';
import { readVerifiedSession } from '#lib/server/session';

/**
 * Creates the request's Supabase client and session reader.
 *
 * Without valid configuration, every request gets a null client and no session, and the app
 * keeps using the placeholder provider. Invalid configuration is logged once per request, without
 * the values, so the problem is visible during setup.
 */
export const handle: Handle = async ({ event, resolve }) => {
	// Headers that must accompany cookie writes so that no cache stores a user's session.
	const cacheHeaders: Record<string, string> = {};
	const state = currentSupabaseConfig();

	if (state.status === 'configured') {
		const supabase = createServerSupabase(state.config, {
			getAll: () => event.cookies.getAll(),
			setAll: (cookiesToSet, headers) => {
				for (const { name, value, options } of cookiesToSet) {
					event.cookies.set(name, value, { ...options, path: '/' });
				}
				Object.assign(cacheHeaders, headers);
			}
		});
		event.locals.supabase = supabase;
		event.locals.safeGetSession = () => readVerifiedSession(supabase.auth);
	} else {
		if (state.status === 'invalid') {
			console.error(`Supabase configuration is invalid: ${state.problems.join(' ')}`);
		}
		event.locals.supabase = null;
		event.locals.safeGetSession = () => Promise.resolve({ session: null, user: null });
	}

	const response = await resolve(event, {
		filterSerializedResponseHeaders: (name) =>
			name === 'content-range' || name === 'x-supabase-api-version'
	});

	for (const [name, value] of Object.entries(cacheHeaders)) {
		response.headers.set(name, value);
	}
	return response;
};
