import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Database types for the Supabase client.
 *
 * This is the empty shape that `supabase gen types typescript` produces for a schema without tables.
 * The foundation migration creates `profiles`, `households`, and `household_members`, so the generated
 * types should replace this file once the migration has been applied to a project. Until then, the client
 * is typed as having no tables, and queries are not checked against a schema.
 */
export interface Database {
	public: {
		Tables: Record<never, never>;
		Views: Record<never, never>;
		Functions: Record<never, never>;
		Enums: Record<never, never>;
		CompositeTypes: Record<never, never>;
	};
}

export type HomeBaseSupabaseClient = SupabaseClient<Database>;
