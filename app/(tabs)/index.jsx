import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import CountRing from "../../components/CountRing";
import AppIcon from "../../components/AppIcon";
import BrandEmblem from "../../components/BrandEmblem";
import Sidebar from "../../components/sidebar";
import { Avatar, SectionHeader } from "../../components/ui";
import { API_ROOT } from "../../lib/config.js";
import { cloudList, subscribeCloudChanges } from "../../lib/cloud-data";
import { firebaseConfigured } from "../../lib/firebase";
import { loadCompany, subscribeCompany } from "../../lib/company-settings";
import { useAppTheme } from "../../lib/theme";
import { urduFontStyle } from "../../lib/urdu-font";

const endpoints = ["products", "orders", "customers", "employees"];
const countItems = (payload, name) => {
  if (Array.isArray(payload)) return payload.length;
  const keys = [name, name[0].toUpperCase() + name.slice(1), "data", "items"];
  for (const key of keys) if (Array.isArray(payload?.[key])) return payload[key].length;
  return null;
};

function countShares(values) {
  if (values.some(value => value === null)) return values.map(() => null);
  const total = values.reduce((sum, value) => sum + value, 0);
  if (!total) return values.map(() => 0);
  const exact = values.map(value => value * 100 / total);
  const shares = exact.map(Math.floor);
  const remainderOrder = exact.map((value, index) => ({ index, fraction: value - shares[index] }))
    .sort((a, b) => b.fraction - a.fraction || a.index - b.index);
  const remaining = 100 - shares.reduce((sum, value) => sum + value, 0);
  for (let i = 0; i < remaining; i++) shares[remainderOrder[i].index]++;
  return shares;
}

