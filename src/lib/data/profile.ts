import type { IsoDate } from '#lib/domain/types';

/** The signed-in person's own profile row. */
export interface ProfileData {
	id: string;
	displayName: string;
	memberSince: IsoDate;
}

export interface ProfileSource {
	load(memberId: string): Promise<ProfileData>;
	/** Trims and saves the name (1 to 50 characters), and returns the saved profile. */
	updateDisplayName(memberId: string, displayName: string): Promise<ProfileData>;
}
