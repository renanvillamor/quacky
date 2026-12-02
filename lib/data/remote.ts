/**
 * Signed-in data, stored in Supabase. Stats come from Postgres (get_my_stats,
 * get_my_daily_hours), which implement the same rules as lib/metrics.
 */
import { newId } from '@/lib/device';
import { deviceTimeZone } from '@/lib/device';
import { localDateOf, type Fast } from '@/lib/metrics';
import { supabase } from '@/lib/supabase/client';
import type { Database } from '@/lib/supabase/database.types';
import { isHabitKind } from '@/features/habits/catalog';
import {
  ActiveFastExistsError,
  type FastingRepository,
  type HabitRepository,
  type HabitStreak,
  type SettingsRepository,
} from './types';

type FastRow = Database['public']['Tables']['fasts']['Row'];

export function fromRow(row: FastRow): Fast {
  return {
    id: row.id,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    targetHours: row.target_hours,
    startLocalDate: row.start_local_date,
    startTimezone: row.start_timezone,
  };
}

/** Postgres unique_violation, raised when a second active fast is inserted. */
const isUniqueViolation = (e: { code?: string } | null) => e?.code === '23505';

export const remoteFastingRepository: FastingRepository = {
  kind: 'remote',

  async getActiveFast() {
    const { data, error } = await supabase.from('fasts').select('*').is('ended_at', null).maybeSingle();
    if (error) throw error;
    return data ? fromRow(data) : null;
  },

  async startFast({ startedAt, targetHours, startTimezone }) {
    const { data, error } = await supabase
      .from('fasts')
      .insert({
        client_id: newId(),
        started_at: startedAt.toISOString(),
        target_hours: targetHours,
        start_local_date: localDateOf(startedAt, startTimezone),
        start_timezone: startTimezone,
      })
      .select('*')
      .single();
    if (isUniqueViolation(error)) throw new ActiveFastExistsError();
    if (error) throw error;
    return fromRow(data);
  },

  async endFast(id, endedAt) {
    const { data, error } = await supabase
      .from('fasts')
      .update({ ended_at: endedAt.toISOString() })
      .eq('id', id)
      .select('*')
      .maybeSingle();
    if (error) throw error;
    if (data) return fromRow(data);
    // Already ended (e.g. on another phone): return it as stored.
    const { data: existing, error: readError } = await supabase.from('fasts').select('*').eq('id', id).single();
    if (readError) throw readError;
    return fromRow(existing);
  },

  async getDailyBars(range) {
    const { data, error } = await supabase.rpc('get_my_daily_hours', { p_from: range.from, p_to: range.to });
    if (error) throw error;
    return data.map((d) => ({
      date: d.day,
      hours: d.hours,
      status: d.status,
      targetHours: d.target_hours,
    }));
  },

  async getStats(range) {
    const { data, error } = await supabase.rpc('get_my_stats', {
      p_from: range.from,
      p_to: range.to,
      p_timezone: deviceTimeZone(),
    });
    if (error) throw error;
    const row = data[0];
    return {
      currentStreak: row?.current_streak ?? 0,
      longestStreak: row?.longest_streak ?? 0,
      longestFastHours: row?.longest_fast_hours ?? 0,
    };
  },
};

type HabitStreakRow = Database['public']['Tables']['habit_streaks']['Row'];

/** Rows with a kind this app version doesn't know (added later) are left out. */
function habitFromRow(row: HabitStreakRow): HabitStreak | null {
  if (!isHabitKind(row.kind)) return null;
  return { id: row.id, kind: row.kind, startedAt: row.started_at, endedAt: row.ended_at };
}

function oneStreak(rows: HabitStreakRow[] | null): HabitStreak {
  const s = rows?.[0] ? habitFromRow(rows[0]) : null;
  if (!s) throw new Error('Couldn’t update that habit. Try again.');
  return s;
}

export const remoteHabitRepository: HabitRepository = {
  kind: 'remote',

  async listStreaks() {
    const { data, error } = await supabase.from('habit_streaks').select('*').order('started_at');
    if (error) throw error;
    return data.map(habitFromRow).filter((s): s is HabitStreak => s !== null);
  },

  async startHabit(habit) {
    const { data, error } = await supabase.rpc('start_habit', { p_kind: habit });
    if (error) throw error;
    return oneStreak(data);
  },

  async resetHabit(habit) {
    const { data, error } = await supabase.rpc('reset_habit', { p_kind: habit });
    if (error) throw error;
    return oneStreak(data);
  },

  async stopHabit(habit) {
    const { error } = await supabase.rpc('stop_habit', { p_kind: habit });
    if (error) throw error;
  },
};

export const remoteSettingsRepository: SettingsRepository = {
  kind: 'remote',

  async getSettings() {
    const { data, error } = await supabase.rpc('get_my_profile');
    if (error) throw error;
    const p = data[0];
    if (!p) throw new Error('Profile not found.');
    return {
      fastingHours: p.fasting_hours,
      protocolLabel: p.protocol_label,
      themePreference: p.theme_preference,
    };
  },

  async updateSettings(patch) {
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) throw new Error('Sign in required.');
    const { error } = await supabase
      .from('profiles')
      .update({
        ...(patch.fastingHours !== undefined && { fasting_hours: patch.fastingHours }),
        ...(patch.protocolLabel !== undefined && { protocol_label: patch.protocolLabel }),
        ...(patch.themePreference !== undefined && { theme_preference: patch.themePreference }),
      })
      .eq('id', auth.user.id);
    if (error) throw error;
  },
};
