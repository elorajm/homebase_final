import { PUBLIC_SUPABASE_PUBLISHABLE_KEY, PUBLIC_SUPABASE_URL } from '$app/env/public';
import { readSupabaseConfig, type SupabaseConfigState } from './config';

/**
 * The Supabase configuration for the running app.
 *
 * The values were validated when the app started (`src/env.ts`). This function combines them into a
 * single state, so the app can tell "not configured" from "partly configured".
 */
export function currentSupabaseConfig(): SupabaseConfigState {
	return readSupabaseConfig({
		PUBLIC_SUPABASE_URL,
		PUBLIC_SUPABASE_PUBLISHABLE_KEY
	});
}
