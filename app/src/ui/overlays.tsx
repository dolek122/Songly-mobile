import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Alert, Animated, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, KeyboardAware, T, type IconName } from './components';
import { colors, radius, spacing } from './theme';

/** Okno dialogowe z treścią i przyciskami (AlertDialog z Compose). */
export function Dialog({
  visible,
  title,
  onDismiss,
  children,
  actions,
}: {
  visible: boolean;
  title: string;
  onDismiss: () => void;
  children?: ReactNode;
  actions: ReactNode;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDismiss} statusBarTranslucent>
      <KeyboardAware>
        <Pressable
          style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: spacing.xl }}
          onPress={onDismiss}
          accessibilityLabel="Zamknij okno"
        >
          <Pressable
            onPress={() => undefined}
            accessible={false}
            style={{ backgroundColor: colors.surfaceHigh, borderRadius: radius.lg, padding: spacing.xl, maxHeight: '90%', gap: spacing.lg, width: '100%', maxWidth: 560, alignSelf: 'center' }}
          >
            <T variant="titleLarge" accessibilityRole="header">
              {title}
            </T>
            {children ? (
              <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ gap: spacing.md }} keyboardShouldPersistTaps="handled">
                {children}
              </ScrollView>
            ) : null}
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap', gap: spacing.xs }}>{actions}</View>
          </Pressable>
        </Pressable>
      </KeyboardAware>
    </Modal>
  );
}

export type MenuItem = { label: string; icon: IconName; onPress: () => void; danger?: boolean };

/** Menu akcji od dołu ekranu (DropdownMenu z Compose). */
export function ActionSheet({ visible, onDismiss, items, title }: {
  visible: boolean;
  onDismiss: () => void;
  items: MenuItem[];
  title?: string;
}) {
  const insets = useSafeAreaInsets();
  const chosen = useRef<(() => void) | null>(null);

  const choose = (item: MenuItem) => {
    if (Platform.OS === 'ios') {
      chosen.current = item.onPress;
      onDismiss();
      return;
    }
    onDismiss();
    item.onPress();
  };

  const runChosen = () => {
    const action = chosen.current;
    chosen.current = null;
    action?.();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onDismiss}
      onDismiss={runChosen}
      statusBarTranslucent
    >
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }} onPress={onDismiss} accessibilityLabel="Zamknij menu">
        <View style={{ backgroundColor: colors.surfaceHigh, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, paddingTop: spacing.sm, paddingBottom: insets.bottom + spacing.sm, width: '100%', maxWidth: 560, alignSelf: 'center' }}>
          {title ? (
            <T variant="titleSmall" color={colors.textSecondary} style={{ paddingHorizontal: spacing.xl, paddingVertical: spacing.md }}>
              {title}
            </T>
          ) : null}
          {items.map((item) => (
            <Pressable
              key={item.label}
              accessibilityRole="button"
              onPress={() => choose(item)}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: spacing.lg, paddingHorizontal: spacing.xl, minHeight: 52, backgroundColor: pressed ? colors.surfaceVariant : 'transparent' })}
            >
              <Icon name={item.icon} color={item.danger ? colors.error : colors.text} />
              <T variant="bodyLarge" color={item.danger ? colors.error : colors.text}>
                {item.label}
              </T>
            </Pressable>
          ))}
        </View>
      </Pressable>
    </Modal>
  );
}

/** Potwierdzenie systemowym alertem; `destructive` koloruje przycisk na czerwono na iOS. */
export function confirm({
  title,
  message,
  confirmLabel,
  onConfirm,
  destructive = true,
}: {
  title: string;
  message?: string;
  confirmLabel: string;
  onConfirm: () => void;
  destructive?: boolean;
}) {
  // react-native-web nie implementuje Alert.alert (wywołanie nic nie robi), więc w przeglądarce
  // potwierdzamy natywnym oknem.
  if (Platform.OS === 'web') {
    if (globalThis.confirm?.(message ? `${title}\n\n${message}` : title)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Anuluj', style: 'cancel' },
    { text: confirmLabel, style: destructive ? 'destructive' : 'default', onPress: onConfirm },
  ]);
}

// --- snackbar ---

const ToastContext = createContext<(message: string) => void>(() => undefined);

export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const [message, setMessage] = useState<string | null>(null);
  const [opacity] = useState(() => new Animated.Value(0));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback(
    (text: string) => {
      if (timer.current) clearTimeout(timer.current);
      setMessage(text);
      Animated.timing(opacity, { toValue: 1, duration: 150, useNativeDriver: true }).start();
      timer.current = setTimeout(() => {
        Animated.timing(opacity, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => setMessage(null));
      }, 3500);
    },
    [opacity],
  );

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      {message ? (
        <Animated.View
          pointerEvents="none"
          style={{ position: 'absolute', left: spacing.lg, right: spacing.lg, bottom: insets.bottom + 72, opacity }}
        >
          <View style={{ backgroundColor: colors.text, borderRadius: radius.sm, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, width: '100%', maxWidth: 560, alignSelf: 'center' }}>
            <T variant="bodyMedium" color={colors.background} accessibilityLiveRegion="polite">
              {message}
            </T>
          </View>
        </Animated.View>
      ) : null}
    </ToastContext.Provider>
  );
}
