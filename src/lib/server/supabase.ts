import { createServerClient, type CookieMethodsServer } from '@supabase/ssr';
import type { SupabaseConfig } from '#lib/supabase/config';
import type { Database, HomeBaseSupabaseClient } from '#lib/supabase/database';

/**
 * Creates a Supabase client for one server request. A new client is required for each
 * request, because it holds that request's cookies and nothing may be shared between users.
 *
 * `cookies` must implement both `getAll` and `setAll`. Token refreshes are written back
 * through `setAll`, and omitting it causes silent logouts.
 */
export function createServerSupabase(
	config: SupabaseConfig,
	cookies: CookieMethodsServer
): HomeBaseSupabaseClient {
	return createServerClient<Database>(config.url, config.publishableKey, { cookies });
}
