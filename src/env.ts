import { defineEnvVars } from '@sveltejs/kit/env';
import { validatePublicSupabaseKey, validatePublicSupabaseUrl } from '#lib/supabase/config';

/**
 * Environment variables for the app. Each variable is validated when the app starts, and the
 * public ones are also available to browser code through `$app/env/public`.
 *
 * Both Supabase variables are optional. When they are empty, the app runs on its sample-data
 * preview with the placeholder sign-in provider.
 */
export const variables = defineEnvVars({
	PUBLIC_SUPABASE_URL: {
		public: true,
		schema: validatePublicSupabaseUrl,
		description: 'Supabase project URL, such as https://your-project-ref.supabase.co'
	},
	PUBLIC_SUPABASE_PUBLISHABLE_KEY: {
		public: true,
		schema: validatePublicSupabaseKey,
		description: 'Supabase publishable key, which starts with sb_publishable_'
	}
});
