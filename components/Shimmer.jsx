import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useState } from "react";
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from "react-native";
import { useAppTheme } from "../lib/theme";

export function ShimmerBlock({ style }) {
  const { colors, isDark } = useAppTheme();
  const [width, setWidth] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(true);
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (mounted) setReducedMotion(enabled);
    });
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", setReducedMotion);
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (reducedMotion || !width) return;
    const animation = Animated.loop(
      Animated.timing(progress, {
        toValue: 1,
        duration: 1150,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    animation.start();
    return () => {
      animation.stop();
      progress.setValue(0);
    };
  }, [progress, reducedMotion, width]);

  const highlightWidth = width * 0.65;
  return (
    <View
      accessible={false}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={[styles.block, { backgroundColor: colors.surfaceMuted }, style]}
    >
      {!reducedMotion && width > 0 && (
        <Animated.View
          style={[
            styles.highlight,
            {
              width: highlightWidth,
              transform: [{
                translateX: progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-highlightWidth, width],
                }),
              }],
            },
          ]}
        >
          <LinearGradient
            colors={["transparent", isDark ? "rgba(245,216,132,0.18)" : "rgba(255,255,255,0.85)", "transparent"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.gradient}
          />
        </Animated.View>
      )}
    </View>
  );
}

export function LoadingSkeleton() {
  const { colors } = useAppTheme();
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.rows}>
      {Array.from({ length: 3 }, (_, index) => (
        <View key={index} style={[styles.row, { borderColor: colors.border, backgroundColor: colors.surface }]}>
          <ShimmerBlock style={styles.thumbnail} />
          <View style={styles.lines}>
            <ShimmerBlock style={styles.longLine} />
            <ShimmerBlock style={styles.shortLine} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { overflow: "hidden", borderRadius: 8 },
  highlight: { position: "absolute", top: 0, bottom: 0, left: 0 },
  gradient: { flex: 1 },
  rows: { width: "100%", gap: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 14, padding: 14, borderWidth: 1, borderRadius: 16 },
  thumbnail: { width: 48, height: 48, borderRadius: 12 },
  lines: { flex: 1, gap: 9 },
  longLine: { width: "76%", height: 13 },
  shortLine: { width: "48%", height: 10 },
});
