import { getContext, setContext } from 'svelte';
import { placeholderAuthProvider } from './provider';
import type { AuthProvider } from './types';

const AUTH_PROVIDER_KEY = Symbol('homebase-auth-provider');
const AUTH_CONNECTED_KEY = Symbol('homebase-auth-connected');

/**
 * Makes the current provider available to every form below this component.
 * The getter runs on each call, so a provider change takes effect without remounting the forms.
 */
export function setAuthProvider(current: () => AuthProvider, connected: () => boolean): void {
	setContext(AUTH_PROVIDER_KEY, current);
	setContext(AUTH_CONNECTED_KEY, connected);
}

/**
 * Returns a function that reports whether the sign-in service is connected. Call it during component
 * initialization, and call the returned function later, so the copy always matches the active provider.
 */
export function getAuthConnection(): () => boolean {
	return getContext<(() => boolean) | undefined>(AUTH_CONNECTED_KEY) ?? (() => false);
}

/**
 * Returns a provider that delegates to the current one at call time. Outside the app, or before
 * a provider is set, it delegates to the placeholder, so the forms always work.
 */
export function getAuthProvider(): AuthProvider {
	const current =
		getContext<(() => AuthProvider) | undefined>(AUTH_PROVIDER_KEY) ??
		(() => placeholderAuthProvider);
	return {
		signIn: (input) => current().signIn(input),
		register: (input) => current().register(input),
		requestPasswordReset: (email) => current().requestPasswordReset(email),
		updatePassword: (newPassword) => current().updatePassword(newPassword),
		signOut: () => current().signOut(),
		getCurrentUser: () => current().getCurrentUser()
	};
}
