import type { LayoutServerLoad } from './$types';
import { protectAppRoute } from '#lib/server/auth';

/** Every signed-in page passes through here, so a missing session never reaches a page's data. */
export const load: LayoutServerLoad = async ({ locals, url }) => {
	await protectAppRoute(locals, url);
	return {};
};
