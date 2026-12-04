import { expect, test } from '@playwright/test';

/**
 * Connected mode: the server uses the Supabase configuration from `.env`.
 *
 * These tests check routing, redirects, and validation only. They never submit valid credentials,
 * so they create no account, sign no one in, and send no email.
 */
test.skip(
	process.env.HOMEBASE_E2E_CONNECTED !== '1',
	'Connected-mode tests run only with HOMEBASE_E2E_CONNECTED=1 and a Supabase configuration.'
);

test('a signed-out visitor to a protected page goes to sign-in and keeps the destination', async ({
	page
}) => {
	await page.goto('/tasks?filter=mine');

	await expect(page).toHaveURL(/\/login\?redirectTo=%2Ftasks%3Ffilter%3Dmine$/);
	await expect(page.getByRole('heading', { level: 1, name: 'Sign in to HomeBase' })).toBeVisible();
});

test('the sample dashboard link is hidden once sign-in is connected', async ({ page }) => {
	await page.goto('/login');

	await expect(page.getByRole('heading', { level: 1, name: 'Sign in to HomeBase' })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Browse the sample dashboard' })).toHaveCount(0);
});

test('an email link without its parameters returns to sign-in with a clear message', async ({
	page
}) => {
	await page.goto('/auth/confirm');

	await expect(page).toHaveURL(/\/login\?error=invalid-link$/);
	await expect(page.getByText('This link is not valid. Request a new one.')).toBeVisible();
});

test('the password page explains an expired link when no recovery session exists', async ({
	page
}) => {
	await page.goto('/reset-password');

	await expect(page.getByText('This reset link is no longer valid.')).toBeVisible();
	await expect(page.getByRole('link', { name: 'Request a new reset link' })).toBeVisible();
});

test('registration validates the form without contacting the sign-in service', async ({ page }) => {
	const supabaseRequests: string[] = [];
	page.on('request', (request) => {
		if (request.url().includes('.supabase.co')) supabaseRequests.push(request.method());
	});

	await page.goto('/register');
	await page.getByRole('button', { name: 'Create account' }).click();

	await expect(page.getByText('Enter your full name.')).toBeVisible();
	await expect(page.getByText('Enter your email address.')).toBeVisible();
	expect(supabaseRequests).toEqual([]);
});
