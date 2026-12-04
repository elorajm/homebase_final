import { HouseholdError } from '#lib/domain/household';
import type { HomeBaseSupabaseClient } from '#lib/supabase/database';
import type { ProfileData, ProfileSource } from '../profile';
import { household as unwrap } from './errors';
import { toIsoDateIn } from './mappers';

const NAME_MAX = 50;

/** The signed-in person's profile against Supabase. Only their own row is readable or writable. */
export function createSupabaseProfileSource(client: HomeBaseSupabaseClient): ProfileSource {
	function toProfile(row: { id: string; display_name: string; created_at: string }): ProfileData {
		return {
			id: row.id,
			displayName: row.display_name,
			memberSince: toIsoDateIn(row.created_at, 'UTC')
		};
	}

	return {
		async load(memberId): Promise<ProfileData> {
			return toProfile(
				unwrap(
					await client
						.from('profiles')
						.select('id, display_name, created_at')
						.eq('id', memberId)
						.single()
				)
			);
		},

		async updateDisplayName(memberId, displayName): Promise<ProfileData> {
			const trimmed = displayName.trim();
			if (trimmed.length === 0 || trimmed.length > NAME_MAX) {
				throw new HouseholdError(
					'VALIDATION_FAILED',
					`Enter a display name of 1 to ${NAME_MAX} characters.`
				);
			}
			const row = unwrap(
				await client
					.from('profiles')
					.update({ display_name: trimmed })
					.eq('id', memberId)
					.select('id, display_name, created_at')
					.single()
			);
			// Keep the sign-up metadata in step, since the shell greets people from it.
			await client.auth.updateUser({ data: { display_name: trimmed } });
			return toProfile(row);
		}
	};
}
