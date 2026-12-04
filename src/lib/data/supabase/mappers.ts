import type { HouseholdDraft } from '#lib/domain/drafts';
import type {
	AvatarTone,
	CalendarEvent,
	Household,
	Invitation,
	IsoDate,
	Member,
	PointTransaction,
	ScheduledChore,
	Task
} from '#lib/domain/types';
import type {
	CalendarEventRangeRow,
	HouseholdRow,
	InvitationRow,
	PointLedgerRow,
	ProfileRow,
	TaskCardRow,
	TaskOccurrenceRow
} from '#lib/supabase/database';

/** Row-to-domain mappers shared by the Supabase sources. */

const TONES: AvatarTone[] = ['sage', 'mist', 'apricot', 'stone'];

/** A stable tone per person, derived from their id, so avatars look the same everywhere. */
export function avatarToneFor(id: string): AvatarTone {
	let hash = 0;
	for (const character of id) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
	return TONES[hash % TONES.length] ?? 'sage';
}

/** Today's calendar date in a time zone, as `YYYY-MM-DD`. Falls back to UTC for bad zones. */
export function todayIn(timeZone: string): IsoDate {
	return toIsoDateIn(new Date().toISOString(), timeZone);
}

/** The calendar date of a timestamp in a time zone, as `YYYY-MM-DD`. */
export function toIsoDateIn(timestamp: string, timeZone: string): IsoDate {
	const date = new Date(timestamp);
	try {
		// en-CA formats as YYYY-MM-DD.
		return date.toLocaleDateString('en-CA', { timeZone });
	} catch {
		return date.toISOString().slice(0, 10);
	}
}

export function toHousehold(row: HouseholdRow): Household {
	return {
		id: row.id,
		name: row.name,
		timeZone: row.time_zone,
		currencyCode: row.currency_code
	};
}

export function toHouseholdUpdate(draft: HouseholdDraft) {
	return { name: draft.name, time_zone: draft.timeZone, currency_code: draft.currencyCode };
}

export function toMember(
	userId: string,
	role: Member['role'],
	profile: Pick<ProfileRow, 'display_name'> | undefined
): Member {
	return {
		id: userId,
		displayName: profile?.display_name ?? 'Former member',
		role,
		avatarTone: avatarToneFor(userId)
	};
}

/** A task card becomes the UI's task, with the shown occurrence as its due date. */
export function toTask(card: TaskCardRow, timeZone: string): Task {
	return {
		id: card.id,
		title: card.title,
		description: card.description ?? '',
		assigneeId: card.assignee_id,
		priority: card.priority,
		pointsValue: card.points_value,
		dueDate: card.occurrence_date ?? card.due_date,
		recurrence: card.recurrence,
		completed: card.completed,
		archivedOn: card.archived_at ? toIsoDateIn(card.archived_at, timeZone) : null
	};
}

export function toTransaction(row: PointLedgerRow, timeZone: string): PointTransaction {
	return {
		id: row.id,
		memberId: row.user_id,
		points: row.amount,
		taskTitle: row.kind === 'reversal' ? `${row.task_title} (reopened)` : row.task_title,
		occurredOn: toIsoDateIn(row.created_at, timeZone),
		completionId: row.completion_id,
		reversesTransactionId: row.reverses_transaction_id ?? undefined
	};
}

export type InvitationListRow = Pick<
	InvitationRow,
	'id' | 'household_id' | 'max_uses' | 'use_count' | 'expires_at' | 'revoked_at' | 'created_at'
>;

export function toInvitation(row: InvitationListRow, timeZone: string): Invitation {
	return {
		id: row.id,
		createdOn: toIsoDateIn(row.created_at, timeZone),
		expiresOn: toIsoDateIn(row.expires_at, timeZone),
		maxUses: row.max_uses,
		useCount: row.use_count,
		revokedOn: row.revoked_at ? toIsoDateIn(row.revoked_at, timeZone) : null
	};
}

export function toEvent(row: CalendarEventRangeRow): CalendarEvent {
	return {
		id: row.id,
		title: row.title,
		date: row.event_date,
		startTime: row.all_day ? null : row.start_time,
		endTime: row.all_day ? null : row.end_time,
		endsNextDay: row.ends_next_day,
		location: row.location ?? '',
		description: row.description ?? '',
		assigneeId: row.assignee_id,
		createdBy: row.created_by
	};
}

export function toChore(row: TaskOccurrenceRow): ScheduledChore {
	return {
		taskId: row.task_id,
		title: row.title,
		date: row.occurrence_date,
		completed: row.completed,
		assigneeId: row.assignee_id,
		pointsValue: row.points_value,
		recurrence: row.recurrence
	};
}
