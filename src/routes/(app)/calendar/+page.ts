import type { PageLoad } from './$types';
import { CALENDAR_DEPENDENCY } from '#lib/data';
import type { CalendarData } from '#lib/data/calendar';
import { toResult, type DataResult } from '#lib/data/result';
import { isIsoDate, visibleRange, type CalendarView } from '#lib/domain/dates';
import type { IsoDate } from '#lib/domain/types';

const VIEWS: readonly CalendarView[] = ['month', 'week', 'day'];

/**
 * Loads the household calendar for the month around the selected date. The selected date and
 * view live in the URL (`?date=YYYY-MM-DD&view=month`), so navigation reloads only what the new
 * month needs, the back button works, and a real-time change can rerun this load through
 * `CALENDAR_DEPENDENCY` without losing the person's place.
 */
export const load: PageLoad = async ({ parent, url, depends }) => {
	depends(CALENDAR_DEPENDENCY);
	const { currentUser, activeHouseholdId, sources, supabase } = await parent();

	const requestedView = url.searchParams.get('view');
	const view: CalendarView = VIEWS.find((candidate) => candidate === requestedView) ?? 'month';
	const requestedDate = url.searchParams.get('date') ?? '';
	// Today in the household's time zone is only known after the load; the page corrects the
	// selection when no date was requested. The browser's date is close enough to pick the month.
	const fallback: IsoDate = new Date().toLocaleDateString('en-CA');
	const selectedDate: IsoDate = isIsoDate(requestedDate) ? requestedDate : fallback;
	const range = visibleRange(selectedDate);

	const calendar: DataResult<CalendarData> = activeHouseholdId
		? await toResult(
				sources.calendar.load({
					householdId: activeHouseholdId,
					memberId: currentUser.id,
					from: range.from,
					to: range.to
				}),
				'The calendar could not be loaded.'
			)
		: { status: 'error', message: 'No household yet.' };

	return {
		currentUser,
		needsHousehold: activeHouseholdId === null,
		householdId: activeHouseholdId ?? '',
		persistent: supabase !== null,
		view,
		selectedDate,
		dateRequested: isIsoDate(requestedDate),
		range,
		calendar
	};
};
