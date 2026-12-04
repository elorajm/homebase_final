import type { Session, User } from '@supabase/supabase-js';
import type { HomeBaseSupabaseClient } from '#lib/supabase/database';

// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	namespace App {
		// interface Error {}
		interface Locals {
			/** Server client for this request, or null when Supabase is not configured. */
			supabase: HomeBaseSupabaseClient | null;
			/** Reads the session and verifies the user with the Auth server. */
			safeGetSession: () => Promise<{ session: Session | null; user: User | null }>;
		}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
}

export {};
