import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetView,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import { BackHandler, View, type ViewStyle } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/lib/theme/ThemeProvider';
import { Text } from './Text';

interface SheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  /** Set false while something must finish (e.g. an upload) before closing. */
  dismissible?: boolean;
  /**
   * For long forms: the sheet opens to full height instead of sizing to its content,
   * and the children fill it (put a flex: 1 BottomSheetScrollView first, then any
   * pinned buttons). A scroll view inside a content-sized sheet doesn't scroll.
   */
  fullHeight?: boolean;
}

const FULL = ['100%'];

/**
 * A bottom sheet that sizes to its content. The content container is a
 * BottomSheetView: with enableDynamicSizing, a BottomSheetScrollView here measured
 * as zero height and the sheet never appeared. Long content scrolls inside its own
 * BottomSheetScrollView with a max height (see UpdateSheet). Drag down, tap outside, or press the
 * hardware back button to close it, unless `dismissible` is false.
 */
export function Sheet({ visible, onClose, title, children, dismissible = true, fullHeight }: SheetProps) {
  const { colors, radius, space } = useTheme();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const ref = useRef<BottomSheetModal>(null);

  // Present on the next frame: right after mounting, the modal isn't ready yet and an
  // immediate present() is silently dropped.
  useEffect(() => {
    if (!visible) {
      ref.current?.dismiss();
      return;
    }
    const frame = requestAnimationFrame(() => ref.current?.present());
    return () => cancelAnimationFrame(frame);
  }, [visible]);

  // BottomSheetModal does not handle Android's back button by itself. Call onClose
  // directly too (callers make it idempotent), so the caller's state resets even if the
  // sheet wasn't actually showing; otherwise back would be swallowed for good.
  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!dismissible) return true;
      ref.current?.dismiss();
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [visible, dismissible, onClose]);

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        pressBehavior={dismissible ? 'close' : 'none'}
        opacity={1}
        style={[props.style, { backgroundColor: colors.scrim }]}
      />
    ),
    [colors.scrim, dismissible],
  );

  const content: ViewStyle = {
    paddingHorizontal: space.xl,
    paddingTop: space.sm,
    paddingBottom: insets.bottom + space.xl,
  };
  const heading = title ? (
    <Text variant="heading" accessibilityRole="header" style={{ marginBottom: space.lg }}>
      {title}
    </Text>
  ) : null;

  return (
    <BottomSheetModal
      ref={ref}
      onDismiss={onClose}
      enableDynamicSizing={!fullHeight}
      snapPoints={fullHeight ? FULL : undefined}
      maxDynamicContentSize={undefined}
      enablePanDownToClose={dismissible}
      backdropComponent={renderBackdrop}
      // A full-height sheet can't rise; the keyboard covers its lower part instead.
      keyboardBehavior={fullHeight ? 'extend' : 'interactive'}
      keyboardBlurBehavior="restore"
      // Not adjustResize: the app is edge-to-edge, so Android never resizes the window
      // for the keyboard; with adjustPan the sheet lifts itself above it.
      android_keyboardInputMode="adjustPan"
      animateOnMount={!reducedMotion}
      topInset={insets.top + space.xl}
      backgroundStyle={{ backgroundColor: colors.shell, borderRadius: radius.lg }}
      handleIndicatorStyle={{ backgroundColor: colors.divider, width: 36 }}
      accessible={false}
    >
      {fullHeight ? (
        // A plain flex container: BottomSheetView measures its content for dynamic
        // sizing, so a scroll view inside it grows instead of scrolling.
        <View style={[content, { flex: 1 }]}>
          {heading}
          {children}
        </View>
      ) : (
        <BottomSheetView style={content}>
          {heading}
          {children}
        </BottomSheetView>
      )}
    </BottomSheetModal>
  );
}
