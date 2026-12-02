import { BottomSheetScrollView } from '@gorhom/bottom-sheet';
import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { Button } from '@/components/Button';
import { DateStepper } from '@/components/DateStepper';
import { Sheet } from '@/components/Sheet';
import { Text } from '@/components/Text';
import { TextField } from '@/components/TextField';
import { ProtocolPicker } from '@/features/fasting/components/ProtocolPicker';
import type { Protocol } from '@/features/fasting/protocol';
import { useSettingsStore } from '@/features/fasting/settingsStore';
import { deviceToday } from '@/lib/device';
import { plural } from '@/lib/format';
import { addDays, diffDays } from '@/lib/metrics';
import { supabase } from '@/lib/supabase/client';
import { useTheme } from '@/lib/theme/ThemeProvider';
import { challengeErrorMessage } from './queries';

const LENGTHS = [7, 14, 28] as const;

/** Create a challenge: name, one goal for everyone, fixed whole-day dates (brief §6). */
export function NewChallengeSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { space } = useTheme();
  const queryClient = useQueryClient();
  const today = deviceToday();

  const [name, setName] = useState('');
  const [goal, setGoal] = useState<Protocol>(() => useSettingsStore.getState().protocol);
  const [start, setStart] = useState(today);
  const [end, setEnd] = useState(addDays(today, 6));
  const [busy, setBusy] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);

  const days = diffDays(start, end) + 1;

  const create = async () => {
    const trimmed = name.trim();
    if (!trimmed) return setNameError('Give the challenge a name.');
    setBusy(true);
    const { data, error } = await supabase.rpc('create_challenge', {
      p_name: trimmed,
      p_target_hours: goal.fastingHours,
      p_protocol_label: goal.label,
      p_start_date: start,
      p_end_date: end,
    });
    setBusy(false);
    if (error) return Alert.alert('Couldn’t create the challenge', challengeErrorMessage(error));
    await queryClient.invalidateQueries({ queryKey: ['challenges'] });
    onClose();
    router.push({ pathname: '/challenges/[id]', params: { id: data.id } });
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="New challenge" dismissible={!busy} fullHeight>
      {/* The form is taller than the screen: it scrolls, and Create stays in reach below it. */}
      <BottomSheetScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ gap: space.xl, paddingBottom: space.lg }}
        keyboardShouldPersistTaps="handled"
      >
        <TextField
          inSheet
          label="Name"
          value={name}
          onChangeText={(t) => {
            setName(t);
            setNameError(null);
          }}
          placeholder="e.g. December reset"
          maxLength={60}
          error={nameError}
        />

        <View style={{ gap: space.sm }}>
          <Text variant="label">Goal for everyone</Text>
          <Text variant="caption" tone="silt">
            Everyone is measured against this goal, not their own.
          </Text>
          <ProtocolPicker inSheet value={goal} onChange={setGoal} />
        </View>

        <DateStepper
          label="Starts"
          value={start}
          min={today}
          onChange={(d) => {
            setStart(d);
            if (end < d) setEnd(d);
          }}
        />
        <DateStepper label="Ends" value={end} min={start} onChange={setEnd} />
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          {LENGTHS.map((n) => (
            <Button
              key={n}
              label={n === 7 ? '1 week' : `${n / 7} weeks`}
              variant={days === n ? 'primary' : 'secondary'}
              style={{ flex: 1 }}
              onPress={() => setEnd(addDays(start, n - 1))}
            />
          ))}
        </View>
        <Text tone="silt">{plural(days, 'day')}, including the start and end days.</Text>
      </BottomSheetScrollView>

      <Button label="Create challenge" size="large" loading={busy} onPress={create} style={{ marginTop: space.md }} />
    </Sheet>
  );
}
