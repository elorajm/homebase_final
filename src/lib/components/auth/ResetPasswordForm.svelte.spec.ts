import { page } from 'vitest/browser';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { placeholderAuthProvider } from '#lib/auth/provider';
import type { AuthProvider, AuthResult } from '#lib/auth/types';
import ResetPasswordForm from './ResetPasswordForm.svelte';

function providerWithUpdate(result: AuthResult) {
	const updatePassword = vi.fn<(newPassword: string) => Promise<AuthResult>>(() =>
		Promise.resolve(result)
	);
	const provider: AuthProvider = { ...placeholderAuthProvider, updatePassword };
	return { provider, updatePassword };
}

describe('ResetPasswordForm', () => {
	it('collects the new password and its confirmation', async () => {
		await render(ResetPasswordForm);

		await expect.element(page.getByLabelText('New password')).toBeVisible();
		await expect.element(page.getByLabelText('Confirm new password')).toBeVisible();
		await expect.element(page.getByRole('button', { name: 'Save new password' })).toBeVisible();
	});

	it('explains a short password and a mismatch, and does not call the provider', async () => {
		const { provider, updatePassword } = providerWithUpdate({ status: 'not-connected' });
		await render(ResetPasswordForm, { provider });

		await page.getByLabelText('New password').fill('short');
		await page.getByLabelText('Confirm new password').fill('different');
		await page.getByRole('button', { name: 'Save new password' }).click();

		await expect.element(page.getByText('Use at least 8 characters.')).toBeVisible();
		await expect.element(page.getByText('The passwords do not match.')).toBeVisible();
		expect(updatePassword).not.toHaveBeenCalled();
	});

	it('says the password was not changed while the placeholder is active', async () => {
		const { provider, updatePassword } = providerWithUpdate({ status: 'not-connected' });
		await render(ResetPasswordForm, { provider });

		await page.getByLabelText('New password').fill('example-password');
		await page.getByLabelText('Confirm new password').fill('example-password');
		await page.getByRole('button', { name: 'Save new password' }).click();

		expect(updatePassword).toHaveBeenCalledWith('example-password');
		await expect
			.element(page.getByText('Your password was not changed.', { exact: false }))
			.toBeVisible();
		expect(document.body.textContent).not.toContain('Your password was updated');
	});

	it('confirms the change and offers the dashboard after Supabase reports success', async () => {
		const { provider } = providerWithUpdate({ status: 'succeeded', next: 'password-updated' });
		await render(ResetPasswordForm, { provider });

		await page.getByLabelText('New password').fill('example-password');
		await page.getByLabelText('Confirm new password').fill('example-password');
		await page.getByRole('button', { name: 'Save new password' }).click();

		await expect.element(page.getByText('Your password was updated.')).toBeVisible();
		await expect
			.element(page.getByRole('link', { name: 'Continue to your dashboard' }))
			.toHaveAttribute('href', '/dashboard');
	});
});
