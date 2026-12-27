import { useApp } from "@/state/app";
import React from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextProps,
  type TextInputProps,
  type ViewStyle,
  type StyleProp,
} from "react-native";
import { router } from "expo-router";
import {
  ArrowLeft,
  Info,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  type LucideIcon,
} from "./icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useColorScheme } from "react-native";
import { LightColors, DarkColors, type ThemeColors, fonts } from "./theme";

export { LightColors, DarkColors, type ThemeColors, fonts };

export function useThemeStyles() {
  const scheme = useColorScheme();
  const isDark = scheme === "dark";
  const C = isDark ? DarkColors : LightColors;
  const s = React.useMemo(() => getStyles(C), [C]);
  return { C, s, isDark };
}
export function T({ style, ...props }: TextProps) {
  const { s } = useThemeStyles();
  return <Text {...props} style={[s.text, style]} />;
}
export function Heading({ children }: { children: React.ReactNode }) {
  const { s } = useThemeStyles();
  return (
    <T accessibilityRole="header" style={s.heading}>
      {children}
    </T>
  );
}
export function Kicker({ children }: { children: React.ReactNode }) {
  const { s } = useThemeStyles();
  return (
    <T accessibilityRole="header" style={s.kicker}>
      {children}
    </T>
  );
}
export function Note({ children }: { children: React.ReactNode }) {
  const { s } = useThemeStyles();
  return <T style={s.note}>{children}</T>;
}
export function Card({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { s } = useThemeStyles();
  return <View style={[s.card, style]}>{children}</View>;
}
export function Callout({
  children,
  title,
  critical = false,
}: {
  children: React.ReactNode;
  title?: string;
  critical?: boolean;
}) {
  const { C, s } = useThemeStyles();
  return (
    <View style={[s.callout, critical && s.critical]}>
      {title && (
        <T style={[s.calloutTitle, critical && { color: C.criticalText }]}>
          {title}
        </T>
      )}
      <T
        style={{
          color: critical ? C.criticalText : C.calloutTitle,
          fontSize: 14,
          lineHeight: 22,
        }}
      >
        {children}
      </T>
    </View>
  );
}
export function Button({
  label,
  onPress,
  icon: Icon,
  variant = "primary",
  disabled = false,
  small = false,
  testID,
}: {
  label: string;
  onPress: () => void;
  icon?: LucideIcon;
  variant?: "primary" | "orange" | "outline" | "light" | "ghost";
  disabled?: boolean;
  small?: boolean;
  testID?: string;
}) {
  const { C, s } = useThemeStyles();
  const color =
    variant === "orange"
      ? C.white
      : variant === "light"
        ? C.white
        : variant === "outline" || variant === "ghost"
          ? C.btnOutlineText
          : C.btnPrimaryText;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        variant === "orange" && { backgroundColor: C.orange },
        variant === "outline" && {
          backgroundColor: C.btnOutlineBg,
          borderColor: C.btnOutlineBorder,
        },
        variant === "ghost" && {
          backgroundColor: "transparent",
          borderColor: C.line,
        },
        variant === "light" && {
          backgroundColor: "transparent",
          borderColor: "#789987",
        },
        small && { paddingHorizontal: 10, paddingVertical: 10 },
        (pressed || disabled) && { opacity: disabled ? 0.45 : 0.75 },
      ]}
    >
      {Icon && <Icon size={small ? 18 : 21} color={color} />}
      <T
        style={{
          color,
          fontFamily: fonts.bold,
          fontSize: small ? 13 : 16,
          textAlign: "center",
          flexShrink: 1,
        }}
      >
        {label}
      </T>
    </Pressable>
  );
}
export function Row({
  title,
  subtitle,
  icon: Icon,
  onPress,
}: {
  title: string;
  subtitle?: string;
  icon: LucideIcon;
  onPress: () => void;
}) {
  const { C, s } = useThemeStyles();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [s.row, pressed && { opacity: 0.6 }]}
    >
      <View style={s.iconBox}>
        <Icon size={20} color={C.green} />
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <T style={{ fontFamily: fonts.bold, fontSize: 15 }}>{title}</T>
        {subtitle && <T style={s.note}>{subtitle}</T>}
      </View>
      <ChevronRight size={18} color={C.chevron} />
    </Pressable>
  );
}
export function Checkbox({
  label,
  description,
  checked,
  onPress,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onPress: () => void;
}) {
  const { C, s } = useThemeStyles();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      aria-checked={checked}
      onPress={onPress}
      style={[s.checkRow, checked && { backgroundColor: C.checkBg }]}
    >
      <View
        style={[
          s.check,
          checked && {
            backgroundColor: C.btnPrimaryBg,
            borderColor: C.btnPrimaryBg,
          },
        ]}
      >
        {checked && <Check size={16} color={C.btnPrimaryText} />}
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <T style={{ fontFamily: fonts.bold, fontSize: 14 }}>{label}</T>
        {description && <T style={s.note}>{description}</T>}
      </View>
    </Pressable>
  );
}
export type CheckItemDetails = {
  id: string;
  name: string;
  short: string;
  counts?: string;
  amount?: string;
  mistake?: string;
};
/** A checklist line. The box ticks it; the words open what it is, how much to bring and a common mistake. */
export function CheckItem({
  item,
  checked,
  onToggle,
}: {
  item: CheckItemDetails;
  checked: boolean;
  onToggle: () => void;
}) {
  const { C, s } = useThemeStyles();
  const [open, setOpen] = React.useState(false);
  const details = (
    [
      ["What counts", item.counts],
      ["How much", item.amount],
      ["Common mistake", item.mistake],
    ] as const
  ).filter(([, text]) => text);
  const words = (
    <View style={{ flex: 1, gap: 2 }}>
      <T style={{ fontFamily: fonts.bold, fontSize: 16 }}>{item.name}</T>
      <T style={{ fontSize: 14, lineHeight: 20, color: C.muted }}>
        {item.short}
      </T>
    </View>
  );
  const Chevron = open ? ChevronUp : ChevronDown;
  return (
    <View
      style={[
        { borderBottomWidth: 1, borderBottomColor: C.line },
        checked && { backgroundColor: C.checkBg },
      ]}
    >
      <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityLabel={item.name}
          accessibilityState={{ checked }}
          aria-checked={checked}
          onPress={onToggle}
          style={{ minWidth: 48, minHeight: 52, padding: 12, paddingLeft: 4 }}
        >
          <View
            style={[
              s.check,
              checked && {
                backgroundColor: C.btnPrimaryBg,
                borderColor: C.btnPrimaryBg,
              },
            ]}
          >
            {checked && <Check size={16} color={C.btnPrimaryText} />}
          </View>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            details.length ? `About ${item.name}. ${item.short}` : undefined
          }
          accessibilityState={details.length ? { expanded: open } : undefined}
          aria-expanded={details.length ? open : undefined}
          // Lines with nothing more to say simply tick.
          onPress={details.length ? () => setOpen(!open) : onToggle}
          style={{
            flex: 1,
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            paddingVertical: 11,
            minHeight: 52,
          }}
        >
          {words}
          {details.length > 0 && <Chevron size={20} color={C.chevron} />}
        </Pressable>
      </View>
      {open && (
        <View style={{ paddingLeft: 48, paddingRight: 4, paddingBottom: 14 }}>
          {details.map(([label, text]) => (
            <View key={label} style={{ marginBottom: 10 }}>
              <T style={{ fontFamily: fonts.bold, fontSize: 13 }}>{label}</T>
              <T>{text}</T>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}
export function Chip({
  label,
  selected,
  onPress,
  tight = false,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  /** Narrower padding, for a row of choices that should fit one line. */
  tight?: boolean;
}) {
  const { C, s } = useThemeStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      aria-selected={selected}
      onPress={onPress}
      style={[
        s.chip,
        tight && { paddingHorizontal: 12 },
        selected && {
          backgroundColor: C.chipSelectedBg,
          borderColor: C.chipSelectedBg,
        },
      ]}
    >
      <T
        style={{
          fontFamily: fonts.bold,
          fontSize: 13,
          color: selected ? C.chipSelectedText : C.chipText,
        }}
      >
        {label}
      </T>
    </Pressable>
  );
}
export function Field({
  label,
  hint,
  ...props
}: TextInputProps & { label: string; hint?: string }) {
  const { C, s } = useThemeStyles();
  return (
    <View style={{ gap: 6, marginBottom: 15 }}>
      <T style={{ fontFamily: fonts.bold, fontSize: 13, color: C.fieldLabel }}>
        {label}
      </T>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={C.inputPlaceholder}
        {...props}
        style={[
          s.input,
          props.multiline && { minHeight: 100, textAlignVertical: "top" },
          props.style,
        ]}
      />
      {hint && <Note>{hint}</Note>}
    </View>
  );
}
export function Screen({
  title,
  subtitle,
  back = false,
  children,
}: {
  title: string;
  subtitle?: string;
  back?: boolean;
  children: React.ReactNode;
}) {
  const { C, s } = useThemeStyles();
  const { navigate } = useApp();
  const insets = useSafeAreaInsets();
  const padLeft = Math.max(insets.left, 20);
  const padRight = Math.max(insets.right, 20);
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={{ flex: 1 }}
    >
      <View
        style={[
          s.header,
          {
            paddingTop: Math.max(insets.top, 14) + 6,
            paddingLeft: padLeft,
            paddingRight: padRight,
          },
        ]}
      >
        {back && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={() =>
              navigate(() =>
                router.canGoBack() ? router.back() : router.replace("/"),
              )
            }
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
              minHeight: 44,
              marginBottom: -4,
              alignSelf: "flex-start",
            }}
          >
            <ArrowLeft size={18} color={C.headerText} />
            <T
              style={{
                color: C.headerText,
                fontFamily: fonts.bold,
                fontSize: 14,
              }}
            >
              Back
            </T>
          </Pressable>
        )}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            marginRight: -8,
          }}
        >
          <T accessibilityRole="header" style={[s.headerTitle, { flex: 1 }]}>
            {title}
          </T>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="About"
            onPress={() => navigate(() => router.navigate("/about"))}
            style={{
              minWidth: 44,
              minHeight: 44,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Info size={24} color={C.headerText} />
          </Pressable>
        </View>
        {subtitle && <T style={s.headerSub}>{subtitle}</T>}
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          s.content,
          { paddingLeft: padLeft, paddingRight: padRight },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
export const getStyles = (C: ThemeColors) =>
  StyleSheet.create({
    text: {
      fontFamily: fonts.body,
      fontSize: 15,
      lineHeight: 23,
      color: C.ink,
    },
    heading: {
      fontFamily: fonts.display,
      fontSize: 24,
      lineHeight: 30,
      color: C.heading,
      marginBottom: 7,
    },
    kicker: {
      fontFamily: fonts.display,
      fontSize: 17,
      lineHeight: 23,
      color: C.kicker,
      marginTop: 22,
      marginBottom: 10,
    },
    note: { fontSize: 12.5, lineHeight: 19, color: C.muted },
    card: {
      backgroundColor: C.cardBg,
      borderWidth: 1,
      borderColor: C.line,
      borderRadius: 10,
      borderCurve: "continuous",
      padding: 16,
      marginBottom: 14,
    },
    callout: {
      backgroundColor: C.amber,
      borderWidth: 1,
      borderColor: C.calloutBorder,
      borderRadius: 10,
      borderCurve: "continuous",
      padding: 14,
      marginBottom: 16,
    },
    critical: { backgroundColor: C.criticalBg, borderColor: C.criticalBorder },
    calloutTitle: {
      fontFamily: fonts.display,
      fontSize: 20,
      lineHeight: 26,
      color: C.calloutTitle,
      marginBottom: 4,
    },
    button: {
      minHeight: 48,
      borderWidth: 1,
      borderColor: "transparent",
      borderRadius: 10,
      borderCurve: "continuous",
      padding: 15,
      backgroundColor: C.btnPrimaryBg,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 9,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 16,
      borderBottomWidth: 1,
      borderBottomColor: C.line,
      minHeight: 64,
    },
    iconBox: {
      width: 36,
      height: 36,
      borderRadius: 9,
      borderCurve: "continuous",
      backgroundColor: C.stone,
      alignItems: "center",
      justifyContent: "center",
    },
    checkRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      paddingVertical: 14,
      paddingHorizontal: 4,
      gap: 12,
      borderBottomWidth: 1,
      borderBottomColor: C.line,
      minHeight: 52,
    },
    check: {
      width: 23,
      height: 23,
      borderWidth: 1.5,
      borderColor: C.checkBorder,
      borderRadius: 5,
      borderCurve: "continuous",
      justifyContent: "center",
      alignItems: "center",
      marginTop: 1,
    },
    chip: {
      minHeight: 44,
      paddingVertical: 10,
      paddingHorizontal: 16,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: C.line,
      backgroundColor: C.cardBg,
      justifyContent: "center",
    },
    input: {
      fontFamily: fonts.body,
      fontSize: 15,
      color: C.ink,
      padding: 13,
      minHeight: 48,
      borderWidth: 1.5,
      borderColor: C.line,
      borderRadius: 6,
      borderCurve: "continuous",
      backgroundColor: C.cardBg,
    },
    header: {
      backgroundColor: C.headerBg,
      paddingHorizontal: 20,
      paddingBottom: 16,
    },
    headerTitle: {
      fontFamily: fonts.display,
      fontSize: 29,
      lineHeight: 35,
      color: C.headerText,
    },
    headerSub: {
      fontSize: 13,
      lineHeight: 20,
      color: C.headerSub,
      marginTop: 2,
    },
    content: { padding: 20, paddingBottom: 32 },
    flexRow: { flexDirection: "row", gap: 10 },
    wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  });
