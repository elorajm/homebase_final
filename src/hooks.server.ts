import type { Handle } from '@sveltejs/kit/hooks';
import { dev } from '$app/env';
import { HOMEBASE_SAMPLE_PREVIEW } from '$app/env/private';
import { currentSupabaseConfig } from '#lib/supabase/environment';
import { createServerSupabase } from '#lib/server/supabase';
import { sampleDataBlockReason } from '#lib/sample-preview';
import { readVerifiedSession } from '#lib/server/session';

/**
 * Creates the request's Supabase client and session reader.
 *
 * Without configuration, development serves the sample preview. A production build does so only
 * when `HOMEBASE_SAMPLE_PREVIEW=1` is set on purpose; otherwise, and whenever the configuration
 * is invalid, every request gets a 503 with a message that names the problem but never a value.
 */
export const handle: Handle = async ({ event, resolve }) => {
	// Headers that must accompany cookie writes so that no cache stores a user's session.
	const cacheHeaders: Record<string, string> = {};
	const state = currentSupabaseConfig();

	const blocked = sampleDataBlockReason({
		state,
		dev,
		samplePreviewAllowed: HOMEBASE_SAMPLE_PREVIEW
	});
	if (blocked) {
		console.error(blocked);
		return new Response(blocked, {
			status: 503,
			headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' }
		});
	}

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
