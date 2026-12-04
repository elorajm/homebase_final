/* eslint-disable @typescript-eslint/no-redundant-type-constituents -- generated helper types */
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
	// Allows to automatically instantiate createClient with right options
	// instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
	__InternalSupabase: {
		PostgrestVersion: '14.18';
	};
	public: {
		Tables: {
			calendar_events: {
				Row: {
					all_day: boolean;
					assignee_id: string | null;
					created_at: string;
					created_by: string | null;
					description: string | null;
					ends_at: string;
					event_date: string;
					household_id: string;
					id: string;
					location: string | null;
					starts_at: string;
					title: string;
					updated_at: string;
				};
				ComputedFields: never;
				Insert: {
					all_day?: boolean;
					assignee_id?: string | null;
					created_at?: string;
					created_by?: string | null;
					description?: string | null;
					ends_at: string;
					event_date: string;
					household_id: string;
					id?: string;
					location?: string | null;
					starts_at: string;
					title: string;
					updated_at?: string;
				};
				Update: {
					all_day?: boolean;
					assignee_id?: string | null;
					created_at?: string;
					created_by?: string | null;
					description?: string | null;
					ends_at?: string;
					event_date?: string;
					household_id?: string;
					id?: string;
					location?: string | null;
					starts_at?: string;
					title?: string;
					updated_at?: string;
				};
				Relationships: [
					{
						foreignKeyName: 'calendar_events_created_by_fkey';
						columns: ['created_by'];
						isOneToOne: false;
						referencedRelation: 'profiles';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'calendar_events_household_id_assignee_id_fkey';
						columns: ['household_id', 'assignee_id'];
						isOneToOne: false;
						referencedRelation: 'household_members';
						referencedColumns: ['household_id', 'user_id'];
					},
					{
						foreignKeyName: 'calendar_events_household_id_fkey';
						columns: ['household_id'];
						isOneToOne: false;
						referencedRelation: 'households';
						referencedColumns: ['id'];
					}
				];
			};
			household_members: {
				Row: {
					household_id: string;
					joined_at: string;
					role: Database['public']['Enums']['household_role'];
					user_id: string;
				};
				ComputedFields: never;
				Insert: {
					household_id: string;
					joined_at?: string;
					role?: Database['public']['Enums']['household_role'];
					user_id: string;
				};
				Update: {
					household_id?: string;
					joined_at?: string;
					role?: Database['public']['Enums']['household_role'];
					user_id?: string;
				};
				Relationships: [
					{
						foreignKeyName: 'household_members_household_id_fkey';
						columns: ['household_id'];
						isOneToOne: false;
						referencedRelation: 'households';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'household_members_user_id_fkey';
						columns: ['user_id'];
						isOneToOne: false;
						referencedRelation: 'profiles';
						referencedColumns: ['id'];
					}
				];
			};
			households: {
				Row: {
					created_at: string;
					created_by: string | null;
					currency_code: string;
					id: string;
					name: string;
					time_zone: string;
					updated_at: string;
				};
				ComputedFields: never;
				Insert: {
					created_at?: string;
					created_by?: string | null;
					currency_code?: string;
					id?: string;
					name: string;
					time_zone?: string;
					updated_at?: string;
				};
				Update: {
					created_at?: string;
					created_by?: string | null;
					currency_code?: string;
					id?: string;
					name?: string;
					time_zone?: string;
					updated_at?: string;
				};
				Relationships: [
					{
						foreignKeyName: 'households_created_by_fkey';
						columns: ['created_by'];
						isOneToOne: false;
						referencedRelation: 'profiles';
						referencedColumns: ['id'];
					}
				];
			};
			invitations: {
				Row: {
					code_hash: string;
					created_at: string;
					created_by: string | null;
					expires_at: string;
					household_id: string;
					id: string;
					max_uses: number;
					revoked_at: string | null;
					revoked_by: string | null;
					use_count: number;
				};
				ComputedFields: never;
				Insert: {
					code_hash: string;
					created_at?: string;
					created_by?: string | null;
					expires_at: string;
					household_id: string;
					id?: string;
					max_uses?: number;
					revoked_at?: string | null;
					revoked_by?: string | null;
					use_count?: number;
				};
				Update: {
					code_hash?: string;
					created_at?: string;
					created_by?: string | null;
					expires_at?: string;
					household_id?: string;
					id?: string;
					max_uses?: number;
					revoked_at?: string | null;
					revoked_by?: string | null;
					use_count?: number;
				};
				Relationships: [
					{
						foreignKeyName: 'invitations_created_by_fkey';
						columns: ['created_by'];
						isOneToOne: false;
						referencedRelation: 'profiles';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'invitations_household_id_fkey';
						columns: ['household_id'];
						isOneToOne: false;
						referencedRelation: 'households';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'invitations_revoked_by_fkey';
						columns: ['revoked_by'];
						isOneToOne: false;
						referencedRelation: 'profiles';
						referencedColumns: ['id'];
					}
				];
			};
			point_transactions: {
				Row: {
					amount: number;
					completion_id: string;
					created_at: string;
					created_by: string | null;
					household_id: string;
					id: string;
					kind: Database['public']['Enums']['point_transaction_kind'];
					reverses_transaction_id: string | null;
					user_id: string;
				};
				ComputedFields: never;
				Insert: {
					amount: number;
					completion_id: string;
					created_at?: string;
					created_by?: string | null;
					household_id: string;
					id?: string;
					kind: Database['public']['Enums']['point_transaction_kind'];
					reverses_transaction_id?: string | null;
					user_id: string;
				};
				Update: {
					amount?: number;
					completion_id?: string;
					created_at?: string;
					created_by?: string | null;
					household_id?: string;
					id?: string;
					kind?: Database['public']['Enums']['point_transaction_kind'];
					reverses_transaction_id?: string | null;
					user_id?: string;
				};
				Relationships: [
					{
						foreignKeyName: 'point_transactions_completion_id_household_id_fkey';
						columns: ['completion_id', 'household_id'];
						isOneToOne: false;
						referencedRelation: 'task_completions';
						referencedColumns: ['id', 'household_id'];
					},
					{
						foreignKeyName: 'point_transactions_created_by_fkey';
						columns: ['created_by'];
						isOneToOne: false;
						referencedRelation: 'profiles';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'point_transactions_household_id_fkey';
						columns: ['household_id'];
						isOneToOne: false;
						referencedRelation: 'households';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'point_transactions_reverses_transaction_id_fkey';
						columns: ['reverses_transaction_id'];
						isOneToOne: false;
						referencedRelation: 'point_ledger';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'point_transactions_reverses_transaction_id_fkey';
						columns: ['reverses_transaction_id'];
						isOneToOne: false;
						referencedRelation: 'point_transactions';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'point_transactions_user_id_fkey';
						columns: ['user_id'];
						isOneToOne: false;
						referencedRelation: 'profiles';
						referencedColumns: ['id'];
					}
				];
			};
			profiles: {
				Row: {
					active_household_id: string | null;
					created_at: string;
					display_name: string;
					id: string;
					updated_at: string;
				};
				ComputedFields: never;
				Insert: {
					active_household_id?: string | null;
					created_at?: string;
					display_name: string;
					id: string;
					updated_at?: string;
				};
				Update: {
					active_household_id?: string | null;
					created_at?: string;
					display_name?: string;
					id?: string;
					updated_at?: string;
				};
				Relationships: [
					{
						foreignKeyName: 'profiles_active_household_id_fkey';
						columns: ['active_household_id'];
						isOneToOne: false;
						referencedRelation: 'households';
						referencedColumns: ['id'];
					}
				];
			};
			task_completions: {
				Row: {
					completed_at: string;
					completed_by: string | null;
					household_id: string;
					id: string;
					occurrence_date: string;
					reopened_at: string | null;
					reopened_by: string | null;
					task_id: string;
				};
				ComputedFields: never;
				Insert: {
					completed_at?: string;
					completed_by?: string | null;
					household_id: string;
					id?: string;
					occurrence_date: string;
					reopened_at?: string | null;
					reopened_by?: string | null;
					task_id: string;
				};
				Update: {
					completed_at?: string;
					completed_by?: string | null;
					household_id?: string;
					id?: string;
					occurrence_date?: string;
					reopened_at?: string | null;
					reopened_by?: string | null;
					task_id?: string;
				};
				Relationships: [
					{
						foreignKeyName: 'task_completions_completed_by_fkey';
						columns: ['completed_by'];
						isOneToOne: false;
						referencedRelation: 'profiles';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'task_completions_household_id_fkey';
						columns: ['household_id'];
						isOneToOne: false;
						referencedRelation: 'households';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'task_completions_reopened_by_fkey';
						columns: ['reopened_by'];
						isOneToOne: false;
						referencedRelation: 'profiles';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'task_completions_task_id_household_id_fkey';
						columns: ['task_id', 'household_id'];
						isOneToOne: false;
						referencedRelation: 'tasks';
						referencedColumns: ['id', 'household_id'];
					}
				];
			};
			tasks: {
				Row: {
					archived_at: string | null;
					assignee_id: string | null;
					created_at: string;
					created_by: string | null;
					description: string | null;
					due_date: string;
					household_id: string;
					id: string;
					points_value: number;
					priority: Database['public']['Enums']['task_priority'];
					recurrence: Database['public']['Enums']['task_recurrence'];
					title: string;
					updated_at: string;
				};
				ComputedFields: never;
				Insert: {
					archived_at?: string | null;
					assignee_id?: string | null;
					created_at?: string;
					created_by?: string | null;
					description?: string | null;
					due_date: string;
					household_id: string;
					id?: string;
					points_value?: number;
					priority?: Database['public']['Enums']['task_priority'];
					recurrence?: Database['public']['Enums']['task_recurrence'];
					title: string;
					updated_at?: string;
				};
				Update: {
					archived_at?: string | null;
					assignee_id?: string | null;
					created_at?: string;
					created_by?: string | null;
					description?: string | null;
					due_date?: string;
					household_id?: string;
					id?: string;
					points_value?: number;
					priority?: Database['public']['Enums']['task_priority'];
					recurrence?: Database['public']['Enums']['task_recurrence'];
					title?: string;
					updated_at?: string;
				};
				Relationships: [
					{
						foreignKeyName: 'tasks_created_by_fkey';
						columns: ['created_by'];
						isOneToOne: false;
						referencedRelation: 'profiles';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'tasks_household_id_assignee_id_fkey';
						columns: ['household_id', 'assignee_id'];
						isOneToOne: false;
						referencedRelation: 'household_members';
						referencedColumns: ['household_id', 'user_id'];
					},
					{
						foreignKeyName: 'tasks_household_id_fkey';
						columns: ['household_id'];
						isOneToOne: false;
						referencedRelation: 'households';
						referencedColumns: ['id'];
					}
				];
			};
		};
		Views: {
			point_ledger: {
				Row: {
					amount: number;
					completion_id: string;
					created_at: string;
					household_id: string;
					id: string;
					kind: Database['public']['Enums']['point_transaction_kind'];
					occurrence_date: string;
					reverses_transaction_id: string | null;
					task_id: string;
					task_title: string;
					user_id: string;
				};
				ComputedFields: never;
				Relationships: [
					{
						foreignKeyName: 'point_transactions_completion_id_household_id_fkey';
						columns: ['completion_id', 'household_id'];
						isOneToOne: false;
						referencedRelation: 'task_completions';
						referencedColumns: ['id', 'household_id'];
					},
					{
						foreignKeyName: 'point_transactions_household_id_fkey';
						columns: ['household_id'];
						isOneToOne: false;
						referencedRelation: 'households';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'point_transactions_reverses_transaction_id_fkey';
						columns: ['reverses_transaction_id'];
						isOneToOne: false;
						referencedRelation: 'point_ledger';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'point_transactions_reverses_transaction_id_fkey';
						columns: ['reverses_transaction_id'];
						isOneToOne: false;
						referencedRelation: 'point_transactions';
						referencedColumns: ['id'];
					},
					{
						foreignKeyName: 'point_transactions_user_id_fkey';
						columns: ['user_id'];
						isOneToOne: false;
						referencedRelation: 'profiles';
						referencedColumns: ['id'];
					}
				];
			};
		};
		Functions: {
			calendar_events_in_range: {
				Args: { p_from: string; p_household_id: string; p_to: string };
				Returns: {
					all_day: boolean;
					assignee_id: string;
					created_by: string;
					description: string;
					end_time: string;
					ends_next_day: boolean;
					event_date: string;
					household_id: string;
					id: string;
					location: string;
					start_time: string;
					title: string;
				}[];
			};
			clamp_day_in_month: {
				Args: { p_day: number; p_month_start: string };
				Returns: string;
			};
			complete_task_occurrence: {
				Args: {
					p_household_id: string;
					p_occurrence_date: string;
					p_task_id: string;
				};
				Returns: {
					assignee_id: string;
					completion_id: string;
					points_awarded: number;
				}[];
			};
			create_household: {
				Args: { p_currency_code?: string; p_name: string; p_time_zone?: string };
				Returns: string;
			};
			create_invitation: {
				Args: {
					p_expires_in_days?: number;
					p_household_id: string;
					p_max_uses?: number;
				};
				Returns: {
					code: string;
					expires_at: string;
					invitation_id: string;
				}[];
			};
			delete_household: { Args: { p_household_id: string }; Returns: undefined };
			ensure_profile: { Args: { p_user_id: string }; Returns: undefined };
			hash_invitation_code: { Args: { p_code: string }; Returns: string };
			household_today: { Args: { p_household_id: string }; Returns: string };
			is_household_admin: { Args: { p_household_id: string }; Returns: boolean };
			is_household_member: {
				Args: { p_household_id: string };
				Returns: boolean;
			};
			is_task_occurrence: {
				Args: {
					p_date: string;
					p_due_date: string;
					p_recurrence: Database['public']['Enums']['task_recurrence'];
				};
				Returns: boolean;
			};
			next_task_occurrence: {
				Args: {
					p_due_date: string;
					p_from: string;
					p_recurrence: Database['public']['Enums']['task_recurrence'];
				};
				Returns: string;
			};
			normalize_invitation_code: { Args: { p_code: string }; Returns: string };
			redeem_invitation: { Args: { p_code: string }; Returns: string };
			reopen_task_occurrence: {
				Args: {
					p_household_id: string;
					p_occurrence_date: string;
					p_task_id: string;
				};
				Returns: number;
			};
			save_calendar_event: {
				Args: {
					p_all_day: boolean;
					p_assignee_id?: string;
					p_date: string;
					p_description?: string;
					p_end_time?: string;
					p_event_id?: string;
					p_household_id: string;
					p_location?: string;
					p_start_time?: string;
					p_title: string;
				};
				Returns: string;
			};
			shares_household_with: { Args: { p_user_id: string }; Returns: boolean };
			task_cards: {
				Args: { p_household_id: string; p_task_id?: string };
				Returns: {
					archived_at: string;
					assignee_id: string;
					completed: boolean;
					created_at: string;
					description: string;
					due_date: string;
					household_id: string;
					id: string;
					occurrence_date: string;
					points_value: number;
					priority: Database['public']['Enums']['task_priority'];
					recurrence: Database['public']['Enums']['task_recurrence'];
					title: string;
				}[];
			};
			task_occurrences: {
				Args: { p_from: string; p_household_id: string; p_to: string };
				Returns: {
					assignee_id: string;
					completed: boolean;
					occurrence_date: string;
					points_value: number;
					recurrence: Database['public']['Enums']['task_recurrence'];
					task_id: string;
					title: string;
				}[];
			};
		};
		Enums: {
			household_role: 'admin' | 'member';
			point_transaction_kind: 'award' | 'reversal';
			task_priority: 'low' | 'medium' | 'high';
			task_recurrence: 'none' | 'daily' | 'weekly' | 'monthly';
		};
		CompositeTypes: {
			[_ in never]: never;
		};
	};
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>];

