import type { AuthUser } from './types';

/** The fields of a Supabase user that the app needs. Supabase's `User` satisfies this shape. */
export interface AuthUserSource {
	id: string;
	email?: string | null;
	user_metadata?: Record<string, unknown> | null;
}

const FALLBACK_DISPLAY_NAME = 'Household member';

/**
 * Maps a Supabase user to the app's `AuthUser`.
 * The display name comes from sign-up metadata, then from the email's local part, then a
 * neutral default. The user's email is never used as the display name in full.
 */
export function toAuthUser(source: AuthUserSource): AuthUser {
	const email = source.email ?? '';
	const metadataName = source.user_metadata?.['display_name'];
	const fromMetadata = typeof metadataName === 'string' ? metadataName.trim() : '';
	const fromEmail = email.includes('@') ? (email.split('@')[0] ?? '').trim() : '';

	return {
		id: source.id,
		email,
		displayName: (fromMetadata || fromEmail || FALLBACK_DISPLAY_NAME).slice(0, 50)
	};
}
