import { createBrowserClient, createServerClient, isBrowser } from '@supabase/ssr';
import { createSources } from '#lib/data';
import type { Database } from '#lib/supabase/database';
import { currentSupabaseConfig } from '#lib/supabase/environment';
import type { LayoutLoad } from './$types';

/**
 * Creates the Supabase client for the current side when configuration is valid: a browser
 * client in the browser, and a server client built from the request's cookies during SSR.
 * Both see the same session, so page loads query the database as the signed-in user on
 * either side. The `supabase:auth` dependency lets the layout reload after sign-in or sign-out.
 */
export const load: LayoutLoad = ({ data, depends }) => {
	depends('supabase:auth');

	const state = currentSupabaseConfig();
	let supabase = null;
	if (state.status === 'configured') {
		supabase = isBrowser()
			? createBrowserClient<Database>(state.config.url, state.config.publishableKey)
			: createServerClient<Database>(state.config.url, state.config.publishableKey, {
					cookies: {
						getAll: () => data.cookies,
						setAll: () => {
							// Cookie writes during SSR happen in hooks.server.ts, which owns the response.
						}
					}
				});
	}

	return { ...data, supabase, sources: createSources(supabase) };
};
