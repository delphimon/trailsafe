import { Modal, Platform, Pressable, StyleSheet, View } from "react-native";
import { router, usePathname } from "expo-router";
import {
  Backpack,
  BookOpen,
  Compass,
  Siren,
  ClipboardList,
} from "./icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useApp } from "@/state/app";
import { Button, useThemeStyles, fonts, T } from "./ui";
export function BottomBar() {
  const { C } = useThemeStyles();
  const { navigate, openHelp } = useApp();
  const path = usePathname(),
    insets = useSafeAreaInsets();
  const tabs = [
    { label: "Prepare", path: "/prepare" as const, icon: ClipboardList },
    { label: "Plan", path: "/plans" as const, icon: Backpack },
    { label: "Help", path: "/emergency" as const, icon: Siren },
    { label: "Guide", path: "/guide" as const, icon: BookOpen },
    { label: "Tools", path: "/tools" as const, icon: Compass },
  ];
  const active =
    path.startsWith("/plans") ||
    path === "/profile" ||
    path.startsWith("/plan/")
      ? "/plans"
      : path.startsWith("/article")
        ? "/guide"
        : path.startsWith("/tools")
          ? "/tools"
          : path.startsWith("/emergency")
            ? "/emergency"
            : path === "/"
              ? "/prepare"
              : path;
  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: "row",
        backgroundColor: C.cardBg,
        borderTopWidth: 1,
        borderTopColor: C.line,
        paddingTop: 8,
        paddingBottom: Math.max(insets.bottom, 10),
        paddingLeft: Math.max(insets.left, 2),
        paddingRight: Math.max(insets.right, 2),
      }}
    >
      {tabs.map((tab) => {
        const selected = active === tab.path;
        const color = selected
          ? tab.path === "/emergency"
            ? C.orangeDark
            : C.green
          : C.muted;
        return (
          <Pressable
            key={tab.label}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected }}
            aria-selected={selected}
            onPress={() => {
              if (tab.path === "/emergency") return openHelp();
              // "/" already is Prepare; going there again would stack a copy.
              if (tab.path === "/prepare" && path === "/") return;
              navigate(() => router.navigate(tab.path));
            }}
            style={({ pressed }) => ({
              flex: 1,
              minHeight: 56,
              padding: 4,
              alignItems: "center",
              justifyContent: "center",
              gap: 3,
              opacity: pressed ? 0.6 : 1,
              borderRadius: 8,
              borderCurve: "continuous",
              backgroundColor: selected ? C.checkBg : "transparent",
            })}
          >
            <tab.icon
              size={24}
              color={tab.path === "/emergency" ? C.orangeDark : color}
            />
            <T
              style={{
                fontFamily: fonts.bold,
                fontSize: 12,
                lineHeight: 16,
                color,
              }}
            >
              {tab.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}
export function AppOverlays() {
  const { C } = useThemeStyles();
  const { dialog, setDialog, run, toast } = useApp();
  const cancel = () => {
    const action = dialog?.onCancel;
    setDialog(null);
    action?.();
  };
  return (
    <>
      {!!toast && (
        <View
          pointerEvents="none"
          style={[styles.toast, { backgroundColor: C.toastBg }]}
        >
          <T
            accessibilityLiveRegion="polite"
            style={{ color: C.toastText, fontSize: 13, textAlign: "center" }}
          >
            {toast}
          </T>
        </View>
      )}
      <Modal
        visible={!!dialog}
        transparent
        animationType="fade"
        onRequestClose={cancel}
      >
        <View style={styles.scrim}>
          <View
            accessibilityViewIsModal
            style={[styles.dialog, { backgroundColor: C.paper }]}
          >
            <T
              accessibilityRole="header"
              style={{
                fontFamily: fonts.display,
                fontSize: 27,
                lineHeight: 32,
                color: C.heading,
                marginBottom: 12,
              }}
            >
              {dialog?.title}
            </T>
            <T selectable style={{ marginBottom: 22 }}>
              {dialog?.message}
            </T>
            <View style={{ gap: 10 }}>
              {dialog?.onConfirm && (
                <Button
                  label={dialog.confirmLabel || "Continue"}
                  onPress={() => {
                    const action = dialog.onConfirm;
                    setDialog(null);
                    if (action) void run(async () => action());
                  }}
                />
              )}
              <Button
                label={
                  dialog?.cancelLabel ||
                  (dialog?.onConfirm ? "Cancel" : "Got it")
                }
                variant={dialog?.onConfirm ? "outline" : "primary"}
                onPress={cancel}
              />
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}
const styles = StyleSheet.create({
  toast: {
    position: "absolute",
    bottom: 100,
    left: 24,
    right: 24,
    borderRadius: 20,
    borderCurve: "continuous",
    padding: 13,
    zIndex: 20,
  },
  scrim: {
    flex: 1,
    backgroundColor: "rgba(8,20,13,.6)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  dialog: {
    width: "100%",
    maxWidth: 460,
    padding: 24,
    borderRadius: 16,
    borderCurve: "continuous",
    maxHeight: "90%",
    ...Platform.select({ web: { overflow: "auto" as "scroll" } }),
  },
});
