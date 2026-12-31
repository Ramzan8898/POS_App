import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { Tabs } from "expo-router";
import { useEffect, useState } from "react";
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AppIcon from "../../components/AppIcon";
import { useAppTheme } from "../../lib/theme";

const TAB_CONFIG = {
  index: { label: "Home", icon: "view-dashboard-outline" },
  pos: { label: "Sale", icon: "cart-plus" },
  profile: { label: "Account", icon: "account-circle-outline" },
};

const DOCK_PADDING = 7;
const CIRCLE_SIZE = 52;
const HALO_PAD = 4;
const HALO_SIZE = CIRCLE_SIZE + HALO_PAD * 2;

function TabIconButton({ meta, isFocused, onPress, onLongPress, activeLabel }) {
  const [popAnim] = useState(() => new Animated.Value(isFocused ? 1 : 0));

  useEffect(() => {
    Animated.spring(popAnim, {
      toValue: isFocused ? 1 : 0,
      speed: 20,
      bounciness: isFocused ? 10 : 0,
      useNativeDriver: true,
    }).start();
  }, [isFocused, popAnim]);

  const scale = popAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.1] });
  const translateY = popAnim.interpolate({ inputRange: [0, 1], outputRange: [0, -0.5] });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={isFocused ? { selected: true } : {}}
      accessibilityLabel={activeLabel}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [
        styles.tabSlotBtn,
        pressed && !isFocused && { opacity: 0.65 },
      ]}
    >
      <Animated.View style={{ transform: [{ scale }, { translateY }] }}>
        <AppIcon
          name={meta.icon}
          size={23}
          color={isFocused ? "#091834" : "rgba(218,229,248,0.68)"}
          strokeWidth={isFocused ? 2.35 : 1.85}
        />
      </Animated.View>
    </Pressable>
  );
}

function PremiumTabBar({ state, descriptors, emitter, navigateToTab, navigation }) {
  const { isDark } = useAppTheme();
  const insets = useSafeAreaInsets();
  const bottomOffset = Math.max(insets.bottom, 12);

  const [dockWidth, setDockWidth] = useState(0);
  const [activeIndexAnim] = useState(() => new Animated.Value(state.index));

  useEffect(() => {
    Animated.spring(activeIndexAnim, {
      toValue: state.index,
      speed: 17,
      bounciness: 8,
      useNativeDriver: true,
    }).start();
  }, [state.index, activeIndexAnim]);

  const tabCount = state.routes.length;
  const innerWidth = Math.max(dockWidth - DOCK_PADDING * 2, 0);
  const slotWidth = innerWidth > 0 ? innerWidth / tabCount : 0;
  const haloOffset = slotWidth > 0 ? (slotWidth - HALO_SIZE) / 2 : 0;

  const translateX = activeIndexAnim.interpolate({
    inputRange: state.routes.map((_, i) => i),
    outputRange: state.routes.map((_, i) => i * slotWidth + haloOffset),
  });

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrapper, { bottom: bottomOffset }]}
    >
      <View
        onLayout={(e) => setDockWidth(e.nativeEvent.layout.width)}
        style={[
          styles.dockShadow,
          {
            shadowOpacity: isDark ? 0.58 : 0.34,
          },
        ]}
      >
        <LinearGradient
          colors={
            isDark
              ? ["#14274B", "#0C1A34", "#081225"]
              : ["#133266", "#0D244D", "#081733"]
          }
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[
            styles.dock,
            {
              borderColor: isDark
                ? "rgba(245,216,132,0.32)"
                : "rgba(245,216,132,0.28)",
            },
          ]}
        >
          {/* Subtle metallic top sheen highlight */}
          <LinearGradient
            colors={[
              "rgba(245,216,132,0)",
              "rgba(249,228,152,0.48)",
              "rgba(245,216,132,0)",
            ]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.topSheen}
          />

          {/* Sliding glowing metallic gold active circle */}
          {slotWidth > 0 && (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.haloWrap,
                { transform: [{ translateX }] },
              ]}
            >
              <View style={styles.haloRing}>
                <LinearGradient
                  colors={["#FCE8A6", "#EBC15D", "#C89738"]}
                  start={{ x: 0.15, y: 0 }}
                  end={{ x: 0.85, y: 1 }}
                  style={styles.goldCircle}
                >
                  {/* Glossy inner highlight dot/arc */}
                  <View style={styles.goldGloss} />
                </LinearGradient>
              </View>
            </Animated.View>
          )}

          {/* Equal-width icon-only tab buttons */}
          {state.routes.map((route, index) => {
            const { options } = descriptors[route.key];
            const isFocused = state.index === index;
            const meta = TAB_CONFIG[route.name] || {
              label: options.title || route.name,
              icon: "view-dashboard-outline",
            };

            const onPress = () => {
              if (Platform.OS !== "web") {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              }
              const eventEmitter = emitter || navigation;
              const event = eventEmitter?.emit?.({
                type: "tabPress",
                target: route.key,
                canPreventDefault: true,
              });
              if (!isFocused && !event?.defaultPrevented) {
                if (navigateToTab) {
                  navigateToTab(route.key);
                } else {
                  navigation?.navigate?.(route.name, route.params);
                }
              }
            };

            const onLongPress = () => {
              const eventEmitter = emitter || navigation;
              eventEmitter?.emit?.({
                type: "tabLongPress",
                target: route.key,
              });
            };

            return (
              <TabIconButton
                key={route.key}
                meta={meta}
                isFocused={isFocused}
                onPress={onPress}
                onLongPress={onLongPress}
                activeLabel={options.tabBarAccessibilityLabel || meta.label}
              />
            );
          })}
        </LinearGradient>
      </View>
    </View>
  );
}

export default function TabLayout() {
  return (
    <Tabs
      tabBar={(props) => <PremiumTabBar {...props} />}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Home" }} />
      <Tabs.Screen name="pos" options={{ title: "Sale" }} />
      <Tabs.Screen name="profile" options={{ title: "Account" }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: "absolute",
    left: 18,
    right: 18,
  },
  dockShadow: {
    width: "100%",
    borderRadius: 999,
    shadowColor: "#040B1A",
    shadowOffset: { width: 0, height: 14 },
    shadowRadius: 26,
    elevation: 20,
  },
  dock: {
    width: "100%",
    height: CIRCLE_SIZE + DOCK_PADDING * 2,
    borderRadius: 999,
    borderWidth: 1,
    padding: DOCK_PADDING,
    flexDirection: "row",
    alignItems: "center",
    position: "relative",
    overflow: "hidden",
  },
  topSheen: {
    position: "absolute",
    top: 0,
    left: 36,
    right: 36,
    height: 1.5,
  },
  haloWrap: {
    position: "absolute",
    top: (CIRCLE_SIZE + DOCK_PADDING * 2 - HALO_SIZE) / 2,
    left: DOCK_PADDING,
    width: HALO_SIZE,
    height: HALO_SIZE,
  },
  haloRing: {
    flex: 1,
    padding: HALO_PAD,
    borderRadius: HALO_SIZE / 2,
    backgroundColor: "rgba(245,216,132,0.16)",
    borderWidth: 1,
    borderColor: "rgba(245,216,132,0.34)",
  },
  goldCircle: {
    flex: 1,
    borderRadius: CIRCLE_SIZE / 2,
    overflow: "hidden",
    shadowColor: "#F5D884",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.45,
    shadowRadius: 12,
    elevation: 8,
  },
  goldGloss: {
    position: "absolute",
    top: 2,
    left: 10,
    right: 10,
    height: 10,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.28)",
  },
  tabSlotBtn: {
    flex: 1,
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
  },
});
