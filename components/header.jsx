import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Sidebar from "../components/sidebar";
import { useAppTheme } from "../lib/theme";
import AppIcon from "./AppIcon";

export default function Header({
  title = "Dashboard",
  subtitle,
  showBack = false,
  onBack,
  rightAction,
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, shadow } = useAppTheme();

  return (
    <>
      <View
        style={[
          styles.container,
          {
            paddingTop: Math.max(insets.top, 12) + 8,
            backgroundColor: colors.canvas,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <View style={styles.bar}>
          <Pressable
            onPress={() => (showBack ? (onBack ? onBack() : router.back()) : setOpen(true))}
            hitSlop={8}
            style={({ pressed }) => [
              styles.iconBtn,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
              shadow.sm,
              pressed && { opacity: 0.78, transform: [{ scale: 0.96 }] },
            ]}
          >
            <AppIcon
              name={showBack ? "arrow-left" : "menu"}
              size={20}
              color={colors.text}
            />
          </Pressable>

          <View style={styles.titleWrap} pointerEvents="none">
            <Text numberOfLines={1} style={[styles.pageTitle, { color: colors.text }]}>
              {title}
            </Text>
            {subtitle ? (
              <Text numberOfLines={1} style={[styles.subtitle, { color: colors.muted }]}>
                {subtitle}
              </Text>
            ) : null}
          </View>

          <View style={styles.rightSlot}>{rightAction || null}</View>
        </View>
      </View>

      {!showBack && <Sidebar isOpen={open} onClose={() => setOpen(false)} />}
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 44,
  },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  titleWrap: {
    flex: 1,
    alignItems: "center",
    paddingHorizontal: 12,
  },
  pageTitle: {
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 11,
    fontWeight: "600",
    marginTop: 1,
  },
  rightSlot: {
    minWidth: 42,
    alignItems: "flex-end",
    justifyContent: "center",
  },
});
