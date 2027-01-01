import AsyncStorage from "@react-native-async-storage/async-storage";
import { signOut } from "firebase/auth";
import { LinearGradient } from "expo-linear-gradient";
import { usePathname, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  Animated,
  Dimensions,
  Easing,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { API_ROOT } from "../lib/config.js";
import { firebaseAuth, firebaseConfigured } from "../lib/firebase";
import { useAppTheme } from "../lib/theme";
import AppIcon from "./AppIcon";
import BrandEmblem from "./BrandEmblem";
import { loadCompany } from "../lib/company-settings";

const { width } = Dimensions.get("window");
const DRAWER_WIDTH = Math.min(width * 0.8, 316);

const NAV_SECTIONS = [
  {
    label: "WORKSPACE",
    items: [
      { title: "Dashboard", icon: "view-dashboard-outline", route: "/(tabs)", match: "/" },
      { title: "Point of Sale", icon: "cart-plus", route: "/(tabs)/pos", match: "/pos" },
      { title: "Sales & Invoices", icon: "receipt-text-outline", route: "/orders", match: "/orders" },
    ],
  },
  {
    label: "CATALOG & PARTNERS",
    items: [
      { title: "Products", icon: "package-variant-closed", route: "/products", match: "/products" },
      { title: "Customers", icon: "account-multiple-outline", route: "/customers", match: "/customers" },
      { title: "Suppliers", icon: "truck-outline", route: "/suppliers", match: "/suppliers" },
    ],
  },
  {
    label: "TEAM & SYSTEM",
    items: [
      { title: "Employees", icon: "account-group-outline", route: "/employees", match: "/employees" },
      { title: "Attendance", icon: "calendar-check", route: "/attendence", match: "/attendence" },
      { title: "Salary", icon: "cash-multiple", route: "/salary", match: "/salary" },
      { title: "Roles", icon: "shield-check-outline", route: "/roles", match: "/roles" },
      { title: "Users", icon: "account-circle-outline", route: "/users", match: "/users" },
      { title: "Settings", icon: "cog-outline", route: "/settings", match: "/settings" },
      { title: "Backup", icon: "cloud-upload-outline", route: "/databasebackup", match: "/databasebackup" },
    ],
  },
];

export default function Sidebar({ isOpen, onClose }) {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();

  const [slideAnim] = useState(() => new Animated.Value(-DRAWER_WIDTH));
  const [fadeAnim] = useState(() => new Animated.Value(0));
  const [rendered, setRendered] = useState(isOpen);
  const [user, setUser] = useState(null);
  const [company, setCompany] = useState(null);

  useEffect(() => {
    if (isOpen) {
      if (firebaseConfigured) void loadCompany().then(setCompany).catch(() => {});
      const showTimer = setTimeout(() => setRendered(true), 0);
      AsyncStorage.getItem("user").then((raw) => {
        if (raw) {
          try {
            setUser(JSON.parse(raw));
          } catch {}
        }
      });
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 280,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 240,
          useNativeDriver: true,
        }),
      ]).start();
      return () => clearTimeout(showTimer);
    } else if (rendered) {
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: -DRAWER_WIDTH,
          duration: 220,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => { if (finished) setRendered(false); });
    }
  }, [isOpen, rendered, slideAnim, fadeAnim]);

  const navigate = (route) => {
    onClose();
    setTimeout(() => router.push(route), 90);
  };

  const logout = async () => {
    try {
      if (firebaseConfigured && firebaseAuth) {
        await signOut(firebaseAuth);
      } else {
        const token = await AsyncStorage.getItem("token");
        if (token) {
          await fetch(`${API_ROOT}/profile/logout`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
          });
        }
      }
    } catch {}
    await AsyncStorage.multiRemove(["token", "user", "cloud-session"]);
    onClose();
    router.replace("/login");
  };

  if (!rendered) return null;

  return (
    <Modal transparent visible={rendered} animationType="none" onRequestClose={onClose}>
      <View style={styles.root}>
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: "rgba(5,12,26,0.58)", opacity: fadeAnim },
          ]}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        </Animated.View>

        <Animated.View
          style={[
            styles.drawerWrap,
            {
              width: DRAWER_WIDTH,
              transform: [{ translateX: slideAnim }],
            },
          ]}
        >
          <LinearGradient
            colors={["#0A1C3E", "#0F2B5B", "#0B1E42"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 0.4, y: 1 }}
            style={[
              styles.drawer,
              {
                paddingTop: Math.max(insets.top, 20) + 14,
                paddingBottom: Math.max(insets.bottom, 16) + 10,
              },
            ]}
          >
            {/* Brand Header */}
            <View style={styles.brandRow}>
              <View style={styles.emblemBox}>
                {company?.logo ? <Image source={{ uri: company.logo }} style={{ width: 32, height: 32, resizeMode: "contain" }} /> : <BrandEmblem size={32} />}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.brandTitle} numberOfLines={1}>{company?.name || "Wholesale Retail"}</Text>
                <Text style={styles.brandSub}>{company?.industry || "BUSINESS SUITE"}</Text>
              </View>
              <Pressable onPress={onClose} hitSlop={10} style={styles.closeBtn}>
                <AppIcon name="close" size={18} color="#D8E2F2" />
              </Pressable>
            </View>

            {/* User Strip */}
            <View style={styles.userPill}>
              <View style={styles.userAvatar}>
                <Text style={styles.userInitial}>
                  {(user?.name || user?.username || "G").slice(0, 1).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={styles.userName}>
                  {user?.name || user?.username || "Store Manager"}
                </Text>
                <Text numberOfLines={1} style={styles.userRole}>
                  {user?.role || "Signed in"}
                </Text>
              </View>
            </View>

            {/* Navigation Groups */}
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.scrollContent}
            >
              {NAV_SECTIONS.map((section) => (
                <View key={section.label} style={styles.section}>
                  <Text style={styles.sectionLabel}>{section.label}</Text>
                  {section.items.map((item) => {
                    const active =
                      item.match === "/"
                        ? pathname === "/" || pathname === "/index"
                        : pathname?.startsWith(item.match);
                    return (
                      <Pressable
                        key={item.route}
                        onPress={() => navigate(item.route)}
                        style={({ pressed }) => [
                          styles.navRow,
                          active && styles.navRowActive,
                          pressed && { opacity: 0.78 },
                        ]}
                      >
                        {active && <View style={[styles.activeBar, { backgroundColor: colors.champagne }]} />}
                        <View style={[styles.navIconWrap, active && styles.navIconWrapActive]}>
                          <AppIcon
                            name={item.icon}
                            size={18}
                            color={active ? colors.champagne : "#B7C7E3"}
                          />
                        </View>
                        <Text
                          style={[
                            styles.navText,
                            active && { color: "#FFFFFF", fontWeight: "700" },
                          ]}
                        >
                          {item.title}
                        </Text>
                        {active && <AppIcon name="chevron-right" size={16} color={colors.champagne} />}
                      </Pressable>
                    );
                  })}
                </View>
              ))}
            </ScrollView>

            {/* Footer */}
            <View style={styles.footer}>
              <Pressable
                onPress={logout}
                style={({ pressed }) => [styles.logoutBtn, pressed && { opacity: 0.8 }]}
              >
                <AppIcon name="logout" size={18} color="#FCA5A5" />
                <Text numberOfLines={1} style={styles.logoutText}>
                  {user?.email || "Signed in"}
                </Text>
              </Pressable>
              <Text style={styles.version}>Wholesale Retail · v1.0</Text>
            </View>
          </LinearGradient>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    flexDirection: "row",
  },
  drawerWrap: {
    height: "100%",
    shadowColor: "#000",
    shadowOffset: { width: 10, height: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 24,
    elevation: 24,
  },
  drawer: {
    flex: 1,
    paddingHorizontal: 18,
    borderTopRightRadius: 28,
    borderBottomRightRadius: 28,
    overflow: "hidden",
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 18,
  },
  emblemBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.96)",
    borderWidth: 1,
    borderColor: "rgba(245,216,132,0.45)",
    alignItems: "center",
    justifyContent: "center",
  },
  brandTitle: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  brandSub: {
    color: "#F5D884",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.5,
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
  userPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    padding: 11,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.07)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.10)",
    marginBottom: 18,
  },
  userAvatar: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: "rgba(245,216,132,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  userInitial: {
    color: "#F5D884",
    fontSize: 15,
    fontWeight: "800",
  },
  userName: {
    color: "#F7FAFF",
    fontSize: 13,
    fontWeight: "700",
  },
  userRole: {
    color: "#A8BAD8",
    fontSize: 11,
    marginTop: 1,
  },
  scrollContent: {
    paddingBottom: 14,
  },
  section: {
    marginBottom: 14,
  },
  sectionLabel: {
    color: "rgba(183,199,227,0.62)",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.4,
    marginLeft: 10,
    marginBottom: 6,
  },
  navRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 13,
    marginBottom: 2,
    gap: 11,
    position: "relative",
  },
  navRowActive: {
    backgroundColor: "rgba(245,216,132,0.12)",
  },
  activeBar: {
    position: "absolute",
    left: 0,
    top: 8,
    bottom: 8,
    width: 3,
    borderRadius: 2,
  },
  navIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.06)",
    alignItems: "center",
    justifyContent: "center",
  },
  navIconWrapActive: {
    backgroundColor: "rgba(245,216,132,0.16)",
  },
  navText: {
    flex: 1,
    color: "#DDE6F5",
    fontSize: 14,
    fontWeight: "600",
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.10)",
    paddingTop: 14,
    gap: 10,
  },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start",
    gap: 8,
    minHeight: 46,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: "rgba(248,113,113,0.14)",
    borderWidth: 1,
    borderColor: "rgba(248,113,113,0.28)",
  },
  logoutText: {
    color: "#FCA5A5",
    fontSize: 14,
    fontWeight: "700",
    flex: 1,
  },
  version: {
    textAlign: "center",
    color: "rgba(183,199,227,0.5)",
    fontSize: 10,
    fontWeight: "600",
    letterSpacing: 0.5,
  },
});
