import { useQuery } from '@tanstack/react-query';

import { useSessionStore } from '@/features/auth/sessionStore';
import { formatProtocol, type ProtocolLabel } from '@/features/fasting/protocol';
import { deviceToday } from '@/lib/device';
import { daysRemaining, type LocalDate } from '@/lib/metrics';
import { supabase } from '@/lib/supabase/client';
import type { LeaderboardEntry, LeaderboardMetric } from '@/features/reports/LeaderboardRows';

export interface Challenge {
  id: string;
  name: string;
  targetHours: number;
  protocolLabel: ProtocolLabel;
  startDate: LocalDate;
  endDate: LocalDate;
  /** Only shown to joined participants. */
  inviteCode: string | null;
  creatorId: string;
  myStatus: 'invited' | 'joined';
  invitedBy: string | null;
  participantCount: number;
}

export type ChallengeStage = 'upcoming' | 'active' | 'finished';

export function stageOf(c: Pick<Challenge, 'startDate' | 'endDate'>, today: LocalDate = deviceToday()): ChallengeStage {
  if (today > c.endDate) return 'finished';
  if (today < c.startDate) return 'upcoming';
  return 'active';
}

export function challengeGoal(c: Pick<Challenge, 'targetHours' | 'protocolLabel'>): string {
  return formatProtocol({ label: c.protocolLabel, fastingHours: c.targetHours });
}

export function challengeStatusText(c: Challenge, today: LocalDate = deviceToday()): string {
  const stage = stageOf(c, today);
  if (stage === 'finished') return 'Finished';
  if (stage === 'upcoming') return 'Not started yet';
  const left = daysRemaining(c.endDate, today);
  return left === 1 ? 'Last day' : `${left} days left`;
}

export const challengeKeys = {
  mine: (userId: string | null) => ['challenges', userId] as const,
  participants: (id: string) => ['challengeParticipants', id] as const,
  leaderboard: (id: string, metric: LeaderboardMetric) => ['challengeLeaderboard', id, metric] as const,
};

export function useMyChallenges() {
  const userId = useSessionStore((s) => s.userId);
  return useQuery({
    queryKey: challengeKeys.mine(userId),
    enabled: !!userId,
    queryFn: async (): Promise<Challenge[]> => {
      const { data, error } = await supabase.rpc('get_my_challenges');
      if (error) throw error;
      return data.map((r) => ({
        id: r.id,
        name: r.name,
        targetHours: r.target_hours,
        protocolLabel: r.protocol_label,
        startDate: r.start_date,
        endDate: r.end_date,
        inviteCode: r.invite_code,
        creatorId: r.creator_id,
        myStatus: r.my_status,
        invitedBy: r.invited_by_username,
        participantCount: Number(r.participant_count),
      }));
    },
  });
}

export interface Participant {
  userId: string;
  username: string;
  avatarUrl: string | null;
  status: 'invited' | 'joined' | 'declined';
}

export function useParticipants(challengeId: string) {
  return useQuery({
    queryKey: challengeKeys.participants(challengeId),
    queryFn: async (): Promise<Participant[]> => {
      const { data, error } = await supabase
        .from('challenge_participants')
        .select('user_id, status, profiles!challenge_participants_user_id_fkey(username, avatar_url)')
        .eq('challenge_id', challengeId)
        .in('status', ['joined', 'invited']);
      if (error) throw error;
      return data
        .map((r) => {
          // Embedded one-to-one row; PostgREST returns an object here.
          const p = r.profiles as unknown as { username: string | null; avatar_url: string | null } | null;
          return {
            userId: r.user_id,
            username: p?.username ?? 'unknown',
            avatarUrl: p?.avatar_url ?? null,
            status: r.status,
          };
        })
        .sort((a, b) => (a.status === b.status ? a.username.localeCompare(b.username) : a.status === 'joined' ? -1 : 1));
    },
  });
}

export function useChallengeLeaderboard(challengeId: string, metric: LeaderboardMetric) {
  return useQuery({
    queryKey: challengeKeys.leaderboard(challengeId, metric),
    queryFn: async (): Promise<LeaderboardEntry[]> => {
      const { data, error } = await supabase.rpc('get_challenge_leaderboard', {
        p_challenge: challengeId,
        p_metric: metric,
      });
      if (error) throw error;
      return data.map((r) => ({
        rank: Number(r.rank),
        userId: r.user_id,
        username: r.username,
        avatarUrl: r.avatar_url,
        value: r.value,
        isMe: r.is_me,
      }));
    },
  });
}

/** Turns a Postgres error from the challenge functions into plain language. */
export function challengeErrorMessage(e: unknown): string {
  const msg = e && typeof e === 'object' && 'message' in e ? String(e.message) : '';
  if (/no challenge has that code/i.test(msg)) return 'No challenge has that code. Check it and try again.';
  if (/finished/i.test(msg)) return 'This challenge has finished, so it can’t be joined.';
  if (/not found/i.test(msg)) return 'That challenge isn’t available any more.';
  if (/network|fetch/i.test(msg)) return 'No internet connection. Connect and try again.';
  return msg || 'Something went wrong. Try again.';
}
