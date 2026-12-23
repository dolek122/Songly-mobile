import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { router, useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useId, type ComponentProps, type ReactNode, type Ref } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputInstance,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { initials } from '../lib/lists';
import { colors, fonts, radius, spacing, tintFor, typography } from './theme';

const headerWaves = require('../../assets/header-waves.png') as number;
const WAVES_HEIGHT = 64;

export type IconName = ComponentProps<typeof MaterialIcons>['name'];

export function Icon({ name, size = 24, color = colors.text }: { name: IconName; size?: number; color?: string }) {
  return <MaterialIcons name={name} size={size} color={color} accessibilityElementsHidden importantForAccessibility="no" />;
}

// --- tekst ---

type Variant = keyof typeof typography;

export function T({
  variant = 'bodyMedium',
  color = colors.text,
  style,
  children,
  ...rest
}: {
  variant?: Variant;
  color?: string;
  style?: StyleProp<TextStyle>;
  children: ReactNode;
} & Omit<ComponentProps<typeof Text>, 'style'>) {
  return (
    <Text style={[typography[variant] as TextStyle, { color }, style]} {...rest}>
      {children}
    </Text>
  );
}

// --- marka ---

const MARK_UNIT = 56;
const BARS_CENTER_X = 29.5;
const BARS_CENTER_Y = 26.5;
const BAR_SPACING = 7.5;
const BAR_WIDTH = 5;
const BAR_HALF_HEIGHTS = [4.5, 10, 16, 10, 4.5];

/** Kształt „łezki” z marki Songly (zaokrąglone rogi oprócz prawego górnego). */
export const teardrop = (size: number): ViewStyle => ({
  width: size,
  height: size,
  borderTopLeftRadius: size / 2,
  borderTopRightRadius: 0,
  borderBottomRightRadius: size / 2,
  borderBottomLeftRadius: size / 2,
});

export function SonglyMark({
  size = 40,
  color = colors.accent,
  barColor = colors.onAccent,
  style,
}: {
  size?: number;
  color?: string;
  barColor?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const unit = size / MARK_UNIT;
  return (
    <View style={[teardrop(size), { backgroundColor: color, overflow: 'hidden' }, style]} accessible={false}>
      {BAR_HALF_HEIGHTS.map((half, index) => {
        const x = (BARS_CENTER_X + (index - 2) * BAR_SPACING) * unit;
        const width = BAR_WIDTH * unit;
        const height = half * 2 * unit + width;
        return (
          <View
            key={index}
            style={{
              position: 'absolute',
              left: x - width / 2,
              top: BARS_CENTER_Y * unit - height / 2,
              width,
              height,
              borderRadius: width / 2,
              backgroundColor: barColor,
            }}
          />
        );
      })}
    </View>
  );
}

export function SonglyLogo() {
  return (
    <View style={{ alignItems: 'center', gap: spacing.md }}>
      <SonglyMark size={72} />
      <T variant="headlineLarge" accessibilityRole="header">
        Songly
      </T>
    </View>
  );
}

export function Backdrop({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flex: 1, backgroundColor: colors.background }, style]}>{children}</View>;
}

// --- avatar ---

