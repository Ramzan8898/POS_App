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
  invoices: { label: "Orders", icon: "receipt-text-outline" },
  profile: { label: "Account", icon: "account-circle-outline" },
};

function TabIconButton({ meta, isFocused, onPress, onLongPress, activeLabel }) {
  const { colors } = useAppTheme();
  const [popAnim] = useState(() => new Animated.Value(isFocused ? 1 : 0));

  useEffect(() => {
    const animation = Animated.spring(popAnim, {
      toValue: isFocused ? 1 : 0,
      speed: 20,
      bounciness: 5,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [isFocused, popAnim]);

  const scale = popAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] });
  const iconColor = isFocused ? "#0B1F44" : "#D7E1F1";

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: isFocused }}
      accessibilityLabel={activeLabel}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [styles.tabSlotBtn, pressed && { opacity: 0.7 }]}
    >
      <Animated.View style={[
        styles.iconDisc,
        isFocused && { overflow: "hidden" },
        { transform: [{ scale }] },
      ]}>
        {isFocused ? (
          <LinearGradient
            colors={[colors.champagne, colors.gold]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.activeFill}
          >
            <AppIcon name={meta.icon} size={25} color={iconColor} strokeWidth={2.2} />
          </LinearGradient>
        ) : (
          <AppIcon name={meta.icon} size={23} color={iconColor} strokeWidth={1.8} />
        )}
      </Animated.View>
    </Pressable>
  );
}

function PremiumTabBar({ state, descriptors, emitter, navigateToTab, navigation }) {
  const { colors, isDark } = useAppTheme();
  const insets = useSafeAreaInsets();

  return (
    <View pointerEvents="box-none" style={styles.wrapper}>
      <View style={[styles.dockShadow, {
        backgroundColor: colors.heroStart,
        paddingBottom: Math.max(insets.bottom, 8),
        shadowOpacity: isDark ? 0.45 : 0.22,
      }]}>
        <LinearGradient
          colors={[colors.heroStart, colors.heroEnd]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.dock}
        >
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
              const event = (emitter || navigation)?.emit?.({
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
            return (
              <TabIconButton
                key={route.key}
                meta={meta}
                isFocused={isFocused}
                onPress={onPress}
                onLongPress={() => (emitter || navigation)?.emit?.({ type: "tabLongPress", target: route.key })}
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
      <Tabs.Screen name="invoices" options={{ title: "Orders" }} />
      <Tabs.Screen name="profile" options={{ title: "Account" }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  wrapper: { position: "absolute", left: 0, right: 0, bottom: 0 },
  dockShadow: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    shadowColor: "#0A1D40",
    shadowOffset: { width: 0, height: -4 },
    shadowRadius: 12,
    elevation: 14,
  },
  dock: {
    height: 64,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
  },
  tabSlotBtn: { flex: 1, height: "100%", alignItems: "center", justifyContent: "center" },
  iconDisc: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  activeFill: { flex: 1, alignSelf: "stretch", alignItems: "center", justifyContent: "center" },
});
