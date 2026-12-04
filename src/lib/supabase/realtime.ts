import { REALTIME_SUBSCRIBE_STATES, type RealtimeChannel } from '@supabase/supabase-js';
import type { HomeBaseSupabaseClient } from './database';

/** The tables a page can watch. Each one has a `household_id` column and is published. */
export type RealtimeTable = 'calendar_events' | 'tasks' | 'task_completions' | 'point_transactions';

export interface HouseholdSubscription {
	/** Stops listening. Safe to call more than once. */
	unsubscribe: () => void;
}

/** The subset of the Supabase client the subscription uses, so tests can pass a fake. */
export type RealtimeClient = Pick<HomeBaseSupabaseClient, 'channel' | 'removeChannel'>;

export interface SubscribeOptions {
	/** Milliseconds to wait after the last change before calling `onChange`. Changes arrive in bursts. */
	debounceMs?: number;
	/** Called when the channel reports a problem, so the page can fall back to manual refresh. */
	onStatus?: (status: 'connected' | 'disconnected') => void;
	setTimer?: (callback: () => void, ms: number) => ReturnType<typeof setTimeout>;
	clearTimer?: (handle: ReturnType<typeof setTimeout>) => void;
}

/**
 * Watches the given tables for one household and calls `onChange` after any insert, update, or
 * delete. The household filter keeps traffic down; row-level security decides what the
 * subscriber may see. Pages reload their data on change rather than patching rows in place,
 * which keeps the derived views (occurrences, points, statistics) consistent.
 */
export function subscribeToHousehold(
	client: RealtimeClient,
	householdId: string,
	tables: readonly RealtimeTable[],
	onChange: (table: RealtimeTable) => void,
	options: SubscribeOptions = {}
): HouseholdSubscription {
	const debounceMs = options.debounceMs ?? 150;
	const setTimer = options.setTimer ?? setTimeout;
	const clearTimer = options.clearTimer ?? clearTimeout;
	let pending: ReturnType<typeof setTimeout> | null = null;
	let lastTable: RealtimeTable | null = null;
	let closed = false;

	const channel: RealtimeChannel = tables.reduce(
		(current, table) =>
			current.on(
				'postgres_changes',
				{ event: '*', schema: 'public', table, filter: `household_id=eq.${householdId}` },
				() => {
					if (closed) return;
					lastTable = table;
					if (pending !== null) clearTimer(pending);
					pending = setTimer(() => {
						pending = null;
						if (!closed && lastTable) onChange(lastTable);
					}, debounceMs);
				}
			),
		client.channel(`household:${householdId}:${tables.join('+')}`)
	);

	channel.subscribe((status) => {
		if (!options.onStatus) return;
		if (status === REALTIME_SUBSCRIBE_STATES.SUBSCRIBED) options.onStatus('connected');
		else if (
			status === REALTIME_SUBSCRIBE_STATES.CHANNEL_ERROR ||
			status === REALTIME_SUBSCRIBE_STATES.TIMED_OUT ||
			status === REALTIME_SUBSCRIBE_STATES.CLOSED
		) {
			options.onStatus('disconnected');
		}
	});

	return {
		unsubscribe() {
			if (closed) return;
			closed = true;
			if (pending !== null) clearTimer(pending);
			void client.removeChannel(channel);
		}
	};
}
