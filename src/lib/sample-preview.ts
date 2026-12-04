import type { SupabaseConfigState } from '#lib/supabase/config';

/**
 * Whether the sample preview (in-memory data, no accounts) may be served.
 *
 * In development it is always allowed, so a fresh clone runs without a Supabase project. A
 * production build serves it only when `HOMEBASE_SAMPLE_PREVIEW=1` is set on purpose, which the
 * end-to-end tests do. Any other production deployment without a valid configuration is refused,
 * so a missing or mistyped variable can never put sample data in front of real users.
 */

/** Parses `HOMEBASE_SAMPLE_PREVIEW`. Only `1` or `true` (any case) opt in. */
export function parseSamplePreviewFlag(value: string | undefined): boolean {
	const normalized = (value ?? '').trim().toLowerCase();
	return normalized === '1' || normalized === 'true';
}

export interface SampleDataGuardInput {
	state: SupabaseConfigState;
	/** `dev` from `$app/environment`. */
	dev: boolean;
	/** The parsed `HOMEBASE_SAMPLE_PREVIEW` flag. */
	samplePreviewAllowed: boolean;
}

/**
 * Returns the message to answer every request with (HTTP 503) when the app must not run, or
 * null when the request may proceed. Messages never include configuration values.
 */
export function sampleDataBlockReason(input: SampleDataGuardInput): string | null {
	const { state, dev, samplePreviewAllowed } = input;
	if (state.status === 'configured') return null;
	if (state.status === 'invalid') {
		return `HomeBase cannot start because its Supabase configuration is invalid. ${state.problems.join(' ')}`;
	}
	if (dev || samplePreviewAllowed) return null;
	return 'HomeBase is not configured. Set PUBLIC_SUPABASE_URL and PUBLIC_SUPABASE_PUBLISHABLE_KEY for this deployment. The sample preview is not served in production unless HOMEBASE_SAMPLE_PREVIEW=1 is set on purpose.';
}
