import type { PageLoad } from './$types';
import { SAMPLE_EVENTS, SAMPLE_MEMBERS, SAMPLE_TASKS, SAMPLE_TODAY } from '#lib/mock/sample-data';

export const load: PageLoad = async ({ parent }) => {
	const { currentUser } = await parent();

	return {
		today: SAMPLE_TODAY,
		currentUser,
		members: SAMPLE_MEMBERS,
		events: SAMPLE_EVENTS,
		tasks: SAMPLE_TASKS
	};
};
