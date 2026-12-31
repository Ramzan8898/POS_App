import { useState } from "react";
import { Alert, FlatList, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AppIcon from "../../components/AppIcon";
import BottomModal from "../../components/BottomModal";
import Header from "../../components/header";
import InputField from "../../components/input";
import { IconButton, PrimaryButton } from "../../components/ui";
import { useAppTheme } from "../../lib/theme";

const ROLE_META = {
  Admin: { desc: "Full store & system access", icon: "shield-check-outline" },
  Manager: { desc: "Operations, stock & team", icon: "account-tie" },
  Cashier: { desc: "POS billing & receipts", icon: "credit-card" },
  Salesman: { desc: "Orders & customer relations", icon: "shopping-bag" },
  Employee: { desc: "General staff member", icon: "user" },
};

export default function RolesScreen() {
  const { colors, isDark, shadow } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [roles, setRoles] = useState([
    "Admin",
    "Manager",
    "Cashier",
    "Salesman",
    "Employee",
  ]);
  const [modalVisible, setModalVisible] = useState(false);
  const [newRole, setNewRole] = useState("");
  const [editingRole, setEditingRole] = useState(null);

  const openAddRole = () => {
    setEditingRole(null);
    setNewRole("");
    setModalVisible(true);
  };

  const openEditRole = (role) => {
    setEditingRole(role);
    setNewRole(role);
    setModalVisible(true);
  };

  const saveRole = () => {
    const clean = newRole.trim();
    if (!clean) return Alert.alert("Required", "Enter a role name.");
    if (
      roles.some(
        (role) =>
          role.toLowerCase() === clean.toLowerCase() &&
          role !== editingRole
      )
    ) {
      return Alert.alert("Duplicate Role", "This role already exists.");
    }
    if (editingRole) {
      setRoles((prev) => prev.map((role) => (role === editingRole ? clean : role)));
    } else {
      setRoles((prev) => [...prev, clean]);
    }
    setNewRole("");
    setEditingRole(null);
    setModalVisible(false);
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
      <Header
        title="Roles"
        subtitle={`${roles.length} access levels`}
        showBack
      />

      <FlatList
        data={roles}
        keyExtractor={(item, idx) => `${item}-${idx}`}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: Math.max(insets.bottom, 16) + 92 },
        ]}
        renderItem={({ item }) => {
          const meta = ROLE_META[item] || {
            desc: "Custom workspace role",
            icon: "shield",
          };
          return (
            <View
              style={[
                styles.card,
                shadow.sm,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={[styles.iconBox, { backgroundColor: colors.primarySoft }]}>
                <AppIcon
                  name={meta.icon}
                  size={20}
                  color={isDark ? colors.goldStrong : colors.primary}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.role, { color: colors.text }]}>{item}</Text>
                <Text style={[styles.desc, { color: colors.textSecondary }]}>
                  {meta.desc}
                </Text>
              </View>
              <View style={styles.actions}>
                <IconButton
                  icon="pencil"
                  tone="primary"
                  size={34}
                  iconSize={15}
                  onPress={() => openEditRole(item)}
                />
                <IconButton
                  icon="delete"
                  tone="danger"
                  size={34}
                  iconSize={15}
                  onPress={() =>
                    setRoles((prev) => prev.filter((role) => role !== item))
                  }
                />
              </View>
            </View>
          );
        }}
      />

      <View style={[styles.fabWrap, { bottom: Math.max(insets.bottom, 16) + 8 }]}>
        <PrimaryButton
          title="Add Role"
          icon="plus"
          variant="gradient"
          size="lg"
          onPress={openAddRole}
        />
      </View>

      <BottomModal visible={modalVisible} onClose={() => setModalVisible(false)}>
        <View style={styles.modalInner}>
          <View style={styles.modalHeader}>
            <Text style={[styles.eyebrow, { color: colors.goldText }]}>ACCESS CONTROL</Text>
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              {editingRole ? "Edit Role" : "Add New Role"}
            </Text>
          </View>

          <InputField
            label="Role Name"
            required
            placeholder="e.g. Supervisor"
            value={newRole}
            onChangeText={setNewRole}
            iconLeft={<AppIcon name="shield" size={18} color={colors.muted} />}
          />

          <View style={styles.btnRow}>
            <PrimaryButton
              title="Cancel"
              variant="secondary"
              onPress={() => {
                setModalVisible(false);
                setEditingRole(null);
              }}
              style={{ flex: 1 }}
            />
            <PrimaryButton
              title={editingRole ? "Save Changes" : "Save Role"}
              variant="gradient"
              onPress={saveRole}
              style={{ flex: 1.4 }}
            />
          </View>
        </View>
      </BottomModal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  listContent: { paddingHorizontal: 16, paddingTop: 14, gap: 10 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    gap: 12,
  },
  iconBox: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  role: { fontSize: 15.5, fontWeight: "700" },
  desc: { fontSize: 12, marginTop: 2 },
  actions: { flexDirection: "row", gap: 7 },
  fabWrap: { position: "absolute", left: 16, right: 16 },
  modalInner: { paddingVertical: 14 },
  modalHeader: { paddingHorizontal: 20, marginBottom: 14 },
  eyebrow: { fontSize: 10, fontWeight: "800", letterSpacing: 1.4 },
  modalTitle: { fontSize: 22, fontWeight: "800", marginTop: 3 },
  btnRow: { flexDirection: "row", gap: 10, paddingHorizontal: 20, marginTop: 8 },
});
