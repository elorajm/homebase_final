/**
 * Supabase configuration, read from the public environment variables.
 *
 * Only the publishable key may reach the browser. The secret key and the database
 * password must never be set in a `PUBLIC_` variable, and this module rejects a
 * secret key in the publishable-key slot. Problem messages never include the value
 * that caused them.
 */

export interface SupabaseConfig {
	/** Origin of the project, such as https://your-project-ref.supabase.co */
	url: string;
	/** Publishable key, which starts with sb_publishable_. Safe to ship to browsers. */
	publishableKey: string;
}

export type SupabaseConfigState =
	| { status: 'configured'; config: SupabaseConfig }
	| { status: 'not-configured' }
	| { status: 'invalid'; problems: string[] };

export interface SupabaseEnvironment {
	PUBLIC_SUPABASE_URL?: string;
	PUBLIC_SUPABASE_PUBLISHABLE_KEY?: string;
}

const PUBLISHABLE_KEY_PREFIX = 'sb_publishable_';
const SECRET_KEY_PREFIX = 'sb_secret_';
const MIN_PUBLISHABLE_KEY_LENGTH = 24;

/**
 * Validates the Supabase variables and reports what is missing or unsafe.
 * Unset variables mean the application runs on its placeholder provider.
 */
export function readSupabaseConfig(env: SupabaseEnvironment): SupabaseConfigState {
	const url = (env.PUBLIC_SUPABASE_URL ?? '').trim();
	const key = (env.PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '').trim();

	if (url === '' && key === '') {
		return { status: 'not-configured' };
	}

	const problems: string[] = [];

	if (url === '') {
		problems.push('PUBLIC_SUPABASE_URL is not set.');
	} else {
		problems.push(...describeUrlProblems(url));
	}

	if (key === '') {
		problems.push('PUBLIC_SUPABASE_PUBLISHABLE_KEY is not set.');
	} else if (key.startsWith(SECRET_KEY_PREFIX)) {
		problems.push(
			'PUBLIC_SUPABASE_PUBLISHABLE_KEY holds a secret key. Use the publishable key instead. Secret keys must never reach the browser.'
		);
	} else if (!key.startsWith(PUBLISHABLE_KEY_PREFIX) || key.length < MIN_PUBLISHABLE_KEY_LENGTH) {
		problems.push(
			`PUBLIC_SUPABASE_PUBLISHABLE_KEY must be a Supabase publishable key, which starts with ${PUBLISHABLE_KEY_PREFIX}.`
		);
	}

	if (problems.length > 0) {
		return { status: 'invalid', problems };
	}

	return {
		status: 'configured',
		config: { url: new URL(url).origin, publishableKey: key }
	};
}

function describeUrlProblems(value: string): string[] {
	let parsed: URL;
	try {
		parsed = new URL(value);
	} catch {
		return ['PUBLIC_SUPABASE_URL must be a valid URL.'];
	}

	const isLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
	if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLocal)) {
		return [
			'PUBLIC_SUPABASE_URL must use https. Plain http is allowed only for a local Supabase stack.'
		];
	}

	if (
		(parsed.pathname !== '/' && parsed.pathname !== '') ||
		parsed.search !== '' ||
		parsed.hash !== ''
	) {
		return ['PUBLIC_SUPABASE_URL must be the project root, without a path, query, or fragment.'];
	}

	return [];
}

/**
 * Start-up validator for `PUBLIC_SUPABASE_URL`, used by `src/env.ts`. An empty value is valid, so the
 * app can run without Supabase. A malformed or unsafe value stops the app from starting, and the thrown
 * message names the variable but never includes its value.
 */
export function validatePublicSupabaseUrl(value: string | undefined): string | undefined {
	const url = (value ?? '').trim();
	if (url === '') return undefined;
	const problems = describeUrlProblems(url);
	if (problems.length > 0) throw new Error(problems.join(' '));
	return new URL(url).origin;
}

/**
 * Start-up validator for `PUBLIC_SUPABASE_PUBLISHABLE_KEY`, used by `src/env.ts`. An empty value is valid.
 * A secret key in this slot is rejected outright, because secret keys must never reach the browser.
 */
export function validatePublicSupabaseKey(value: string | undefined): string | undefined {
	const key = (value ?? '').trim();
	if (key === '') return undefined;
	if (key.startsWith(SECRET_KEY_PREFIX)) {
		throw new Error(
			'PUBLIC_SUPABASE_PUBLISHABLE_KEY holds a secret key. Use the publishable key instead. Secret keys must never reach the browser.'
		);
	}
	if (!key.startsWith(PUBLISHABLE_KEY_PREFIX) || key.length < MIN_PUBLISHABLE_KEY_LENGTH) {
		throw new Error(
			`PUBLIC_SUPABASE_PUBLISHABLE_KEY must be a Supabase publishable key, which starts with ${PUBLISHABLE_KEY_PREFIX}.`
		);
	}
	return key;
}
