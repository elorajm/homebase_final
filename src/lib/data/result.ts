/**
 * Either a load succeeded, or it did not and the page renders an error state. Pages use
 * this instead of throwing, so a failed query shows a retry instead of SvelteKit's error page.
 */
export type DataResult<T> = { status: 'ok'; data: T } | { status: 'error'; message: string };

/** Runs a synchronous mock operation as a promise, so a thrown error becomes a rejection. */
export function fromSync<T>(operation: () => T): Promise<T> {
	return new Promise((resolve, reject) => {
		try {
			resolve(operation());
		} catch (error) {
			reject(error instanceof Error ? error : new Error(String(error)));
		}
	});
}

export async function toResult<T>(
	promise: Promise<T>,
	fallbackMessage = 'The data could not be loaded.'
): Promise<DataResult<T>> {
	try {
		return { status: 'ok', data: await promise };
	} catch (error) {
		const message = error instanceof Error && error.message ? error.message : fallbackMessage;
		return { status: 'error', message };
	}
}
