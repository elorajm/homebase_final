/**
 * Authentication types for the Supabase Auth integration.
 *
 * These match the planned `profiles` table in docs/database.md and the profile endpoint in docs/api.md.
 * Nothing here creates a session by itself. The placeholder provider never reports a signed-in user.
 */

/** The signed-in user, as the application sees it. */
export interface AuthUser {
	id: string;
	email: string;
	displayName: string;
}

/** A row from the planned `profiles` table, using the camelCase names of docs/api.md. */
export interface Profile {
	id: string;
	displayName: string;
	createdAt: string;
	updatedAt: string;
}

/**
 * What happens next after an authentication action succeeds.
 * - `signed-in`: the session is active, so the app should open the dashboard.
 * - `check-email`: the account exists and needs email confirmation before sign-in.
 * - `email-sent`: a reset link was requested. The same result is shown whether or not
 *   the address has an account, so the form cannot reveal which addresses are registered.
 * - `password-updated`, `signed-out`: confirmations for the actions with the same names.
 */
export type AuthNextStep =
	'signed-in' | 'check-email' | 'email-sent' | 'password-updated' | 'signed-out';

/**
 * Outcome of an authentication action.
 * - `not-connected`: the placeholder provider is active, so nothing was checked or created.
 * - `rejected`: the request failed. The message is already safe to show.
 * - `succeeded`: the request worked. `next` says what the UI should do.
 */
export type AuthResult =
	| { status: 'not-connected' }
	| { status: 'rejected'; message: string }
	| { status: 'succeeded'; next: AuthNextStep };

export interface SignInInput {
	email: string;
	password: string;
}

export interface RegisterInput {
	fullName: string;
	email: string;
	password: string;
}

/**
 * The boundary between the UI and the authentication backend.
 * Pages call only this interface, so the Supabase implementation can replace the placeholder
 * without changing any page.
 */
export interface AuthProvider {
	signIn(input: SignInInput): Promise<AuthResult>;
	register(input: RegisterInput): Promise<AuthResult>;
	requestPasswordReset(email: string): Promise<AuthResult>;
	updatePassword(newPassword: string): Promise<AuthResult>;
	signOut(): Promise<AuthResult>;
	getCurrentUser(): Promise<AuthUser | null>;
}
