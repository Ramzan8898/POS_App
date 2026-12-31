import AsyncStorage from "@react-native-async-storage/async-storage";
import { cloudUpdateOwnProfile } from "../../lib/cloud-data";
import { signOut } from "firebase/auth";
import { firebaseAuth, firebaseConfigured } from "../../lib/firebase";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import AppIcon from "../../components/AppIcon";
import EditProfileModal from "../../components/EditProfileModal";
import Sidebar from "../../components/sidebar";
import { Avatar, LoadingState, SectionHeader, StatusBadge } from "../../components/ui";
import { API_ROOT } from "../../lib/config.js";
import { useAppTheme } from "../../lib/theme";

export default function AccountScreen() {
  const router = useRouter();
  const { colors, preference, setPreference, isDark, shadow } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [user, setUser] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [loading, setLoading] = useState(true);
  const [signingOut, setSigningOut] = useState(false);
  const [logoutVisible, setLogoutVisible] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem("user")
      .then((value) => {
        if (value) {
          try {
            setUser(JSON.parse(value));
          } catch {}
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const updateProfile = async (updated) => {
    try {
      if (firebaseConfigured) {
        const nextSession = await cloudUpdateOwnProfile({
          id: user?.id,
          name: updated.name,
          username: updated.username,
        });
        setUser(nextSession);
        await AsyncStorage.multiSet([
          ["user", JSON.stringify(nextSession)],
          ["cloud-session", JSON.stringify(nextSession)],
        ]);
        return true;
      }
      const token = await AsyncStorage.getItem("token");
      const form = new FormData();
      form.append("method", "POST");
      form.append("name", updated.name);
      form.append("username", updated.username);
      form.append("email", updated.email);
      if (updated.photo && !updated.photo.startsWith("http")) {
        form.append("photo", {
          uri: updated.photo,
          type: "image/jpeg",
          name: `profile_${Date.now()}.jpg`,
        });
      }
      const response = await fetch(`${API_ROOT}/profile/update/${user.id}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
        body: form,
      });
      const data = await response.json();
      if (!response.ok || !data.success || !data.user) {
        throw new Error(data.message || "Profile could not be updated.");
      }
      setUser(data.user);
      await AsyncStorage.setItem("user", JSON.stringify(data.user));
      return true;
    } catch (error) {
      Alert.alert("Update failed", error.message || "Please check the server connection.");
      return false;
    }
  };

  const confirmLogout = async () => {
    setSigningOut(true);
    const token = await AsyncStorage.getItem("token");
    try {
      if (firebaseConfigured && firebaseAuth) await signOut(firebaseAuth);
      else if (token) {
        await fetch(`${API_ROOT}/profile/logout`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
        });
      }
    } catch {}
    await AsyncStorage.multiRemove(["token", "user", "cloud-session"]);
    router.replace("/login");
  };

  if (loading) return <LoadingState label="Loading account..." />;

  const name = user?.name || user?.username || "Business owner";

  const toolGroups = [
    {
      label: "Store operations",
      items: [
        { title: "Sales & invoices", sub: "Orders, receipts & status", icon: "receipt-text-outline", route: "/orders", bg: colors.goldSoft, fg: colors.goldText },
        { title: "Products catalog", sub: "Inventory & pricing", icon: "package-variant-closed", route: "/products", bg: colors.primarySoft, fg: isDark ? colors.goldStrong : colors.primary },
        { title: "Customers", sub: "Accounts & udhaar balances", icon: "account-multiple-outline", route: "/customers", bg: colors.infoSoft, fg: colors.info },
        { title: "Suppliers", sub: "Vendors & distributors", icon: "truck-outline", route: "/suppliers", bg: colors.surfaceAlt, fg: colors.textSecondary },
      ],
    },
    {
      label: "Team & administration",
      items: [
        { title: "Employees", sub: "Staff directory", icon: "account-group-outline", route: "/employees", bg: colors.primarySoft, fg: isDark ? colors.goldStrong : colors.primary },
        { title: "Attendance", sub: "Daily check-in status", icon: "calendar-check", route: "/attendence", bg: colors.successSoft, fg: colors.success },
        { title: "Salary & payroll", sub: "Payments & advances", icon: "cash-multiple", route: "/salary", bg: colors.goldSoft, fg: colors.goldText },
        { title: "Roles", sub: "Access levels", icon: "shield-check-outline", route: "/roles", bg: colors.infoSoft, fg: colors.info },
        { title: "Users", sub: "Login accounts", icon: "account-circle-outline", route: "/users", bg: colors.surfaceAlt, fg: colors.textSecondary },
        { title: "Database backup", sub: "Snapshots & restore", icon: "cloud-upload-outline", route: "/databasebackup", bg: colors.warningSoft, fg: colors.warning },
      ],
    },
  ];

  const themeChoices = [
    { id: "light", label: "Light", icon: "white-balance-sunny" },
    { id: "dark", label: "Dark", icon: "moon-waning-crescent" },
    { id: "system", label: "System", icon: "cellphone-cog" },
  ];

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas }]} edges={["top"]}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + 98 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topRow}>
          <Pressable
            onPress={() => setSidebarOpen(true)}
            hitSlop={8}
            accessibilityLabel="Open navigation menu"
            style={({ pressed }) => [
              styles.menuBtn,
              shadow.sm,
              { backgroundColor: colors.surface, borderColor: colors.border },
              pressed && styles.pressed,
            ]}
          >
            <AppIcon name="menu" size={20} color={colors.text} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={[styles.overline, { color: colors.goldText }]}>YOUR WORKSPACE</Text>
            <Text style={[styles.heading, { color: colors.text }]}>Account &amp; tools</Text>
          </View>
        </View>

        {/* Executive Profile Card */}
        <View
          style={[
            styles.profileCard,
            shadow.md,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <LinearGradient
            colors={[colors.heroStart, colors.heroMid]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.profileStrip}
          >
            <View style={styles.profileStripOrb} />
            <Text style={styles.stripLabel}>GEO MEDICAL STORE</Text>
            <StatusBadge
              label={(user?.role || "OWNER").toUpperCase()}
              tone="gold"
              compact
            />
          </LinearGradient>

          <View style={styles.profileBody}>
            <View style={styles.identity}>
              <Avatar uri={user?.photo} name={name} size={62} rounded={20} ring />
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={[styles.name, { color: colors.text }]}>
                  {name}
                </Text>
                <Text numberOfLines={1} style={[styles.email, { color: colors.textSecondary }]}>
                  {user?.email || "Owner account"}
                </Text>
              </View>
            </View>

            <Pressable
              onPress={() => setModalVisible(true)}
              style={({ pressed }) => [
                styles.editBtn,
                { backgroundColor: colors.primarySoft, borderColor: colors.border },
                pressed && styles.pressed,
              ]}
            >
              <AppIcon
                name="pencil-outline"
                size={16}
                color={isDark ? colors.goldStrong : colors.primary}
              />
              <Text
                style={[
                  styles.editBtnText,
                  { color: isDark ? colors.goldStrong : colors.primary },
                ]}
              >
                Edit profile details
              </Text>
              <AppIcon
                name="chevron-right"
                size={16}
                color={isDark ? colors.goldStrong : colors.primary}
              />
            </Pressable>
          </View>
        </View>

        {/* Appearance Picker */}
        <SectionHeader title="Appearance" meta="Theme mode" style={{ marginTop: 24 }} />
        <View
          style={[
            styles.themePicker,
            shadow.sm,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          {themeChoices.map((item) => {
            const active = preference === item.id;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => void setPreference(item.id)}
                style={[
                  styles.themeOption,
                  active && {
                    backgroundColor: isDark ? colors.goldSoft : colors.primary,
                  },
                ]}
              >
                <AppIcon
                  name={item.icon}
                  size={16}
                  color={
                    active
                      ? isDark
                        ? colors.goldStrong
                        : "#FFFFFF"
                      : colors.muted
                  }
                />
                <Text
                  style={[
                    styles.themeLabel,
                    {
                      color: active
                        ? isDark
                          ? colors.goldStrong
                          : "#FFFFFF"
                        : colors.textSecondary,
                    },
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Grouped Business Tools */}
        {toolGroups.map((group) => (
          <View key={group.label} style={{ marginTop: 24 }}>
            <SectionHeader title={group.label} />
            <View
              style={[
                styles.toolList,
                shadow.sm,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              {group.items.map((item, idx) => {
                const isLast = idx === group.items.length - 1;
                return (
                  <Pressable
                    key={item.title}
                    onPress={() => router.push(item.route)}
                    style={({ pressed }) => [
                      styles.toolRow,
                      !isLast && { borderBottomWidth: 1, borderBottomColor: colors.border },
                      pressed && { backgroundColor: colors.surfaceAlt },
                    ]}
                  >
                    <View style={[styles.toolIcon, { backgroundColor: item.bg }]}>
                      <AppIcon name={item.icon} size={18} color={item.fg} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.toolTitle, { color: colors.text }]}>{item.title}</Text>
                      <Text style={[styles.toolSub, { color: colors.muted }]}>{item.sub}</Text>
                    </View>
                    <AppIcon name="chevron-right" size={18} color={colors.muted} />
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}

        {/* Sign Out */}
        <Pressable
          onPress={() => setLogoutVisible(true)}
          disabled={signingOut}
          style={({ pressed }) => [
            styles.logout,
            {
              backgroundColor: colors.dangerSoft,
              borderColor: colors.dangerBorder,
            },
            pressed && styles.pressed,
          ]}
        >
          {signingOut ? (
            <ActivityIndicator color={colors.danger} />
          ) : (
            <>
              <AppIcon name="logout" size={18} color={colors.danger} />
              <Text style={[styles.logoutText, { color: colors.danger }]}>Sign out</Text>
            </>
          )}
        </Pressable>

        <Text style={[styles.footer, { color: colors.muted }]}>
          Wholesale Retail · Business Manager v1.0
        </Text>
      </ScrollView>

      <EditProfileModal
        visible={modalVisible}
        user={user}
        onClose={() => setModalVisible(false)}
        onSave={updateProfile}
      />

      {/* Logout Confirmation Sheet */}
      <Modal
        transparent
        visible={logoutVisible}
        animationType="fade"
        onRequestClose={() => setLogoutVisible(false)}
      >
        <View style={styles.sheetRoot}>
          <Pressable
            accessibilityLabel="Close sign out dialog"
            style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]}
            onPress={() => setLogoutVisible(false)}
          />
          <View
            style={[
              styles.logoutSheet,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                paddingBottom: Math.max(insets.bottom, 22) + 8,
              },
            ]}
          >
            <View style={[styles.sheetHandle, { backgroundColor: colors.muted }]} />
            <View style={[styles.logoutIcon, { backgroundColor: colors.dangerSoft }]}>
              <AppIcon name="logout" size={22} color={colors.danger} />
            </View>
            <Text style={[styles.sheetTitle, { color: colors.text }]}>
              Sign out of your account?
            </Text>
            <Text style={[styles.sheetCopy, { color: colors.textSecondary }]}>
              You will need to sign in again to access Wholesale Retail records.
            </Text>
            <View style={styles.sheetActions}>
              <Pressable
                style={[styles.sheetButton, { backgroundColor: colors.surfaceAlt }]}
                onPress={() => setLogoutVisible(false)}
              >
                <Text style={[styles.sheetCancel, { color: colors.text }]}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.sheetButton, { backgroundColor: colors.danger }]}
                onPress={confirmLogout}
                disabled={signingOut}
              >
                {signingOut ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.sheetConfirm}>Sign out</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { paddingHorizontal: 18, paddingTop: 14 },
  topRow: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 18 },
  menuBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  overline: { fontSize: 10, fontWeight: "800", letterSpacing: 1.5 },
  heading: { fontSize: 25, fontWeight: "800", letterSpacing: -0.6, marginTop: 2 },
  profileCard: { borderRadius: 22, borderWidth: 1, overflow: "hidden" },
  profileStrip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 13,
    overflow: "hidden",
    position: "relative",
  },
  profileStripOrb: {
    position: "absolute",
    width: 90,
    height: 90,
    borderRadius: 45,
    right: -20,
    top: -35,
    backgroundColor: "rgba(245,216,132,0.14)",
  },
  stripLabel: { color: "#E6EEF9", fontSize: 10, fontWeight: "800", letterSpacing: 1.3 },
  profileBody: { padding: 16 },
  identity: { flexDirection: "row", alignItems: "center", gap: 14 },
  name: { fontSize: 18, fontWeight: "800", letterSpacing: -0.3 },
  email: { fontSize: 12.5, marginTop: 3 },
  editBtn: {
    marginTop: 16,
    height: 44,
    borderRadius: 13,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    gap: 8,
  },
  editBtnText: { flex: 1, fontSize: 13, fontWeight: "700" },
  themePicker: {
    padding: 5,
    flexDirection: "row",
    gap: 5,
    borderRadius: 16,
    borderWidth: 1,
  },
  themeOption: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
  },
  themeLabel: { fontSize: 12, fontWeight: "700" },
  toolList: { borderRadius: 20, borderWidth: 1, overflow: "hidden" },
  toolRow: {
    minHeight: 62,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  toolIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  toolTitle: { fontSize: 14, fontWeight: "700" },
  toolSub: { fontSize: 11.5, marginTop: 1 },
  logout: {
    height: 52,
    marginTop: 22,
    borderRadius: 15,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  logoutText: { fontSize: 14, fontWeight: "700" },
  footer: { textAlign: "center", marginTop: 20, fontSize: 10, fontWeight: "600" },
  pressed: { opacity: 0.84, transform: [{ scale: 0.985 }] },
  sheetRoot: { flex: 1, justifyContent: "flex-end" },
  logoutSheet: {
    paddingHorizontal: 22,
    paddingTop: 12,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
  },
  sheetHandle: { width: 40, height: 4, borderRadius: 2, opacity: 0.35, alignSelf: "center", marginBottom: 18 },
  logoutIcon: { width: 50, height: 50, borderRadius: 16, alignItems: "center", justifyContent: "center", marginBottom: 14 },
  sheetTitle: { fontSize: 19, fontWeight: "800", letterSpacing: -0.3 },
  sheetCopy: { fontSize: 13, lineHeight: 19, marginTop: 6 },
  sheetActions: { flexDirection: "row", gap: 10, marginTop: 22 },
  sheetButton: { height: 48, flex: 1, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  sheetCancel: { fontSize: 14, fontWeight: "700" },
  sheetConfirm: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
});
