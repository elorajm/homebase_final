import { CalendarError } from '#lib/domain/calendar';
import { HouseholdError, type HouseholdErrorCode } from '#lib/domain/household';
import { TaskError, type TaskErrorCode } from '#lib/domain/tasks';

/**
 * Converts PostgREST and PostgreSQL errors into the app's error types.
 *
 * The database functions raise their business errors with the error code as the message
 * (for example `ALREADY_COMPLETED`), so those map one-to-one. Policy and constraint failures
 * arrive as SQLSTATE codes and map to the nearest app code. Raw database text never reaches
 * the UI; it is logged for debugging only.
 */

export interface DatabaseErrorLike {
	message?: string;
	code?: string;
	details?: string | null;
	hint?: string | null;
}

const SIGNAL_CODES = new Set([
	'FORBIDDEN',
	'NOT_FOUND',
	'VALIDATION_FAILED',
	'LAST_ADMIN_REQUIRED',
	'INVITATION_INVALID',
	'ALREADY_MEMBER',
	'CONFLICT',
	'ALREADY_COMPLETED',
	'NOT_COMPLETED',
	'OCCURRENCE_IN_FUTURE',
	'INVALID_OCCURRENCE',
	'TASK_ARCHIVED',
	'UNAUTHENTICATED'
]);

const SESSION_ENDED = 'Your session has ended. Sign in again to continue.';
const GENERIC = 'The change could not be saved. Try again.';

function signalFrom(error: DatabaseErrorLike): string {
	const message = (error.message ?? '').trim();
	if (SIGNAL_CODES.has(message)) return message;
	switch (error.code) {
		case '42501':
			return 'FORBIDDEN';
		case 'PGRST116':
			return 'NOT_FOUND';
		case '23505':
			return 'CONFLICT';
		case '23503':
		case '23514':
		case '22023':
		case '22P02':
		case '22001':
			return 'VALIDATION_FAILED';
		case '28000':
			return 'UNAUTHENTICATED';
		default:
			return 'UNKNOWN';
	}
}

export function toHouseholdError(error: DatabaseErrorLike): HouseholdError {
	const signal = signalFrom(error);
	if (signal === 'UNAUTHENTICATED') return new HouseholdError('FORBIDDEN', SESSION_ENDED);
	if (signal === 'UNKNOWN') {
		console.error('Supabase request failed', error.code, error.message, error.details);
		return new HouseholdError('CONFLICT', GENERIC);
	}
	if (
		[
			'ALREADY_COMPLETED',
			'NOT_COMPLETED',
			'OCCURRENCE_IN_FUTURE',
			'INVALID_OCCURRENCE',
			'TASK_ARCHIVED'
		].includes(signal)
	) {
		return new HouseholdError('CONFLICT', GENERIC);
	}
	return new HouseholdError(signal as HouseholdErrorCode);
}

export function toTaskError(error: DatabaseErrorLike): TaskError {
	const signal = signalFrom(error);
	switch (signal) {
		case 'UNAUTHENTICATED':
			return new TaskError('FORBIDDEN', SESSION_ENDED);
		case 'INVALID_OCCURRENCE':
			return new TaskError('VALIDATION_FAILED', 'That date is not on the task’s schedule.');
		case 'CONFLICT':
			return new TaskError('ALREADY_COMPLETED');
		case 'LAST_ADMIN_REQUIRED':
		case 'INVITATION_INVALID':
		case 'ALREADY_MEMBER':
		case 'UNKNOWN':
			console.error('Supabase request failed', error.code, error.message, error.details);
			return new TaskError('VALIDATION_FAILED', GENERIC);
		default:
			return new TaskError(signal as TaskErrorCode);
	}
}

interface Response<T> {
	data: T | null;
	error: DatabaseErrorLike | null;
}

/** Returns the data of a household-domain request, or throws the mapped `HouseholdError`. */
export function household<T>(response: Response<T>): NonNullable<T> {
	if (response.error) throw toHouseholdError(response.error);
	if (response.data === null || response.data === undefined) {
		throw new HouseholdError('NOT_FOUND');
	}
	return response.data;
}

export function toCalendarError(error: DatabaseErrorLike): CalendarError {
	const signal = signalFrom(error);
	switch (signal) {
		case 'UNAUTHENTICATED':
			return new CalendarError('FORBIDDEN', SESSION_ENDED);
		case 'FORBIDDEN':
		case 'NOT_FOUND':
		case 'VALIDATION_FAILED':
			return new CalendarError(signal);
		default:
			console.error('Supabase request failed', error.code, error.message, error.details);
			return new CalendarError('VALIDATION_FAILED', GENERIC);
	}
}

/** Returns the data of a calendar request, or throws the mapped `CalendarError`. */
export function calendar<T>(response: Response<T>): NonNullable<T> {
	if (response.error) throw toCalendarError(response.error);
	if (response.data === null || response.data === undefined) throw new CalendarError('NOT_FOUND');
	return response.data;
}

/** Returns the data of a task-domain request, or throws the mapped `TaskError`. */
export function task<T>(response: Response<T>): NonNullable<T> {
	if (response.error) throw toTaskError(response.error);
	if (response.data === null || response.data === undefined) throw new TaskError('NOT_FOUND');
	return response.data;
}
