import { StyleSheet, View } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from "react-native-svg";

export function FormWaves({ colors, compact = false }) {
  return (
    <View pointerEvents="none" style={[styles.background, compact && styles.compact]}>
      <Svg width="100%" height="100%" viewBox="0 0 400 800" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="blueWash" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor={colors.heroStart} />
            <Stop offset="100%" stopColor={colors.heroEnd} />
          </LinearGradient>
          <LinearGradient id="goldWash" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor={colors.champagne} />
            <Stop offset="55%" stopColor={colors.gold} />
            <Stop offset="100%" stopColor={colors.goldStrong} />
          </LinearGradient>
        </Defs>
        <Circle cx="-36" cy="28" r="169" fill={colors.heroMid} />
        <Path d="M0 123 C64 156 102 117 165 64 S300 7 400 50 L400 0 L0 0 Z" fill="url(#blueWash)" />
        <Circle cx="421" cy="740" r="155" fill="url(#goldWash)" />
        <Path d="M0 727 C86 681 128 769 228 735 S352 652 400 665 L400 800 L0 800 Z" fill="url(#blueWash)" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  compact: { opacity: 0.16 },
  background: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, overflow: "hidden" },
});