export type Tables<
	DefaultSchemaTableNameOrOptions extends
		| keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
		| { schema: keyof DatabaseWithoutInternals },
	TableName extends (DefaultSchemaTableNameOrOptions extends {
		schema: keyof DatabaseWithoutInternals;
	}
		? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
				DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
		: never) = never
> = DefaultSchemaTableNameOrOptions extends {
	schema: keyof DatabaseWithoutInternals;
}
	? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
			DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
			Row: infer R;
		}
		? R
		: never
	: DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
		? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
				Row: infer R;
			}
			? R
			: never
		: never;

export type TablesInsert<
	DefaultSchemaTableNameOrOptions extends
		keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
	TableName extends (DefaultSchemaTableNameOrOptions extends {
		schema: keyof DatabaseWithoutInternals;
	}
		? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
		: never) = never
> = DefaultSchemaTableNameOrOptions extends {
	schema: keyof DatabaseWithoutInternals;
}
	? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
			Insert: infer I;
		}
		? I
		: never
	: DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
		? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
				Insert: infer I;
			}
			? I
			: never
		: never;

export type TablesUpdate<
	DefaultSchemaTableNameOrOptions extends
		keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
	TableName extends (DefaultSchemaTableNameOrOptions extends {
		schema: keyof DatabaseWithoutInternals;
	}
		? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
		: never) = never
