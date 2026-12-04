import type { CalendarEvent, Expense, GroceryCategory, Household, Task } from './types';

/** Values a form collects before the app assigns an id. */
export type TaskDraft = Omit<Task, 'id' | 'completed'>;
export type EventDraft = Omit<CalendarEvent, 'id' | 'createdBy' | 'endsNextDay'>;
export type ExpenseDraft = Omit<Expense, 'id'>;
export type HouseholdDraft = Omit<Household, 'id'>;

export interface InvitationDraft {
	expiresInDays: number;
	maxUses: number;
}

export interface GroceryDraft {
	name: string;
	quantity: string;
	category: GroceryCategory;
}