export default function Dashboard() {
  const router = useRouter();
  const { colors, isDark, shadow } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [user, setUser] = useState(null);
  const [company, setCompany] = useState(null);
  const [failedLogo, setFailedLogo] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [counts, setCounts] = useState({
    products: null,
    orders: null,
    customers: null,
    employees: null,
  });
  const [refreshing, setRefreshing] = useState(false);
  const [connected, setConnected] = useState(null);

  const load = useCallback(async () => {
    const rawUser = await AsyncStorage.getItem("user");
    if (rawUser) {
      try {
        setUser(JSON.parse(rawUser));
      } catch {}
    }
    const token = await AsyncStorage.getItem("token");
    if (!token) return;
    const results = await Promise.allSettled(
      endpoints.map(async (endpoint) => {
        if (firebaseConfigured) return cloudList(endpoint);
        const response = await fetch(`${API_ROOT}/${endpoint}`, {
          headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
        });
        if (!response.ok) throw new Error("Unable to load");
        return response.json();
      })
    );
    let success = false;
    const next = {};
    results.forEach((result, index) => {
      const key = endpoints[index];
      next[key] = result.status === "fulfilled" ? countItems(result.value, key) : null;
      if (result.status === "fulfilled") success = true;
    });
    setCounts(next);
    setConnected(success);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!firebaseConfigured) return;
    return subscribeCompany(setCompany, () => {});
  }, []);

  useEffect(() => {
    if (!firebaseConfigured) return;
    let disposed = false;
    let unsubscribe;
    subscribeCloudChanges(() => { if (!disposed) void load(); }, () => setConnected(false))
      .then(stop => { if (disposed) stop(); else unsubscribe = stop; })
      .catch(() => setConnected(false));
    return () => { disposed = true; unsubscribe?.(); };
  }, [load]);

  const refresh = async () => {
    setRefreshing(true);
    try {
      await Promise.allSettled([
        load(),
        ...(firebaseConfigured ? [loadCompany().then(setCompany)] : []),
      ]);
    } finally {
      setRefreshing(false);
    }
  };

  const companyName = company?.name?.trim() || "Wholesale Retail";
  const companyLogo = company?.logo?.trim();
  const companyDetails = [company?.industry?.trim(), company?.address?.trim()].filter(Boolean).join(" - ")
    || "Manage inventory, run fast POS billing, and track store receivables in real time.";

  const firstName =
    user?.name?.split(" ")[0] || user?.username?.split(" ")[0] || "there";
  const todayLabel = new Date().toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  const stats = [
    {
      label: "Products",
      sub: "In catalog",
      value: counts.products,
      icon: "package-variant",
      bg: colors.primarySoft,
      fg: isDark ? colors.goldStrong : colors.primary,
      path: "/products",
    },
    {
      label: "Orders",
      sub: "Recorded",
      value: counts.orders,
      icon: "receipt-text-outline",
      bg: colors.goldSoft,
      fg: colors.goldText,
      path: "/orders",
    },
    {
      label: "Customers",
      sub: "Active accounts",
      value: counts.customers,
      icon: "account-multiple-outline",
      bg: colors.infoSoft,
      fg: colors.info,
      path: "/customers",
    },
    {
      label: "Team",
      sub: "Staff members",
      value: counts.employees,
      icon: "account-hard-hat-outline",
      bg: colors.successSoft,
      fg: colors.success,
      path: "/employees",
    },
  ];
  const shares = countShares(stats.map(item => item.value));

  const shortcuts = [
    {
      title: "New Sale",
      detail: "Fast checkout & invoices",
      icon: "cart-plus",
      bg: colors.primarySoft,
      fg: isDark ? colors.goldStrong : colors.primary,
      path: "/(tabs)/pos",
    },
    {
      title: "Products",
      detail: "Stock levels & pricing",
      icon: "package-variant-closed",
      bg: colors.goldSoft,
      fg: colors.goldText,
      path: "/products",
    },
    {
      title: "Customers",
      detail: "Profiles & udhaar balances",
      icon: "account-group-outline",
      bg: colors.infoSoft,
      fg: colors.info,
      path: "/customers",
    },
    {
      title: "Sales History",
      detail: "View receipts & status",
      icon: "receipt-text-outline",
      bg: colors.successSoft,
      fg: colors.success,
      path: "/orders",
    },
  ];

  const ops = [
    { title: "Suppliers", icon: "truck-outline", path: "/suppliers", bg: colors.primarySoft, fg: isDark ? colors.goldStrong : colors.primary },
    { title: "Attendance", icon: "calendar-check", path: "/attendence", bg: colors.successSoft, fg: colors.success },
    { title: "Salary", icon: "cash-multiple", path: "/salary", bg: colors.goldSoft, fg: colors.goldText },
    { title: "Roles", icon: "shield-check-outline", path: "/roles", bg: colors.infoSoft, fg: colors.info },
    { title: "Users", icon: "account-circle-outline", path: "/users", bg: colors.primarySoft, fg: isDark ? colors.goldStrong : colors.primary },
    { title: "Backup", icon: "cloud-upload-outline", path: "/databasebackup", bg: colors.warningSoft, fg: colors.warning },
  ];

  const statusColor =
    connected === false ? colors.danger : connected ? "#4ADE80" : colors.champagne;
  const statusLabel =
    connected === false
      ? "Server offline"
      : connected
      ? "Live"
      : "Connecting...";

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas }]} edges={["top"]}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + 98 },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {/* Top Bar */}
        <View style={styles.topbar}>
          <Pressable
            onPress={() => setSidebarOpen(true)}
            hitSlop={8}
            accessibilityLabel="Open navigation menu"
            style={({ pressed }) => [
              styles.menuBtn,
              shadow.sm,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
              pressed && styles.pressed,
            ]}
          >
            <AppIcon name="menu" size={20} color={colors.text} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={[styles.overline, { color: colors.goldText }]}>
              {todayLabel.toUpperCase()}
            </Text>
            <Text style={[styles.greeting, { color: colors.text }]}>
              Good day, {firstName}
            </Text>
          </View>
          <Pressable
            onPress={() => router.push("/(tabs)/profile")}
            style={({ pressed }) => [pressed && styles.pressed]}
          >
            <Avatar uri={user?.photo} name={user?.name || firstName} size={46} rounded={15} ring />
          </Pressable>
        </View>

        {/* Executive Hero Card */}
        <LinearGradient
          colors={[colors.heroStart, colors.heroMid, colors.heroEnd]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.hero, shadow.lg]}
        >
          <View style={styles.heroOrb1} />
          <View style={styles.heroOrb2} />

          <View style={styles.heroTop}>
            <View style={styles.heroBrand}>
              <View style={styles.emblemWrap}>
                {companyLogo && failedLogo !== companyLogo ? (
                  <Image
                    source={{ uri: companyLogo }}
                    style={styles.companyLogo}
                    resizeMode="contain"
                    accessibilityLabel={`${companyName} logo`}
                    onError={() => setFailedLogo(companyLogo)}
                  />
                ) : <BrandEmblem size={30} />}
              </View>
              <View style={styles.heroBrandText}>
                {/* <Text style={styles.heroLabel}>ACTIVE STORE</Text> */}
                <Text style={[styles.heroTitle, urduFontStyle(companyName, 18)]}>{companyName}</Text>
              </View>
            </View>
            <Pressable
              onPress={refresh}
              hitSlop={10}
              style={({ pressed }) => [styles.refreshBtn, pressed && { opacity: 0.7 }]}
            >
              <AppIcon name="refresh" size={17} color="#E6EEF9" />
            </Pressable>
          </View>

          <Text style={[styles.heroCopy, urduFontStyle(companyDetails, 13)]}>{companyDetails}</Text>

          <View style={styles.heroBottom}>
            <View style={styles.statusPill}>
              <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
              <Text style={styles.statusText}>{statusLabel}</Text>
            </View>

            <Pressable
              onPress={() => router.push("/(tabs)/pos")}
              style={({ pressed }) => [styles.heroCta, pressed && { opacity: 0.86 }]}
            >
              <Text style={styles.heroCtaText}>Start Sale</Text>
              <AppIcon name="arrow-right" size={15} color="#0B1F44" strokeWidth={2.4} />
            </Pressable>
          </View>
        </LinearGradient>

        {/* KPI Grid */}
        <SectionHeader title="Business Overview" />
        <View style={styles.statsGrid}>
          {stats.map((item, index) => (
            <Pressable
              key={item.label}
              onPress={() => router.push(item.path)}
              accessibilityRole="button"
              accessibilityLabel={`${item.label}, ${item.value === null ? "count unavailable" : item.value.toLocaleString()}, ${shares[index] === null ? "share unavailable" : `${shares[index]} percent of total`}`}
              style={({ pressed }) => [
                styles.statCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
                pressed && styles.pressed,
              ]}
            >
              <CountRing
                value={item.value}
                percent={shares[index]}
                color={(isDark ? ["#87A9E8", "#F5D884", "#5F8BC8", "#CDA04D"] : [colors.primary, colors.gold, "#537CB8", "#99691E"])[index]}
                track={colors.border}
                textColor={colors.text}
                mutedColor={colors.textSecondary}
                label={item.label}
              />
            </Pressable>
          ))}
        </View>

        {/* Quick Access */}
        <SectionHeader title="Quick access"/>
        <View style={styles.shortcutList}>
          {shortcuts.map((item) => (
            <Pressable
              key={item.title}
              onPress={() => router.push(item.path)}
              style={({ pressed }) => [
                styles.shortcutCard,
                shadow.sm,
                { backgroundColor: colors.surface, borderColor: colors.border },
                pressed && styles.pressed,
              ]}
            >
              <View style={[styles.shortcutIcon, { backgroundColor: item.bg }]}>
                <AppIcon name={item.icon} size={20} color={item.fg} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.shortcutTitle, { color: colors.text }]}>{item.title}</Text>
                <Text style={[styles.shortcutDetail, { color: colors.textSecondary }]}>
                  {item.detail}
                </Text>
              </View>
              <View style={[styles.chevronPill, { backgroundColor: colors.surfaceAlt }]}>
                <AppIcon name="chevron-right" size={16} color={colors.textSecondary} />
              </View>
            </Pressable>
          ))}
        </View>

        {/* Operations Grid */}
        <SectionHeader
          title="Operations & admin"
          actionLabel="View all"
          onAction={() => router.push("/(tabs)/profile")}
        />
        <View
          style={[
            styles.opsContainer,
            shadow.sm,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          {ops.map((item) => (
            <Pressable
              key={item.title}
              onPress={() => router.push(item.path)}
              style={({ pressed }) => [styles.opsTile, pressed && styles.pressed]}
            >
              <View style={[styles.opsIcon, { backgroundColor: item.bg }]}>
                <AppIcon name={item.icon} size={20} color={item.fg} />
              </View>
              <Text numberOfLines={1} style={[styles.opsLabel, { color: colors.text }]}>
                {item.title}
              </Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { paddingHorizontal: 18, paddingTop: 10 },
  topbar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 18,
  },
  menuBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  overline: { fontSize: 10, fontWeight: "800", letterSpacing: 1.5 },
  greeting: { fontSize: 25, fontWeight: "800", letterSpacing: -0.6, marginTop: 3 },
  hero: {
    borderRadius: 24,
    padding: 20,
    marginBottom: 24,
    overflow: "hidden",
    position: "relative",
  },
  heroOrb1: {
    position: "absolute",
    width: 170,
    height: 170,
    borderRadius: 85,
    right: -45,
    top: -60,
    backgroundColor: "rgba(245,216,132,0.13)",
  },
  heroOrb2: {
    position: "absolute",
    width: 120,
    height: 120,
    borderRadius: 60,
    left: -40,
    bottom: -55,
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  heroTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  heroBrand: { flex: 1, flexDirection: "row", alignItems: "center", gap: 11, marginRight: 10 },
  heroBrandText: { flex: 1, minWidth: 0 },
  companyLogo: { width: 34, height: 34, borderRadius: 9 },
  emblemWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.96)",
    borderWidth: 1,
    borderColor: "rgba(245,216,132,0.45)",
    alignItems: "center",
    justifyContent: "center",
  },
  heroLabel: { color: "#F5D884", fontSize: 9, fontWeight: "800", letterSpacing: 1.4 },
  heroTitle: { color: "#FFFFFF", fontSize: 24, fontWeight: "800", marginTop: 2, letterSpacing: -0.3 },
  refreshBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  heroCopy: {
    color: "#C7D4E8",
    fontSize: 12.5,
    lineHeight: 18.5,
    marginTop: 15,
    maxWidth: 290,
  },
  heroBottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.12)",
  },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.09)",
  },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  statusText: { color: "#E6EEF9", fontSize: 11, fontWeight: "700" },
  heroCta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#F5D884",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  heroCtaText: { color: "#0B1F44", fontSize: 12, fontWeight: "800" },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 12,
    marginBottom: 24,
  },
  statCard: {
    width: "48.2%",
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 4,
    paddingVertical: 12,
    alignItems: "center",
  },
  ringWrap: { width: 124, height: 124, justifyContent: "center", alignItems: "center" },
  ringCenter: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 13,
  },
  statValue: {
    fontSize: 24,
    fontWeight: "800",
    letterSpacing: -0.6,
    fontVariant: ["tabular-nums"],
  },
  statLabel: { fontSize: 13, fontWeight: "700", marginTop: 2 },
  shortcutList: { gap: 10, marginBottom: 24 },
  shortcutCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 13,
    borderRadius: 16,
    borderWidth: 1,
  },
  shortcutIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  shortcutTitle: { fontSize: 14, fontWeight: "700" },
  shortcutDetail: { fontSize: 11.5, marginTop: 2 },
  chevronPill: {
    width: 28,
    height: 28,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  opsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 6,
    rowGap: 14,
  },
  opsTile: {
    width: "33.33%",
    alignItems: "center",
    gap: 7,
  },
  opsIcon: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  opsLabel: { fontSize: 11.5, fontWeight: "700" },
  pressed: { opacity: 0.82, transform: [{ scale: 0.98 }] },
  footer: {
    textAlign: "center",
    fontSize: 9.5,
    fontWeight: "700",
    letterSpacing: 1.4,
    marginTop: 24,
  },
});