export function Avatar({
  userId,
  name,
  url,
  size = 40,
  background = tintFor(userId),
  style,
}: {
  /** Wyznacza kolor, ten sam we wszystkich miejscach, gdzie widać tę osobę. */
  userId: string;
  name: string;
  url?: string | null;
  size?: number;
  /** Tło inicjałów, gdy nie ma zdjęcia. */
  background?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const shape = { width: size, height: size, borderRadius: size / 2 };
  if (url) {
    return (
      <View style={[shape, { overflow: 'hidden', backgroundColor: colors.surfaceVariant }, style]}>
        <Image source={{ uri: url }} style={shape} contentFit="cover" transition={150} accessible={false} />
      </View>
    );
  }
  return (
    <View
      style={[shape, { backgroundColor: background, alignItems: 'center', justifyContent: 'center' }, style]}
      accessible={false}
    >
      <T variant="labelLarge" color={colors.text} style={{ fontSize: Math.max(11, size * 0.35) }}>
        {initials(name)}
      </T>
    </View>
  );
}

// --- przyciski ---

/** Drugorzędny przycisk na kolorowej karcie, na której szary byłby nieczytelny. */
export const onTint = { background: colors.background, foreground: colors.text } as const;

type ButtonKind = 'primary' | 'secondary' | 'text' | 'danger' | 'dangerText';

// testID = etykieta dostępności: testy Maestro (.maestro/) wybierają elementy przez `id:` tak samo na Androidzie,
// iOS i w przeglądarce (tam Maestro bierze id z aria-label). Pola tekstowe mają też unikalny nativeID (w przeglądarce
// atrybut id): Maestro web szuka aktywnego pola po XPath, a bez id wszystkie pola RN-web mają te same klasy CSS
// i tekst trafiałby zawsze do pierwszego pola na stronie.
export function Button({
  label,
  onPress,
  kind = 'primary',
  disabled,
  busy,
  icon,
  tone,
  style,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  kind?: ButtonKind;
  disabled?: boolean;
  busy?: boolean;
  icon?: IconName;
  /** Własne kolory zamiast tych z `kind`, np. dobrane do okładki. */
  tone?: { background: string; foreground: string };
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const filled = kind === 'primary' || kind === 'secondary' || kind === 'danger';
  const background =
    tone?.background ??
    (kind === 'primary' ? colors.accent : kind === 'secondary' ? colors.surfaceHigh : kind === 'danger' ? colors.error : 'transparent');
  const foreground =
    tone?.foreground ??
    (kind === 'primary' || kind === 'danger'
      ? colors.onAccent
      : kind === 'secondary'
        ? colors.text
        : kind === 'dangerText'
          ? colors.error
          : colors.accent);
  const inactive = disabled || busy;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      testID={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!inactive, busy: !!busy }}
      style={({ pressed }) => [
        {
          minHeight: filled ? 48 : 40,
          paddingHorizontal: filled ? spacing.xl : spacing.md,
          borderRadius: radius.pill,
          backgroundColor: background,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: spacing.sm,
          opacity: inactive ? 0.45 : pressed ? 0.8 : 1,
        },
        style,
      ]}
    >
      {busy ? <ActivityIndicator size="small" color={foreground} /> : icon ? <Icon name={icon} size={18} color={foreground} /> : null}
      <T variant="labelLarge" color={foreground}>
        {label}
      </T>
    </Pressable>
  );
}

export function IconButton({
  name,
  onPress,
  label,
  color = colors.text,
  size = 24,
  disabled,
  badge,
}: {
  name: IconName;
  onPress: () => void;
  label: string;
  color?: string;
  size?: number;
  disabled?: boolean;
  badge?: number;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={label}
      testID={label}
      style={({ pressed }) => ({
        width: 48,
        height: 48,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 24,
        opacity: disabled ? 0.4 : pressed ? 0.6 : 1,
      })}
    >
      <Icon name={name} size={size} color={color} />
      {badge ? (
        <View style={styles.badge}>
          <T variant="labelSmall" color={colors.onBadge} style={{ fontFamily: fonts.bold }}>
            {badge > 99 ? '99+' : String(badge)}
          </T>
        </View>
      ) : null}
    </Pressable>
  );
}

export function Fab({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      testID={label}
      style={({ pressed }) => [
        {
          width: 56,
          height: 56,
          borderRadius: 28,
          position: 'absolute',
          right: spacing.lg,
          bottom: spacing.lg,
          backgroundColor: colors.accent,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: pressed ? 0.85 : 1,
          boxShadow: '0 4px 12px rgba(16,24,32,0.25)',
        },
      ]}
    >
      <Icon name={icon} color={colors.onAccent} />
    </Pressable>
  );
}

// --- pola formularza ---

export function TextField({
  label,
  error,
  helper,
  style,
  ref,
  ...input
}: TextInputProps & { label: string; error?: string | null; helper?: string | null; ref?: Ref<TextInputInstance> }) {
  const nativeID = useId();
  return (
    <View style={[{ width: '100%', gap: spacing.xs }, style as StyleProp<ViewStyle>]}>
      <T variant="bodySmall" color={error ? colors.error : colors.textSecondary}>
        {label}
      </T>
      <TextInput
        ref={ref}
        placeholderTextColor={colors.outline}
        selectionColor={colors.accent}
        cursorColor={colors.accent}
        accessibilityLabel={label}
        testID={label}
        nativeID={nativeID}
        {...input}
        editable={input.editable ?? true}
        style={[
          styles.input,
          input.multiline && { minHeight: 96, textAlignVertical: 'top', paddingTop: spacing.md },
          error ? { borderColor: colors.error } : null,
          input.editable === false && { opacity: 0.5 },
        ]}
      />
      {error ? (
        <T variant="bodySmall" color={colors.error}>
          {error}
        </T>
      ) : helper ? (
        <T variant="bodySmall" color={colors.textSecondary}>
          {helper}
        </T>
      ) : null}
    </View>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <T variant="bodySmall" color={colors.error} accessibilityLiveRegion="polite" style={{ textAlign: 'center' }}>
      {children}
    </T>
  );
}

