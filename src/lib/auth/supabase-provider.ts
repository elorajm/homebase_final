import { CONFIRM_PATH } from './confirm';
import { describeAuthError, type AuthErrorLike } from './errors';
import type { AuthProvider, AuthResult, RegisterInput, SignInInput } from './types';
import { toAuthUser, type AuthUserSource } from './user';

/**
 * The part of the Supabase auth client this provider uses.
 *
 * Declaring it here keeps the provider testable with plain objects, and the real client
 * still satisfies it structurally. Responses carry only what the provider reads.
 */
export interface ProviderAuthApi {
	signInWithPassword(credentials: { email: string; password: string }): Promise<{
		data: { user: AuthUserSource | null; session: unknown };
		error: AuthErrorLike | null;
	}>;
	signUp(credentials: {
		email: string;
		password: string;
		options: { data: { display_name: string }; emailRedirectTo: string };
	}): Promise<{
		data: { user: AuthUserSource | null; session: unknown };
		error: AuthErrorLike | null;
	}>;
	resetPasswordForEmail(
		email: string,
		options: { redirectTo: string }
	): Promise<{ error: AuthErrorLike | null }>;
	updateUser(attributes: { password: string }): Promise<{ error: AuthErrorLike | null }>;
	signOut(options: { scope: 'local' }): Promise<{ error: AuthErrorLike | null }>;
	getUser(): Promise<{ data: { user: AuthUserSource | null }; error: AuthErrorLike | null }>;
}

export interface SupabaseProviderOptions {
	auth: ProviderAuthApi;
	/** Origin of this app, such as https://homebase.example. Used to build the email links. */
	origin: string;
}

const NO_DETAILS: AuthErrorLike = { message: '' };

/**
 * Runs one authentication action and converts any unexpected failure (for example, a network
 * error that the client throws) into a safe rejection, so the UI never shows a raw error.
 */
async function attempt(action: () => Promise<AuthResult>): Promise<AuthResult> {
	try {
		return await action();
	} catch {
		return { status: 'rejected', message: describeAuthError(NO_DETAILS) };
	}
}

/**
 * Connects the `AuthProvider` contract to Supabase Auth.
 *
 * Every method reports the result the UI needs, and no method reports success unless Supabase
 * confirmed it. Password reset and registration return the same result whether or not the email
 * is registered, so the forms cannot be used to find out which addresses have accounts.
 */
export function createSupabaseAuthProvider({
	auth,
	origin
}: SupabaseProviderOptions): AuthProvider {
	const confirmUrl = `${origin}${CONFIRM_PATH}`;

	return {
		signIn(input: SignInInput): Promise<AuthResult> {
			return attempt(async () => {
				const { data, error } = await auth.signInWithPassword({
					email: input.email,
					password: input.password
				});
				if (error) return { status: 'rejected', message: describeAuthError(error) };
				if (!data.session) return { status: 'rejected', message: describeAuthError(NO_DETAILS) };
				return { status: 'succeeded', next: 'signed-in' };
			});
		},

		register(input: RegisterInput): Promise<AuthResult> {
			return attempt(async () => {
				const { data, error } = await auth.signUp({
					email: input.email,
					password: input.password,
					options: { data: { display_name: input.fullName }, emailRedirectTo: confirmUrl }
				});
				if (error) return { status: 'rejected', message: describeAuthError(error) };
				// Without a session, Supabase is waiting for the confirmation email to be used.
				return { status: 'succeeded', next: data.session ? 'signed-in' : 'check-email' };
			});
		},

		requestPasswordReset(email: string): Promise<AuthResult> {
			return attempt(async () => {
				// The reset email names the recovery type itself, so the link stays exactly the saved redirect URL.
				const { error } = await auth.resetPasswordForEmail(email, { redirectTo: confirmUrl });
				if (error) return { status: 'rejected', message: describeAuthError(error) };
				return { status: 'succeeded', next: 'email-sent' };
			});
		},

		updatePassword(newPassword: string): Promise<AuthResult> {
			return attempt(async () => {
				const { error } = await auth.updateUser({ password: newPassword });
				if (error) return { status: 'rejected', message: describeAuthError(error) };
				return { status: 'succeeded', next: 'password-updated' };
			});
		},

		signOut(): Promise<AuthResult> {
			return attempt(async () => {
				// Local scope clears this browser's session without a network call, so sign-out cannot fail on a slow connection.
				const { error } = await auth.signOut({ scope: 'local' });
				if (error) return { status: 'rejected', message: describeAuthError(error) };
				return { status: 'succeeded', next: 'signed-out' };
			});
		},

		async getCurrentUser() {
			try {
				const { data, error } = await auth.getUser();
				if (error || !data.user) return null;
				return toAuthUser(data.user);
			} catch {
				return null;
			}
		}
	};
}
