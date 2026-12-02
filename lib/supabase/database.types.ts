// Written by hand to match supabase/migrations until a Supabase project is linked.
// Regenerate with `npm run gen:types` (supabase gen types typescript --linked);
// the generated file uses this same shape, so callers don't change.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type ProtocolLabel = '12:12' | '14:10' | '16:8' | '18:6' | '20:4' | 'OMAD' | 'custom';
type ThemePreference = 'system' | 'light' | 'dark';
type ParticipantStatus = 'invited' | 'joined' | 'declined';
type HabitStreakRow = {
  id: string;
  user_id: string;
  client_id: string | null;
  kind: string;
  started_at: string;
  ended_at: string | null;
  created_at: string;
};

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          username: string;
          avatar_url: string | null;
          fasting_hours: number;
          protocol_label: ProtocolLabel;
          theme_preference: ThemePreference;
          created_at: string;
          updated_at: string;
        };
        Insert: never;
        Update: {
          avatar_url?: string | null;
          fasting_hours?: number;
          protocol_label?: ProtocolLabel;
          theme_preference?: ThemePreference;
        };
        Relationships: [];
      };
      fasts: {
        Row: {
          id: string;
          user_id: string;
          client_id: string | null;
          started_at: string;
          ended_at: string | null;
          target_hours: number;
          start_local_date: string;
          start_timezone: string;
          created_at: string;
        };
        Insert: {
          client_id?: string | null;
          started_at: string;
          target_hours: number;
          start_local_date: string;
          start_timezone: string;
        };
        Update: { ended_at?: string | null };
        Relationships: [];
      };
      habit_streaks: {
        Row: HabitStreakRow;
        Insert: never;
        Update: never;
        Relationships: [];
      };
      challenges: {
        Row: {
          id: string;
          creator_id: string;
          name: string;
          target_hours: number;
          protocol_label: ProtocolLabel;
          start_date: string;
          end_date: string;
          invite_code: string;
          created_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      challenge_participants: {
        Row: {
          challenge_id: string;
          user_id: string;
          status: ParticipantStatus;
          invited_by: string | null;
          invited_at: string | null;
          joined_at: string | null;
        };
        Insert: never;
        Update: never;
        Relationships: [
          {
            foreignKeyName: 'challenge_participants_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: Record<never, never>;
    Functions: {
      start_habit: { Args: { p_kind: string }; Returns: HabitStreakRow[] };
      reset_habit: { Args: { p_kind: string }; Returns: HabitStreakRow[] };
      stop_habit: { Args: { p_kind: string }; Returns: undefined };
      import_guest_habits: { Args: { p_streaks: Json }; Returns: number };
      get_my_profile: {
        Args: Record<never, never>;
        Returns: {
          id: string;
          username: string;
          avatar_url: string | null;
          fasting_hours: number;
          protocol_label: ProtocolLabel;
          theme_preference: ThemePreference;
          created_at: string;
        }[];
      };
      search_usernames: {
        Args: { p_query: string; p_limit?: number };
        Returns: { id: string; username: string; avatar_url: string | null }[];
      };
      import_guest_fasts: {
        Args: { p_fasts: Json; p_keep_active?: 'device' | 'account' | null };
        Returns: { imported: number; skipped: number; already_uploaded: number }[];
      };
      get_my_daily_hours: {
        Args: { p_from: string; p_to: string };
        Returns: {
          day: string;
          hours: number;
          status: 'hit' | 'miss' | 'pending' | 'neutral' | 'empty';
          target_hours: number | null;
        }[];
      };
      get_my_stats: {
        Args: { p_from: string; p_to: string; p_timezone: string };
        Returns: { current_streak: number; longest_streak: number; longest_fast_hours: number }[];
      };
      get_global_leaderboard: {
        Args: { p_period: string; p_metric: string; p_timezone?: string; p_limit?: number; p_offset?: number };
        Returns: {
          rank: number;
          user_id: string;
          username: string;
          avatar_url: string | null;
          value: number;
          is_me: boolean;
          pinned: boolean;
        }[];
      };
      create_challenge: {
        Args: {
          p_name: string;
          p_target_hours: number;
          p_protocol_label: string;
          p_start_date: string;
          p_end_date: string;
        };
        Returns: Database['public']['Tables']['challenges']['Row'];
      };
      invite_to_challenge: { Args: { p_challenge: string; p_user: string }; Returns: undefined };
      respond_to_invite: { Args: { p_challenge: string; p_accept: boolean }; Returns: undefined };
      join_challenge_by_code: { Args: { p_code: string }; Returns: string };
      get_my_challenges: {
        Args: Record<never, never>;
        Returns: {
          id: string;
          name: string;
          target_hours: number;
          protocol_label: ProtocolLabel;
          start_date: string;
          end_date: string;
          invite_code: string | null;
          creator_id: string;
          my_status: 'invited' | 'joined';
          invited_by_username: string | null;
          participant_count: number;
        }[];
      };
      get_challenge_leaderboard: {
        Args: { p_challenge: string; p_metric: string };
        Returns: {
          rank: number;
          user_id: string;
          username: string;
          avatar_url: string | null;
          value: number;
          current_streak: number;
          longest_streak: number;
          longest_fast_hours: number;
          joined_at: string;
          is_me: boolean;
        }[];
      };
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
}
