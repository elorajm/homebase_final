import { describe, expect, it } from 'vitest';
import type { SupabaseConfigState } from '#lib/supabase/config';
import { parseSamplePreviewFlag, sampleDataBlockReason } from './sample-preview';

const configured: SupabaseConfigState = {
	status: 'configured',
	config: { url: 'https://abcdwxyz.supabase.co', publishableKey: 'sb_publishable_x' }
};
const notConfigured: SupabaseConfigState = { status: 'not-configured' };
const invalid: SupabaseConfigState = {
	status: 'invalid',
	problems: ['PUBLIC_SUPABASE_URL is not set.']
};

describe('parseSamplePreviewFlag', () => {
	it('accepts only an explicit opt-in', () => {
		expect(parseSamplePreviewFlag('1')).toBe(true);
		expect(parseSamplePreviewFlag(' TRUE ')).toBe(true);
		expect(parseSamplePreviewFlag('0')).toBe(false);
		expect(parseSamplePreviewFlag('yes')).toBe(false);
		expect(parseSamplePreviewFlag(undefined)).toBe(false);
	});
});

describe('sampleDataBlockReason', () => {
	it('lets a configured app run anywhere', () => {
		expect(
			sampleDataBlockReason({ state: configured, dev: false, samplePreviewAllowed: false })
		).toBeNull();
	});

	it('allows the sample preview in development without an opt-in', () => {
		expect(
			sampleDataBlockReason({ state: notConfigured, dev: true, samplePreviewAllowed: false })
		).toBeNull();
	});

	it('refuses an unconfigured production build unless the preview is requested', () => {
		expect(
			sampleDataBlockReason({ state: notConfigured, dev: false, samplePreviewAllowed: false })
		).toMatch(/not configured/);
		expect(
			sampleDataBlockReason({ state: notConfigured, dev: false, samplePreviewAllowed: true })
		).toBeNull();
	});

	it('refuses an invalid configuration everywhere and names the problem, not the value', () => {
		for (const dev of [true, false]) {
			const reason = sampleDataBlockReason({ state: invalid, dev, samplePreviewAllowed: true });
			expect(reason).toContain('PUBLIC_SUPABASE_URL is not set.');
			expect(reason).not.toContain('sb_');
		}
	});
});