export function ToggleRow({
  title,
  subtitle,
  value,
  onValueChange,
  disabled,
}: {
  title: string;
  subtitle?: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.lg, paddingVertical: spacing.sm }}>
      <View style={{ flex: 1 }}>
        <T variant="titleMedium">{title}</T>
        {subtitle ? (
          <T variant="bodySmall" color={colors.textSecondary}>
            {subtitle}
          </T>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        accessibilityLabel={title}
        trackColor={{ true: colors.accent, false: colors.switchOff }}
        thumbColor={colors.onAccent}
      />
    </View>
  );
}

export function CheckRow({
  label,
  value,
  onValueChange,
  disabled,
}: {
  label: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={() => onValueChange(!value)}
      disabled={disabled}
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled: !!disabled }}
      testID={label}
      style={{ alignSelf: 'stretch', minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: spacing.md }}
    >
      <Icon name={value ? 'check-box' : 'check-box-outline-blank'} color={value ? colors.accent : colors.textSecondary} />
      <T style={{ flex: 1 }}>{label}</T>
    </Pressable>
  );
}

// --- układ ---

export function KeyboardAware({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <KeyboardAvoidingView behavior="padding" style={[{ flex: 1 }, style]}>
      {children}
    </KeyboardAvoidingView>
  );
}

export function Card({ children, style, onPress, accessibilityLabel }: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }, style]}
      >
        {children}
      </Pressable>
    );
  }
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Row({ children, style, gap = spacing.md }: { children: ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
}

export function Centered({ children }: { children?: ReactNode }) {
  return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>{children ?? <Loader />}</View>;
}

export function Loader({ size = 'large' }: { size?: 'small' | 'large' }) {
  return <ActivityIndicator size={size} color={colors.accent} accessibilityLabel="Wczytywanie" />;
}

/** Przewijana kolumna wyśrodkowana w pionie (formularze logowania itp.). */
export function CenteredScroll({ children, gap = spacing.md }: { children: ReactNode; gap?: number }) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAware>
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: 'center',
          alignItems: 'center',
          padding: spacing.xl,
          paddingTop: insets.top + spacing.xl,
          paddingBottom: insets.bottom + spacing.xl,
          gap,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ width: '100%', maxWidth: 480, alignItems: 'center', gap }}>{children}</View>
      </ScrollView>
    </KeyboardAware>
  );
}

export function EmptyState({ icon, message, action }: { icon: IconName; message: string; action?: ReactNode }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xxl, gap: spacing.lg }}>
      <Icon name={icon} size={56} color={colors.textSecondary} />
      <T variant="bodyLarge" color={colors.textSecondary} style={{ textAlign: 'center' }}>
        {message}
      </T>
      {action}
    </View>
  );
}

export function SectionTitle({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return (
    <T variant="titleLarge" accessibilityRole="header" style={[{ marginTop: spacing.lg, marginBottom: spacing.xs }, style]}>
      {children}
    </T>
  );
}

/** Nagłówek ekranu: przycisk wstecz, tytuł i akcje (ScreenTopBar / TabTopBar). */
/** Pomarańczowe niebo ze słońcem i falami, które przechodzą w tło ekranu. Treść nagłówka leży na niebie. */
export function WaveSky({ children, style }: { children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ backgroundColor: colors.accent, overflow: 'hidden', paddingBottom: WAVES_HEIGHT - 8 }, style]}>
      <View style={styles.sun} />
      <Image source={headerWaves} style={styles.waves} contentFit="fill" accessible={false} />
      {children}
    </View>
  );
}

/** `large` — nagłówek zakładki na tle fal; pozostałe ekrany mają zwykły pasek ze strzałką. */
export function Header({
  title,
  back = false,
  onBack,
  actions,
  large = false,
}: {
  title: ReactNode;
  back?: boolean;
  onBack?: () => void;
  actions?: ReactNode;
  large?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const bar = (
    <View style={{ paddingTop: insets.top, paddingHorizontal: spacing.xs, flexDirection: 'row', alignItems: 'center', minHeight: 56 + insets.top }}>
      {back ? (
        <IconButton name="arrow-back" label="Wróć" onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))} />
      ) : (
        <View style={{ width: spacing.md }} />
      )}
      <View style={{ flex: 1 }}>
        {typeof title === 'string' ? (
          <T variant={large ? 'headlineSmall' : 'titleLarge'} color={large ? colors.onAccent : colors.text} numberOfLines={1} accessibilityRole="header">
            {title}
          </T>
        ) : (
          title
        )}
      </View>
      <Row gap={0}>{actions}</Row>
    </View>
  );
  if (!large) return bar;
  return (
    <WaveSky>
      <SkyStatusBar />
      {bar}
    </WaveSky>
  );
}

