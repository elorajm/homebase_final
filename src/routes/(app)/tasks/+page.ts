import type { PageLoad } from './$types';
import { SAMPLE_MEMBERS, SAMPLE_TASKS, SAMPLE_TODAY } from '#lib/mock/sample-data';

export const load: PageLoad = async ({ parent }) => {
	const { currentUser } = await parent();

	return {
		today: SAMPLE_TODAY,
		currentUser,
		members: SAMPLE_MEMBERS,
		tasks: SAMPLE_TASKS
	};
};
