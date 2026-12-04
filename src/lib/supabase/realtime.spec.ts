import { describe, expect, it, vi } from 'vitest';
import { subscribeToHousehold, type RealtimeClient, type RealtimeTable } from './realtime';

type Handler = () => void;

/** A fake channel that records subscriptions and lets the test fire changes. */
function fakeClient() {
	const handlers: { table: string; filter: string; handler: Handler }[] = [];
	let statusCallback: ((status: string) => void) | null = null;
	const channel = {
		on(_event: string, options: { table: string; filter: string }, handler: Handler) {
			handlers.push({ table: options.table, filter: options.filter, handler });
			return channel;
		},
		subscribe(callback: (status: string) => void) {
			statusCallback = callback;
			return channel;
		}
	};
	const removeChannel = vi.fn(() => Promise.resolve('ok' as const));
	const client = {
		channel: vi.fn(() => channel),
		removeChannel
	} as unknown as RealtimeClient;
	return {
		client,
		handlers,
		removeChannel,
		fire(table: string) {
			for (const entry of handlers) if (entry.table === table) entry.handler();
		},
		status(value: string) {
			statusCallback?.(value);
		}
	};
}

/** Timers the test controls, so debouncing is deterministic. */
function manualTimers() {
	const queue: { callback: () => void; handle: number }[] = [];
	let next = 1;
	return {
		setTimer: (callback: () => void) => {
			const handle = next++;
			queue.push({ callback, handle });
			return handle as unknown as ReturnType<typeof setTimeout>;
		},
		clearTimer: (handle: ReturnType<typeof setTimeout>) => {
			const index = queue.findIndex((entry) => entry.handle === (handle as unknown as number));
			if (index >= 0) queue.splice(index, 1);
		},
		flush() {
			const pending = queue.splice(0);
			for (const entry of pending) entry.callback();
		},
		get size() {
			return queue.length;
		}
	};
}

describe('subscribeToHousehold', () => {
	it('subscribes to each table filtered by the household', () => {
		const fake = fakeClient();
		subscribeToHousehold(fake.client, 'h-1', ['calendar_events', 'tasks'], () => {});
		expect(fake.handlers.map((entry) => entry.table)).toEqual(['calendar_events', 'tasks']);
		expect(fake.handlers.every((entry) => entry.filter === 'household_id=eq.h-1')).toBe(true);
	});

	it('collapses a burst of changes into one callback naming the last table', () => {
		const fake = fakeClient();
		const timers = manualTimers();
		const onChange = vi.fn<(table: RealtimeTable) => void>();
		subscribeToHousehold(fake.client, 'h-1', ['calendar_events', 'tasks'], onChange, timers);
		fake.fire('calendar_events');
		fake.fire('tasks');
		fake.fire('calendar_events');
		expect(onChange).not.toHaveBeenCalled();
		expect(timers.size).toBe(1);
		timers.flush();
		expect(onChange).toHaveBeenCalledTimes(1);
		expect(onChange).toHaveBeenCalledWith('calendar_events');
	});

	it('reports connection status and stops delivering after unsubscribe', () => {
		const fake = fakeClient();
		const timers = manualTimers();
		const onChange = vi.fn();
		const onStatus = vi.fn<(status: 'connected' | 'disconnected') => void>();
		const subscription = subscribeToHousehold(fake.client, 'h-1', ['tasks'], onChange, {
			...timers,
			onStatus
		});
		fake.status('SUBSCRIBED');
		fake.status('CHANNEL_ERROR');
		expect(onStatus.mock.calls.map((call) => call[0])).toEqual(['connected', 'disconnected']);

		fake.fire('tasks');
		subscription.unsubscribe();
		subscription.unsubscribe();
		timers.flush();
		fake.fire('tasks');
		timers.flush();
		expect(onChange).not.toHaveBeenCalled();
		expect(fake.removeChannel).toHaveBeenCalledTimes(1);
	});
});
