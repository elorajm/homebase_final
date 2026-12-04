import { createBrowserSupabase } from '#lib/supabase/browser';
import { currentSupabaseConfig } from '#lib/supabase/environment';
import type { LayoutLoad } from './$types';

/**
 * Creates the browser Supabase client when configuration is valid and the code runs in the browser.
 * The `supabase:auth` dependency lets the layout reload its data after a sign-in or sign-out.
 */
export const load: LayoutLoad = ({ data, depends }) => {
	depends('supabase:auth');

	const state = currentSupabaseConfig();
	const supabase =
		typeof window !== 'undefined' && state.status === 'configured'
			? createBrowserSupabase(state.config)
			: null;

	return { ...data, supabase };
};