> = DefaultSchemaTableNameOrOptions extends {
	schema: keyof DatabaseWithoutInternals;
}
	? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
			Update: infer U;
		}
		? U
		: never
	: DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
		? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
				Update: infer U;
			}
			? U
			: never
		: never;

export type Enums<
	DefaultSchemaEnumNameOrOptions extends
		keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
	EnumName extends (DefaultSchemaEnumNameOrOptions extends {
		schema: keyof DatabaseWithoutInternals;
	}
		? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
		: never) = never
> = DefaultSchemaEnumNameOrOptions extends {
	schema: keyof DatabaseWithoutInternals;
}
	? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
	: DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
		? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
		: never;

export type CompositeTypes<
	PublicCompositeTypeNameOrOptions extends
		keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
	CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
		schema: keyof DatabaseWithoutInternals;
	}
		? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
		: never) = never
> = PublicCompositeTypeNameOrOptions extends {
	schema: keyof DatabaseWithoutInternals;
}
	? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
	: PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
		? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
		: never;

export const Constants = {
	public: {
		Enums: {
			household_role: ['admin', 'member'],
			point_transaction_kind: ['award', 'reversal'],
			task_priority: ['low', 'medium', 'high'],
			task_recurrence: ['none', 'daily', 'weekly', 'monthly']
		}
	}
} as const;

