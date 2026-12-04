/**
 * Turns an authentication error into a message that is safe to show.
 *
 * Supabase error text can reveal account details (for example, whether an email is
 * registered), so the raw message is never shown. Known codes get specific guidance, and
 * anything else gets a generic message.
 */

export interface AuthErrorLike {
	code?: string | null;
	message: string;
	status?: number | null;
}

const MESSAGES_BY_CODE: Record<string, string> = {
	invalid_credentials: 'Check your email and password, then try again.',
	email_not_confirmed:
		'Confirm your email address first. Check your inbox for the confirmation link.',
	over_request_rate_limit: 'Too many attempts. Wait a few minutes, then try again.',
	over_email_send_rate_limit: 'Too many emails were requested. Wait a few minutes, then try again.',
	weak_password: 'Choose a stronger password. Use a longer phrase that is hard to guess.',
	user_already_exists:
		'We could not create an account with those details. Try signing in, or reset your password.',
	email_exists:
		'We could not create an account with those details. Try signing in, or reset your password.',
	otp_expired: 'This link has expired or was already used. Request a new one.',
	session_expired: 'Your session has ended. Sign in again to continue.'
};

const GENERIC_MESSAGE = 'Something went wrong. Try again in a moment.';

export function describeAuthError(error: AuthErrorLike): string {
	if (error.code && MESSAGES_BY_CODE[error.code]) {
		return MESSAGES_BY_CODE[error.code];
	}
	if (error.status === 429) {
		return MESSAGES_BY_CODE['over_request_rate_limit'] ?? GENERIC_MESSAGE;
	}
	return GENERIC_MESSAGE;
}
