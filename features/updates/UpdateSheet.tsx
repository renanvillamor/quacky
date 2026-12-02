import { View } from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';

import { Button } from '@/components/Button';
import { Markdown } from '@/components/Markdown';
import { Sheet } from '@/components/Sheet';
import { Text } from '@/components/Text';
import { useTheme } from '@/lib/theme/ThemeProvider';
import { useUpdateStore } from './updateStore';

/** Update found → notes → download with progress → Android installer (brief §7). */
export function UpdateSheet() {
  const { colors, radius, space } = useTheme();
  const s = useUpdateStore();
  const busy = s.phase === 'downloading' || s.phase === 'installing';

  const title =
    s.phase === 'upToDate'
      ? 'You’re up to date'
      : s.phase === 'error' && !s.release
        ? 'Couldn’t check for updates'
        : s.release
          ? `Quacky ${s.release.version} is ready`
          : 'Updates';

  return (
    <Sheet visible={s.sheetOpen} onClose={s.closeSheet} title={title} dismissible={!busy}>
      {s.phase === 'upToDate' && (
        <>
          <Text tone="silt" style={{ marginBottom: space.xl }}>
            You have the latest version of Quacky.
          </Text>
          <Button label="Done" onPress={s.closeSheet} />
        </>
      )}

      {s.phase === 'error' && !s.release && (
        <>
          <Text style={{ marginBottom: space.xl }}>{s.error}</Text>
          <Button label="Try again" onPress={() => void s.check({ manual: true })} />
        </>
      )}

      {s.release && (
        <>
          {s.release.notes ? (
            // The sheet sizes to its content, so long notes scroll inside their own area. A plain
            // ScrollView: a BottomSheetScrollView here threw off the sheet's height and hid the buttons.
            <ScrollView style={{ maxHeight: 320, marginBottom: space.xl }} nestedScrollEnabled>
              <Markdown source={s.release.notes} />
            </ScrollView>
          ) : (
            <Text tone="silt" style={{ marginBottom: space.xl }}>
              A new version is available.
            </Text>
          )}

          {s.phase === 'downloading' && (
            <View style={{ gap: space.sm, marginBottom: space.lg }}>
              <View
                accessibilityRole="progressbar"
                accessibilityValue={{ min: 0, max: 100, now: Math.round(s.progress * 100) }}
                style={{ height: 6, borderRadius: radius.pill, backgroundColor: colors.speculumTint, overflow: 'hidden' }}
              >
                <View style={{ width: `${s.progress * 100}%`, height: '100%', backgroundColor: colors.speculum }} />
              </View>
              <Text variant="caption" tone="silt">
                Downloading… {Math.round(s.progress * 100)}% of {(s.release.apkSize / 1_048_576).toFixed(0)} MB
              </Text>
            </View>
          )}

          {(s.phase === 'downloaded' || s.phase === 'installing') && !s.installHelpSeen && (
            <View style={{ backgroundColor: colors.pondmist, borderRadius: radius.md, padding: space.lg, gap: space.sm, marginBottom: space.lg }}>
              <Text variant="bodyStrong">Android will ask you to allow this</Text>
              <Text tone="silt">
                Quacky updates come straight from its own release page, not the Play Store, so Android asks once whether Quacky may install apps. Allow it, then come back here and tap Install.
              </Text>
              <Button label="Open Android settings" variant="secondary" onPress={() => void s.openInstallSettings()} />
            </View>
          )}

          {s.error && (
            <Text tone="danger" accessibilityLiveRegion="polite" style={{ marginBottom: space.lg }}>
              {s.error}
            </Text>
          )}

          {s.phase === 'downloading' ? (
            <Button label="Cancel download" variant="secondary" onPress={s.cancelDownload} />
          ) : s.phase === 'downloaded' || s.phase === 'installing' ? (
            <Button
              label="Install"
              size="large"
              loading={s.phase === 'installing'}
              onPress={() => {
                s.markInstallHelpSeen();
                void s.install();
              }}
            />
          ) : (
            <Button
              label={s.phase === 'error' ? 'Try again' : 'Update'}
              size="large"
              onPress={() => void s.download()}
            />
          )}
          {!busy && <Button label="Not now" variant="quiet" onPress={s.closeSheet} style={{ marginTop: space.sm }} />}
        </>
      )}
    </Sheet>
  );
}