// ---------------------------------------------------------------------------
// Hand-written aliases used by the data sources.
// ---------------------------------------------------------------------------

import type { SupabaseClient } from '@supabase/supabase-js';

export type ProfileRow = Database['public']['Tables']['profiles']['Row'];
export type HouseholdRow = Database['public']['Tables']['households']['Row'];
export type HouseholdMemberRow = Database['public']['Tables']['household_members']['Row'];
export type InvitationRow = Database['public']['Tables']['invitations']['Row'];
export type TaskRow = Database['public']['Tables']['tasks']['Row'];
export type TaskCompletionRow = Database['public']['Tables']['task_completions']['Row'];
export type PointTransactionRow = Database['public']['Tables']['point_transactions']['Row'];
export type PointLedgerRow = Database['public']['Views']['point_ledger']['Row'];
export type CalendarEventRow = Database['public']['Tables']['calendar_events']['Row'];

/** One row from `calendar_events_in_range()`, with the nulls the function can return. */
export type CalendarEventRangeRow = Omit<
	Database['public']['Functions']['calendar_events_in_range']['Returns'][number],
	'description' | 'location' | 'start_time' | 'end_time' | 'assignee_id' | 'created_by'
> & {
	description: string | null;
	location: string | null;
	start_time: string | null;
	end_time: string | null;
	assignee_id: string | null;
	created_by: string | null;
};

/** One row from `task_occurrences()`. */
export type TaskOccurrenceRow = Omit<
	Database['public']['Functions']['task_occurrences']['Returns'][number],
	'assignee_id'
> & { assignee_id: string | null };

/**
 * One row from `task_cards()`. The generator cannot see which function columns are nullable,
 * so this alias restores the nulls the function can return.
 */
export type TaskCardRow = Omit<
	Database['public']['Functions']['task_cards']['Returns'][number],
	'archived_at' | 'assignee_id' | 'description' | 'occurrence_date'
> & {
	archived_at: string | null;
	assignee_id: string | null;
	description: string | null;
	occurrence_date: string | null;
};

export type HomeBaseSupabaseClient = SupabaseClient<Database>;
