import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useState } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { useAppTheme } from "../lib/theme";
import AppIcon from "./AppIcon";

export default function Cards({ title, icon, count = 0, progress = 50 }) {
  const { colors, shadow } = useAppTheme();
  const [barAnim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(barAnim, {
      toValue: Math.max(0, Math.min(100, progress)),
      duration: 900,
      useNativeDriver: false,
    }).start();
  }, [progress, barAnim]);

  const animatedBarWidth = barAnim.interpolate({
    inputRange: [0, 100],
    outputRange: ["0%", "100%"],
  });

  return (
    <LinearGradient
      colors={[colors.heroStart, colors.heroMid]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.card, shadow.md]}
    >
      <View style={styles.iconBox}>
        <AppIcon name={icon} size={24} color={colors.champagne} />
      </View>

      <View style={styles.rightSection}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.count}>{count}</Text>

        <View style={styles.progressBg}>
          <Animated.View style={[styles.progressFill, { width: animatedBarWidth, backgroundColor: colors.champagne }]} />
        </View>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 20,
    padding: 18,
    marginVertical: 6,
    marginHorizontal: 14,
  },
  iconBox: {
    width: 52,
    height: 52,
    backgroundColor: "rgba(245,216,132,0.15)",
    borderWidth: 1,
    borderColor: "rgba(245,216,132,0.28)",
    borderRadius: 15,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 14,
  },
  rightSection: { flex: 1 },
  title: { fontSize: 13, fontWeight: "700", color: "#C7D4E8", letterSpacing: 0.2 },
  count: { fontSize: 24, fontWeight: "800", marginVertical: 3, color: "#FFFFFF", fontVariant: ["tabular-nums"] },
  progressBg: {
    width: "100%",
    height: 6,
    borderRadius: 4,
    backgroundColor: "rgba(255,255,255,0.14)",
    overflow: "hidden",
    marginTop: 4,
  },
  progressFill: { height: "100%", borderRadius: 4 },
});
