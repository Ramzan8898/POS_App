import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AppIcon from "../../components/AppIcon";
import BottomModal from "../../components/BottomModal";
import EditProfileModal from "../../components/EditProfileModal";
import Header from "../../components/header";
import InputField from "../../components/input";
import UserTable from "../../components/show";
import { LoadingState, PrimaryButton, SearchBar } from "../../components/ui";
import ViewUser from "../../components/ViewUser";
import {
  cloudCreateUser,
  cloudListUsers,
  cloudResetPassword,
  cloudUpdateUser,
} from "../../lib/cloud-data";
import { API_ORIGIN } from "../../lib/config.js";
import { firebaseConfigured } from "../../lib/firebase";
import { useAppTheme } from "../../lib/theme";

const BASE_URL = API_ORIGIN;
const ROLE_OPTIONS = [
  { id: "owner", label: "Owner" },
  { id: "manager", label: "Manager" },
  { id: "cashier", label: "Cashier" },
  { id: "storekeeper", label: "Storekeeper" },
];

export default function UsersScreen() {
  const { colors, isDark, shadow } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [modalVisible, setModalVisible] = useState(false);
  const [mode, setMode] = useState("");
  const [selectedUser, setSelectedUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [userList, setUserList] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [search, setSearch] = useState("");

  // Cloud create/edit modal state
  const [formVisible, setFormVisible] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("cashier");
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const fetchUsers = useCallback(async () => {
    try {
      setLoading(true);
      const rawUser = await AsyncStorage.getItem("user");
      if (rawUser) {
        try {
          setCurrentUser(JSON.parse(rawUser));
        } catch {}
      }
      if (firebaseConfigured) {
        const users = await cloudListUsers();
        setUserList(users);
        return;
      }
      const token = await AsyncStorage.getItem("token");
      const res = await fetch(`${BASE_URL}/api/users`, {
        method: "GET",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.users) setUserList(data.users);
    } catch (e) {
      Alert.alert("Could not load users", e.message || "Please check your connection.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return userList;
    return userList.filter(
      (u) =>
        (u.name || "").toLowerCase().includes(q) ||
        (u.email || "").toLowerCase().includes(q) ||
        (u.username || "").toLowerCase().includes(q) ||
        (u.role || "").toLowerCase().includes(q)
    );
  }, [userList, search]);

  const openCreateModal = () => {
    setEditingUser(null);
    setName("");
    setUsername("");
    setEmail("");
    setPassword("");
    setRole("cashier");
    setActive(true);
    setFormVisible(true);
  };

  const openEditModal = (user) => {
    if (!firebaseConfigured) {
      setMode("editProfile");
      setSelectedUser(user);
      setModalVisible(true);
      return;
    }
    setEditingUser(user);
    setName(user.name || "");
    setUsername(user.username || "");
    setEmail(user.email || "");
    setPassword("");
    setRole(user.role || "cashier");
    setActive(user.active !== false);
    setFormVisible(true);
  };

  const handleSaveCloudUser = async () => {
    setSaving(true);
    try {
      if (editingUser) {
        await cloudUpdateUser(
          editingUser.id,
          { name: name.trim(), role, active },
          currentUser?.id
        );
        Alert.alert("Updated", `${name.trim()} was updated.`);
      } else {
        await cloudCreateUser({
          name: name.trim(),
          username: username.trim(),
          email: email.trim(),
          password,
          role,
        });
        Alert.alert(
          "Account created",
          `${name.trim()} can now sign in on both desktop and mobile apps.`
        );
      }
      setFormVisible(false);
      await fetchUsers();
    } catch (error) {
      Alert.alert("Could not save user", error.message || "Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleSendReset = async () => {
    if (!email.trim()) return;
    try {
      await cloudResetPassword(email.trim());
      Alert.alert("Reset link sent", `Password reset instructions sent to ${email.trim()}.`);
    } catch (error) {
      Alert.alert("Failed", error.message || "Could not send password reset email.");
    }
  };

  const handleDeactivate = (user) => {
    if (!firebaseConfigured) return;
    if (Number(currentUser?.id) === Number(user.id)) {
      Alert.alert("Not allowed", "You cannot deactivate your own account.");
      return;
    }
    Alert.alert(
      user.active === false ? "Reactivate user?" : "Deactivate user?",
      user.active === false
        ? `${user.name} will be able to sign in again on desktop and mobile.`
        : `${user.name} will no longer be able to sign in on desktop or mobile.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: user.active === false ? "Reactivate" : "Deactivate",
          style: user.active === false ? "default" : "destructive",
          onPress: async () => {
            try {
              await cloudUpdateUser(
                user.id,
                { active: user.active === false },
                currentUser?.id
              );
              await fetchUsers();
            } catch (error) {
              Alert.alert("Failed", error.message || "Could not update user status.");
            }
          },
        },
      ]
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
      <Header
        title="Users"
        subtitle={`${userList.length} ${userList.length === 1 ? "account" : "accounts"}`}
        showBack
      />

      <View style={styles.topBar}>
        <View style={{ flex: 1 }}>
          <SearchBar
            value={search}
            onChangeText={setSearch}
            placeholder="Search name, email, or role..."
          />
        </View>
        {firebaseConfigured && (
          <Pressable
            onPress={openCreateModal}
            style={({ pressed }) => [
              styles.addBtn,
              shadow.sm,
              {
                backgroundColor: isDark ? colors.gold : colors.primary,
              },
              pressed && { opacity: 0.85 },
            ]}
          >
            <AppIcon name="plus" size={20} color={isDark ? "#081124" : "#FFFFFF"} />
          </Pressable>
        )}
      </View>

      {loading ? (
        <LoadingState label="Loading users..." />
      ) : (
        <UserTable
          data={filtered}
          showSalary={false}
          showShopName={false}
          showRole={true}
          emptyTitle="No users found"
          emptyMessage="System accounts will appear here."
          onView={(user) => {
            setMode("view");
            setSelectedUser(user);
            setModalVisible(true);
          }}
          onEdit={openEditModal}
          onDelete={firebaseConfigured ? handleDeactivate : undefined}
          contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 20) + 16 }}
        />
      )}

      <BottomModal visible={modalVisible && mode === "view"} onClose={() => setModalVisible(false)}>
        <ViewUser data={selectedUser} />
      </BottomModal>

      {!firebaseConfigured && mode === "editProfile" && (
        <EditProfileModal
          user={selectedUser}
          visible={modalVisible}
          onSave={() => {
            Alert.alert("Updated", "Profile updated!");
            setModalVisible(false);
            setMode("");
            fetchUsers();
            return true;
          }}
          onClose={() => setModalVisible(false)}
        />
      )}

      <Modal
        visible={formVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setFormVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.sheetRoot}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <Pressable
            style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]}
            onPress={() => setFormVisible(false)}
          />
          <View
            style={[
              styles.sheet,
              shadow.lg,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                paddingBottom: Math.max(insets.bottom, 18) + 8,
              },
            ]}
          >
            <View style={[styles.handle, { backgroundColor: colors.muted }]} />
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <View style={styles.sheetHeader}>
                <Text style={[styles.eyebrow, { color: colors.goldText }]}>
                  {editingUser ? "EDIT ACCOUNT" : "NEW SHARED ACCOUNT"}
                </Text>
                <Text style={[styles.sheetTitle, { color: colors.text }]}>
                  {editingUser ? editingUser.name : "Add team user"}
                </Text>
                <Text style={[styles.sheetSub, { color: colors.textSecondary }]}>
                  {editingUser
                    ? "Changes apply to both desktop and mobile apps."
                    : "They can sign in with this email and password on both desktop and mobile."}
                </Text>
              </View>

              <InputField
                label="Full name"
                value={name}
                onChangeText={setName}
                placeholder="e.g. Ali Khan"
                iconLeft={<AppIcon name="user" size={18} color={colors.muted} />}
              />

              {!editingUser && (
                <InputField
                  label="Username (optional)"
                  value={username}
                  onChangeText={(v) => setUsername(v.toLowerCase())}
                  placeholder="Auto-generated if empty"
                  autoCapitalize="none"
                  iconLeft={<AppIcon name="account-circle-outline" size={18} color={colors.muted} />}
                />
              )}

              <InputField
                label="Email address"
                value={email}
                onChangeText={setEmail}
                placeholder="staff@business.com"
                keyboardType="email-address"
                autoCapitalize="none"
                editable={!editingUser}
                iconLeft={<AppIcon name="email-outline" size={18} color={colors.muted} />}
              />

              {!editingUser && (
                <InputField
                  label="Password (min 6 chars)"
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Enter password"
                  secure
                  iconLeft={<AppIcon name="lock-outline" size={18} color={colors.muted} />}
                />
              )}

              <View style={styles.fieldBlock}>
                <Text style={[styles.fieldLabel, { color: colors.text }]}>Role</Text>
                <View style={styles.roleRow}>
                  {ROLE_OPTIONS.map((opt) => {
                    const selected = role === opt.id;
                    return (
                      <Pressable
                        key={opt.id}
                        onPress={() => setRole(opt.id)}
                        style={[
                          styles.roleChip,
                          {
                            backgroundColor: selected
                              ? isDark
                                ? colors.goldSoft
                                : colors.primary
                              : colors.surfaceAlt,
                            borderColor: selected
                              ? isDark
                                ? colors.goldBorder
                                : colors.primary
                              : colors.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.roleText,
                            {
                              color: selected
                                ? isDark
                                  ? colors.goldStrong
                                  : "#FFFFFF"
                                : colors.textSecondary,
                            },
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {editingUser && (
                <View style={styles.toggleRow}>
                  <Pressable
                    onPress={() => setActive((prev) => !prev)}
                    style={[
                      styles.statusBtn,
                      {
                        backgroundColor: active ? colors.successSoft : colors.dangerSoft,
                        borderColor: active ? colors.success : colors.dangerBorder,
                      },
                    ]}
                  >
                    <AppIcon
                      name={active ? "check-circle" : "close-circle"}
                      size={16}
                      color={active ? colors.success : colors.danger}
                    />
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: "700",
                        color: active ? colors.success : colors.danger,
                      }}
                    >
                      {active ? "Active" : "Inactive"}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={handleSendReset}
                    style={[
                      styles.statusBtn,
                      { backgroundColor: colors.primarySoft, borderColor: colors.border },
                    ]}
                  >
                    <AppIcon
                      name="email-outline"
                      size={16}
                      color={isDark ? colors.goldStrong : colors.primary}
                    />
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: "700",
                        color: isDark ? colors.goldStrong : colors.primary,
                      }}
                    >
                      Send reset email
                    </Text>
                  </Pressable>
                </View>
              )}

              <View style={styles.actionRow}>
                <PrimaryButton
                  title="Cancel"
                  variant="secondary"
                  onPress={() => setFormVisible(false)}
                  style={{ flex: 1 }}
                />
                <PrimaryButton
                  title={saving ? "Saving..." : editingUser ? "Save changes" : "Add user"}
                  variant="gradient"
                  loading={saving}
                  onPress={handleSaveCloudUser}
                  style={{ flex: 1.4 }}
                />
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  addBtn: {
    width: 48,
    height: 48,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  sheetRoot: { flex: 1, justifyContent: "flex-end" },
  sheet: {
    maxHeight: "90%",
    paddingTop: 10,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    opacity: 0.35,
    alignSelf: "center",
    marginBottom: 12,
  },
  sheetHeader: { paddingHorizontal: 20, marginBottom: 10 },
  eyebrow: { fontSize: 10, fontWeight: "800", letterSpacing: 1.4 },
  sheetTitle: { fontSize: 22, fontWeight: "800", letterSpacing: -0.4, marginTop: 3 },
  sheetSub: { fontSize: 12.5, lineHeight: 18, marginTop: 4 },
  fieldBlock: { paddingHorizontal: 20, marginTop: 6, marginBottom: 10 },
  fieldLabel: { fontSize: 12.5, fontWeight: "700", marginBottom: 8 },
  roleRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  roleChip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
  },
  roleText: { fontSize: 12.5, fontWeight: "700" },
  toggleRow: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 20,
    marginTop: 8,
    marginBottom: 6,
  },
  statusBtn: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  actionRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 14,
    paddingHorizontal: 20,
  },
});