/** Ciemne ikony paska stanu, dopóki widać ekran z jasnym niebem u góry. */
function SkyStatusBar() {
  return useIsFocused() ? <StatusBar style="dark" /> : null;
}

export function NavigationRow({
  icon,
  title,
  subtitle,
  onPress,
  tint = colors.text,
  muted = colors.textSecondary,
  surface = colors.surfaceVariant,
  chevron = true,
}: {
  icon: IconName;
  title: string;
  subtitle?: string;
  onPress: () => void;
  tint?: string;
  muted?: string;
  /** Tło ikony. */
  surface?: string;
  chevron?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${title}. ${subtitle}` : title}
      testID={title}
      style={({ pressed }) => [
        { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: spacing.lg, paddingVertical: spacing.sm, paddingHorizontal: spacing.xs, borderRadius: radius.sm },
        pressed && { opacity: 0.7 },
      ]}
    >
      <View style={{ width: 40, height: 40, borderRadius: radius.sm, backgroundColor: surface, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} color={tint} />
      </View>
      <View style={{ flex: 1 }}>
        <T variant="titleMedium" color={tint}>
          {title}
        </T>
        {subtitle ? (
          <T variant="bodySmall" color={muted}>
            {subtitle}
          </T>
        ) : null}
      </View>
      {chevron ? <Icon name="chevron-right" color={muted} /> : null}
    </Pressable>
  );
}

export function Pill({
  label,
  selected,
  onPress,
  disabled,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled: !!disabled }}
      style={({ pressed }) => ({
        paddingHorizontal: spacing.lg,
        paddingVertical: spacing.sm,
        borderRadius: radius.pill,
        backgroundColor: selected ? colors.accent : colors.surfaceVariant,
        opacity: disabled ? 0.5 : pressed ? 0.8 : 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
      })}
    >
      {selected ? <Icon name="check" size={16} color={colors.onAccent} /> : null}
      <T variant="labelLarge" color={selected ? colors.onAccent : colors.text}>
        {label}
      </T>
    </Pressable>
  );
}

/** Kolorowe etykiety tylko do czytania, np. ulubione gatunki. `background` zastępuje kolor na barwnej karcie. */
export function Tags({ items, background }: { items: { id: string; name: string }[]; background?: string }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
      {items.map((item) => (
        <View
          key={item.id}
          style={{ borderRadius: radius.pill, backgroundColor: background ?? tintFor(item.id), paddingHorizontal: spacing.md, paddingVertical: 6 }}
        >
          <T variant="labelLarge">{item.name}</T>
        </View>
      ))}
    </View>
  );
}

/** Stopka listy stronicowanej: kręciołek przy doładowaniu albo błąd z „Ponów”. */
export function ListFooter({ loading, error, onRetry }: { loading: boolean; error?: string | null; onRetry: () => void }) {
  if (!loading && !error) return null;
  return (
    <View style={{ padding: spacing.lg, alignItems: 'center' }}>
      {loading ? (
        <Loader size="small" />
      ) : (
        <>
          <T variant="bodySmall">{error}</T>
          <Button kind="text" label="Ponów" onPress={onRetry} />
        </>
      )}
    </View>
  );
}

export function Divider() {
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.outlineVariant, marginVertical: spacing.sm }} />;
}

export function Banner({ icon, text, action }: { icon: IconName; text: string; action?: ReactNode }) {
  return (
    <View style={{ backgroundColor: colors.surfaceVariant, borderRadius: radius.md, paddingLeft: spacing.lg, paddingRight: spacing.xs, paddingVertical: spacing.xs, flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
      <Icon name={icon} color={colors.textSecondary} />
      <T variant="bodySmall" color={colors.textSecondary} style={{ flex: 1, paddingVertical: spacing.sm }} accessibilityLiveRegion="polite">
        {text}
      </T>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  sun: { position: 'absolute', right: 56, bottom: 8, width: 104, height: 104, borderRadius: 52, backgroundColor: colors.sun },
  waves: { position: 'absolute', left: 0, right: 0, bottom: 0, height: WAVES_HEIGHT },
  badge: {
    position: 'absolute',
    top: 6,
    right: 4,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: colors.badge,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    minHeight: 52,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.outline,
    paddingHorizontal: spacing.lg,
    color: colors.text,
    fontSize: 16,
    fontFamily: fonts.regular,
    backgroundColor: colors.surfaceLow,
  },
  card: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.md,
    padding: spacing.lg,
  },
});
