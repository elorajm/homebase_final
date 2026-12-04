import type { LayoutServerLoad } from './$types';
import { redirectSignedInVisitor } from '#lib/server/auth';

export const load: LayoutServerLoad = async ({ locals, route }) => {
	await redirectSignedInVisitor(locals, route.id);
	return {};
};
