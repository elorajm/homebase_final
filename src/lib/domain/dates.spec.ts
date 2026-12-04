import { describe, expect, it } from 'vitest';
import {
	addDays,
	buildMonthGrid,
	isIsoDate,
	monthGridRange,
	monthKey,
	parseIsoDate,
	shiftDate,
	startOfWeek,
	toIsoDate,
	visibleRange,
	weekOf
} from './dates';

describe('buildMonthGrid', () => {
	it('starts November 2026 on Sunday and fills five full weeks', () => {
		const weeks = buildMonthGrid(2026, 11);

		expect(weeks).toHaveLength(5);
		expect(weeks.every((week) => week.length === 7)).toBe(true);
		expect(weeks[0]?.[0]).toEqual({ date: '2026-11-01', inMonth: true });
		expect(weeks[4]?.[1]).toEqual({ date: '2026-11-30', inMonth: true });
		expect(weeks[4]?.[2]).toEqual({ date: '2026-12-01', inMonth: false });
	});

	it('pads June 2026, which starts on a Monday, with May days', () => {
		const weeks = buildMonthGrid(2026, 6);

		expect(weeks[0]?.[0]).toEqual({ date: '2026-05-31', inMonth: false });
		expect(weeks[0]?.[1]).toEqual({ date: '2026-06-01', inMonth: true });
		expect(weeks.flat().filter((day) => day.inMonth)).toHaveLength(30);
	});
});

describe('date arithmetic', () => {
	it('moves across month and year boundaries using calendar days', () => {
		expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
		expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
		expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
	});

	it('round-trips ISO dates without shifting the day', () => {
		expect(toIsoDate(parseIsoDate('2026-11-20'))).toBe('2026-11-20');
	});

	it('returns the YYYY-MM month key', () => {
		expect(monthKey('2026-11-20')).toBe('2026-11');
	});
});

describe('week and view navigation', () => {
	it('finds the Sunday that starts a week and lists its seven days', () => {
		expect(startOfWeek('2026-11-20')).toBe('2026-11-15');
		expect(startOfWeek('2026-11-15')).toBe('2026-11-15');
		expect(weekOf('2026-01-01')).toEqual([
			'2025-12-28',
			'2025-12-29',
			'2025-12-30',
			'2025-12-31',
			'2026-01-01',
			'2026-01-02',
			'2026-01-03'
		]);
	});

	it('moves by a day, a week, or a month, clamping to the shorter month', () => {
		expect(shiftDate('2026-11-30', 'day', 1)).toBe('2026-12-01');
		expect(shiftDate('2026-01-01', 'day', -1)).toBe('2025-12-31');
		expect(shiftDate('2026-11-20', 'week', 1)).toBe('2026-11-27');
		expect(shiftDate('2026-01-31', 'month', 1)).toBe('2026-02-28');
		expect(shiftDate('2026-12-15', 'month', 1)).toBe('2027-01-15');
	});

	it('loads the padded month grid as the visible range', () => {
		expect(visibleRange('2026-11-20')).toEqual({ from: '2026-11-01', to: '2026-12-05' });
		expect(visibleRange('2026-06-10')).toEqual({ from: '2026-05-31', to: '2026-07-04' });
		expect(monthGridRange(2026, 2)).toEqual({ from: '2026-02-01', to: '2026-02-28' });
	});

	it('accepts only real calendar dates', () => {
		expect(isIsoDate('2026-02-28')).toBe(true);
		expect(isIsoDate('2026-02-30')).toBe(false);
		expect(isIsoDate('2026-13-01')).toBe(false);
		expect(isIsoDate('20261201')).toBe(false);
	});
});
