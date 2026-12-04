import { HouseholdError } from '#lib/domain/household';
import { SAMPLE_CURRENT_USER } from '#lib/mock/sample-data';
import { mockState } from '#lib/mock/state';
import type { ProfileData, ProfileSource } from './profile';
import { fromSync } from './result';

/** The preview person's profile, kept in the shared mock state. */
export function createMockProfileSource(): ProfileSource {
	function current(): ProfileData {
		return {
			id: mockState.currentUser.id,
			displayName: mockState.currentUser.displayName,
			memberSince: SAMPLE_CURRENT_USER.memberSince
		};
	}

	return {
		load() {
			return fromSync(current);
		},
		updateDisplayName(_memberId, displayName) {
			return fromSync(() => {
				const trimmed = displayName.trim();
				if (trimmed.length === 0 || trimmed.length > 50) {
					throw new HouseholdError(
						'VALIDATION_FAILED',
						'Enter a display name of 1 to 50 characters.'
					);
				}
				mockState.currentUser.displayName = trimmed;
				for (const members of Object.values(mockState.membersByHousehold)) {
					for (const member of members) {
						if (member.id === mockState.currentUser.id) member.displayName = trimmed;
					}
				}
				return current();
			});
		}
	};
}
