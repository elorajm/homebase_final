import type { IsoDate } from './types';

const DAY_MS = 24 * 60 * 60 * 1000;

export interface CalendarDay {
	date: IsoDate;
	inMonth: boolean;
}

/** Converts a `Date` to its UTC calendar date. */
export function toIsoDate(date: Date): IsoDate {
	return date.toISOString().slice(0, 10);
}

/** Parses an ISO calendar date as UTC midnight, so no local time zone shifts the day. */
export function parseIsoDate(value: IsoDate): Date {
	return new Date(`${value}T00:00:00Z`);
}

export function addDays(value: IsoDate, days: number): IsoDate {
	return toIsoDate(new Date(parseIsoDate(value).getTime() + days * DAY_MS));
}

/** Returns `YYYY-MM` for an ISO calendar date. */
export function monthKey(value: IsoDate): string {
	return value.slice(0, 7);
}

/**
 * Builds the weeks of a month for a calendar that starts on Sunday.
 * `month` is 1-based (January is 1). Leading and trailing cells belong to adjacent months.
 */
export function buildMonthGrid(year: number, month: number): CalendarDay[][] {
	const firstOfMonth = Date.UTC(year, month - 1, 1);
	const leadingDays = new Date(firstOfMonth).getUTCDay();
	const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
	const totalCells = Math.ceil((leadingDays + daysInMonth) / 7) * 7;

	const weeks: CalendarDay[][] = [];
	let week: CalendarDay[] = [];
	for (let cell = 0; cell < totalCells; cell += 1) {
		const dayOffset = cell - leadingDays;
		const date = toIsoDate(new Date(firstOfMonth + dayOffset * DAY_MS));
		week.push({ date, inMonth: dayOffset >= 0 && dayOffset < daysInMonth });
		if (week.length === 7) {
			weeks.push(week);
			week = [];
		}
	}
	return weeks;
}

/** Moves a 1-based year and month by a number of months, across year boundaries. */
export function shiftMonth(
	year: number,
	month: number,
	delta: number
): { year: number; month: number } {
	const index = year * 12 + (month - 1) + delta;
	return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

/** True for a well-formed `YYYY-MM-DD` string that names a real calendar date. */
export function isIsoDate(value: string): value is IsoDate {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
	const parsed = parseIsoDate(value);
	return !Number.isNaN(parsed.getTime()) && toIsoDate(parsed) === value;
}

/** The Sunday that starts the week containing `value`. */
export function startOfWeek(value: IsoDate): IsoDate {
	return addDays(value, -parseIsoDate(value).getUTCDay());
}

/** The seven dates of the week containing `value`, Sunday first. */
export function weekOf(value: IsoDate): IsoDate[] {
	const start = startOfWeek(value);
	return Array.from({ length: 7 }, (_, offset) => addDays(start, offset));
}

/** The first and last dates shown by `buildMonthGrid`, including the padding days. */
export function monthGridRange(year: number, month: number): { from: IsoDate; to: IsoDate } {
	const weeks = buildMonthGrid(year, month);
	const first = weeks[0]?.[0]?.date ?? toIsoDate(new Date(Date.UTC(year, month - 1, 1)));
	const lastWeek = weeks[weeks.length - 1];
	const last = lastWeek?.[lastWeek.length - 1]?.date ?? first;
	return { from: first, to: last };
}

export type CalendarView = 'month' | 'week' | 'day';

/** Moves a date by one step of the view: a month, a week, or a day. */
export function shiftDate(value: IsoDate, view: CalendarView, delta: number): IsoDate {
	if (view === 'day') return addDays(value, delta);
	if (view === 'week') return addDays(value, 7 * delta);
	const next = shiftMonth(Number(value.slice(0, 4)), Number(value.slice(5, 7)), delta);
	const day = Number(value.slice(8, 10));
	const lastDay = new Date(Date.UTC(next.year, next.month, 0)).getUTCDate();
	return `${next.year}-${String(next.month).padStart(2, '0')}-${String(Math.min(day, lastDay)).padStart(2, '0')}`;
}

/**
 * The date range a view needs loaded: the month grid around the date (with its padding days),
 * which always contains the week and the day views too.
 */
export function visibleRange(value: IsoDate): { from: IsoDate; to: IsoDate } {
	return monthGridRange(Number(value.slice(0, 4)), Number(value.slice(5, 7)));
}
