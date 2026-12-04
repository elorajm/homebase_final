import { describe, expect, it } from 'vitest';
import { readSupabaseConfig, validatePublicSupabaseKey, validatePublicSupabaseUrl } from './config';

const PUBLISHABLE_KEY = 'sb_publishable_' + 'a'.repeat(24);

describe('readSupabaseConfig', () => {
	it('reports not-configured when both variables are empty', () => {
		expect(readSupabaseConfig({})).toEqual({ status: 'not-configured' });
		expect(
			readSupabaseConfig({ PUBLIC_SUPABASE_URL: '  ', PUBLIC_SUPABASE_PUBLISHABLE_KEY: '' })
		).toEqual({
			status: 'not-configured'
		});
	});

	it('returns the project origin and the publishable key when both are valid', () => {
		expect(
			readSupabaseConfig({
				PUBLIC_SUPABASE_URL: 'https://abcdwxyz.supabase.co/',
				PUBLIC_SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE_KEY
			})
		).toEqual({
			status: 'configured',
			config: { url: 'https://abcdwxyz.supabase.co', publishableKey: PUBLISHABLE_KEY }
		});
	});

	it('accepts plain http only for a local Supabase stack', () => {
		expect(
			readSupabaseConfig({
				PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321',
				PUBLIC_SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE_KEY
			}).status
		).toBe('configured');
		expect(
			readSupabaseConfig({
				PUBLIC_SUPABASE_URL: 'http://example.com',
				PUBLIC_SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE_KEY
			}).status
		).toBe('invalid');
	});

	it('rejects a project URL with a path, query, or fragment', () => {
		const state = readSupabaseConfig({
			PUBLIC_SUPABASE_URL: 'https://abcdwxyz.supabase.co/rest/v1',
			PUBLIC_SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE_KEY
		});
		expect(state.status).toBe('invalid');
	});

	it('rejects a secret key in the publishable-key slot without echoing it', () => {
		const secret = 'sb_secret_' + 'b'.repeat(24);
		const state = readSupabaseConfig({
			PUBLIC_SUPABASE_URL: 'https://abcdwxyz.supabase.co',
			PUBLIC_SUPABASE_PUBLISHABLE_KEY: secret
		});

		expect(state.status).toBe('invalid');
		if (state.status === 'invalid') {
			expect(state.problems.join(' ')).toContain('secret key');
			expect(state.problems.join(' ')).not.toContain(secret);
		}
	});

	it('rejects legacy JWT keys, because the project uses the publishable-key convention', () => {
		const state = readSupabaseConfig({
			PUBLIC_SUPABASE_URL: 'https://abcdwxyz.supabase.co',
			PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'legacy-anon-key-example-value'
		});
		expect(state.status).toBe('invalid');
	});

	it('reports a missing half of a partial configuration', () => {
		const state = readSupabaseConfig({ PUBLIC_SUPABASE_URL: 'https://abcdwxyz.supabase.co' });

		expect(state).toEqual({
			status: 'invalid',
			problems: ['PUBLIC_SUPABASE_PUBLISHABLE_KEY is not set.']
		});
	});
});

describe('start-up validators', () => {
	it('treats empty values as valid, so the app can run without Supabase', () => {
		expect(validatePublicSupabaseUrl(undefined)).toBeUndefined();
		expect(validatePublicSupabaseUrl('')).toBeUndefined();
		expect(validatePublicSupabaseKey(undefined)).toBeUndefined();
	});

	it('returns the normalized origin for a valid URL and throws for an invalid one', () => {
		expect(validatePublicSupabaseUrl('https://abcdwxyz.supabase.co/')).toBe(
			'https://abcdwxyz.supabase.co'
		);
		expect(() => validatePublicSupabaseUrl('ftp://abcdwxyz.supabase.co')).toThrow('must use https');
	});

	it('returns the trimmed publishable key, and refuses a secret key without echoing it', () => {
		expect(validatePublicSupabaseKey(`  ${PUBLISHABLE_KEY} `)).toBe(PUBLISHABLE_KEY);

		const secret = 'sb_secret_' + 'c'.repeat(24);
		expect(() => validatePublicSupabaseKey(secret)).toThrow('secret key');
		try {
			validatePublicSupabaseKey(secret);
		} catch (error) {
			expect(String(error)).not.toContain(secret);
		}
	});
});
