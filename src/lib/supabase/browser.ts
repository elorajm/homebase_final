import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseConfig } from './config';
import type { Database, HomeBaseSupabaseClient } from './database';

/**
 * Creates the browser Supabase client. `@supabase/ssr` keeps one shared instance per tab,
 * and it reads and writes the session cookies that the server hook also uses.
 */
export function createBrowserSupabase(config: SupabaseConfig): HomeBaseSupabaseClient {
	return createBrowserClient<Database>(config.url, config.publishableKey);
}
