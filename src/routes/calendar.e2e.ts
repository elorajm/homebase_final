import { expect, test } from '@playwright/test';

/**
 * Calendar behaviour in the sample preview, where "today" is fixed at 2026-11-20. The checks
 * cover the date-driven views, today's highlight, the agenda for the selected day, and adding
 * an event. Persistence and permissions are covered by the data-source and SQL tests.
 */
test.describe('calendar', () => {
	/** Navigation buttons need the page to be hydrated; a sample-mode build finishes within a second. */
	async function open(page: import('@playwright/test').Page, path: string) {
		await page.goto(path);
		await page.waitForLoadState('networkidle');
	}

	test("opens on the household's today, highlights it, and shows its agenda", async ({ page }) => {
		await open(page, '/calendar');
		await expect(page).toHaveURL(/date=2026-11-20/);
		await expect(page.getByRole('heading', { name: 'Household Calendar' })).toBeVisible();
		const todayCell = page.getByRole('button', { name: /Friday, November 20, 2026, today/ });
		await expect(todayCell).toHaveAttribute('aria-current', 'date');
		await expect(todayCell).toHaveAttribute('aria-pressed', 'true');
		await expect(page.getByRole('heading', { name: 'Friday, November 20, 2026' })).toBeVisible();
		await expect(page.getByText('Today', { exact: true }).first()).toBeVisible();
	});

	test('moves between days, weeks, and months through the URL', async ({ page }) => {
		await open(page, '/calendar?date=2026-11-20&view=month');
		await page.getByRole('button', { name: 'Next month' }).click();
		await expect(page).toHaveURL(/date=2026-12-20&view=month/);
		await expect(page.getByRole('heading', { name: 'December 2026' })).toBeVisible();

		await page.getByRole('button', { name: 'Week', exact: true }).click();
		await expect(page).toHaveURL(/view=week/);
		await page.getByRole('button', { name: 'Next week' }).click();
		await expect(page).toHaveURL(/date=2026-12-27&view=week/);

		await page.getByRole('button', { name: 'Day', exact: true }).click();
		await page.getByRole('button', { name: 'Previous day' }).click();
		await expect(page).toHaveURL(/date=2026-12-26&view=day/);
		await expect(page.getByRole('heading', { name: 'Saturday, December 26, 2026' })).toBeVisible();

		await page.getByRole('button', { name: 'Today', exact: true }).click();
		await expect(page).toHaveURL(/date=2026-11-20&view=day/);
	});

	test('shows events and chores for the selected day and adds a new event there', async ({
		page
	}) => {
		await open(page, '/calendar?date=2026-11-21&view=month');
		await expect(page.getByRole('heading', { name: 'Soccer practice' })).toBeVisible();

		await page.getByLabel('Event title').fill('Piano lesson');
		await page.getByLabel('Starts').fill('16:00');
		await page.getByLabel('Ends').fill('16:30');
		await page.getByRole('button', { name: 'Add event' }).click();

		await expect(page.getByText(/Added “Piano lesson”/)).toBeVisible();
		await expect(page.getByRole('heading', { name: 'Piano lesson' })).toBeVisible();
		await expect(page.getByText('4:00 PM to 4:30 PM')).toBeVisible();
	});

	test('validates the event form without saving', async ({ page }) => {
		await open(page, '/calendar?date=2026-11-20&view=day');
		await page.getByRole('button', { name: 'Add event' }).click();
		await expect(page.getByText('Enter a title for the event.')).toBeVisible();
	});
});
