import { defineEnvVars } from '@sveltejs/kit/env';
import { parseSamplePreviewFlag } from '#lib/sample-preview';
import { validatePublicSupabaseKey, validatePublicSupabaseUrl } from '#lib/supabase/config';

/**
 * Environment variables for the app. Each variable is validated when the app starts, and the
 * public ones are also available to browser code through `$app/env/public`.
 *
 * Both Supabase variables are optional in development, where the app then runs on its sample-data
 * preview with the placeholder sign-in provider. A production build without them refuses to serve
 * unless `HOMEBASE_SAMPLE_PREVIEW=1` opts into the preview (see `src/hooks.server.ts`).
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
	},
	HOMEBASE_SAMPLE_PREVIEW: {
		public: false,
		schema: parseSamplePreviewFlag,
		description:
			'Set to 1 to serve the sample-data preview from a production build without Supabase. Used by the end-to-end tests. Never set this on a real deployment.'
	}
});
