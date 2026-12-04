import { defineConfig } from '@playwright/test';

/**
 * Two modes:
 * - Placeholder (default): the Supabase variables are cleared for the server and the sample preview
 *   is requested explicitly (`HOMEBASE_SAMPLE_PREVIEW=1`, because a production build refuses to
 *   serve sample data otherwise), so the app runs its sample preview whatever `.env` contains.
 * - Connected (HOMEBASE_E2E_CONNECTED=1): the server uses the values in `.env`. The connected tests
 *   check routing and validation only. They never sign in, register, or send an email.
 */
const connected = process.env.HOMEBASE_E2E_CONNECTED === '1';
const inherited = Object.fromEntries(
	Object.entries(process.env).filter((entry): entry is [string, string] => entry[1] !== undefined)
);

export default defineConfig({
	webServer: {
		command: 'npm run build && npm run preview',
		port: 4173,
		env: connected
			? inherited
			: {
					...inherited,
					PUBLIC_SUPABASE_URL: '',
					PUBLIC_SUPABASE_PUBLISHABLE_KEY: '',
					HOMEBASE_SAMPLE_PREVIEW: '1'
				}
	},
	testMatch: '**/*.e2e.{ts,js}'
});
