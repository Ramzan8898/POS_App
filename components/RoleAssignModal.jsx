import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useAppTheme } from "../lib/theme";
import AppIcon from "./AppIcon";
import { PrimaryButton } from "./ui";

const ROLES = [
  { name: "Admin", desc: "Full access to all settings & data", icon: "shield-check-outline" },
  { name: "Manager", desc: "Operations, staff, and reporting", icon: "account-tie" },
  { name: "Cashier", desc: "POS billing and receipts", icon: "credit-card" },
  { name: "Salesman", desc: "Customers and order entry", icon: "shopping-bag" },
  { name: "Employee", desc: "Standard staff profile", icon: "user" },
];

export default function RoleAssignModal({ user, onUpdateRole }) {
  const { colors, isDark } = useAppTheme();
  const [selected, setSelected] = useState(user?.role || "Employee");

  return (
    <View style={styles.container}>
      <Text style={[styles.eyebrow, { color: colors.goldText }]}>ACCESS LEVEL</Text>
      <Text style={[styles.title, { color: colors.text }]}>Assign Role</Text>
      <Text style={[styles.userName, { color: colors.textSecondary }]}>
        Choose permissions for <Text style={{ color: colors.text, fontWeight: "700" }}>{user?.name}</Text>
      </Text>

      <View style={{ gap: 9, marginTop: 16 }}>
        {ROLES.map((role) => {
          const active = selected === role.name;
          return (
            <Pressable
              key={role.name}
              onPress={() => setSelected(role.name)}
              style={[
                styles.roleItem,
                {
                  backgroundColor: active ? (isDark ? colors.goldSoft : colors.primarySoft) : colors.surfaceAlt,
                  borderColor: active ? (isDark ? colors.gold : colors.primary) : colors.border,
                },
              ]}
            >
              <View
                style={[
                  styles.roleIcon,
                  { backgroundColor: active ? (isDark ? colors.gold : colors.primary) : colors.surface },
                ]}
              >
                <AppIcon
                  name={role.icon}
                  size={17}
                  color={active ? colors.onPrimary : colors.textSecondary}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.roleText, { color: colors.text }]}>{role.name}</Text>
                <Text style={[styles.roleDesc, { color: colors.muted }]}>{role.desc}</Text>
              </View>
              {active && (
                <AppIcon
                  name="check-circle"
                  size={20}
                  color={isDark ? colors.goldStrong : colors.primary}
                />
              )}
            </Pressable>
          );
        })}
      </View>

      <PrimaryButton
        title="Save Role"
        variant="gradient"
        onPress={() => onUpdateRole?.(selected)}
        style={{ marginTop: 20 }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 20, paddingVertical: 14 },
  eyebrow: { fontSize: 10, fontWeight: "800", letterSpacing: 1.4 },
  title: { fontSize: 22, fontWeight: "800", letterSpacing: -0.4, marginTop: 3 },
  userName: { fontSize: 13, marginTop: 4 },
  roleItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 13,
    borderWidth: 1.5,
    borderRadius: 15,
  },
  roleIcon: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  roleText: { fontSize: 15, fontWeight: "700" },
  roleDesc: { fontSize: 11.5, marginTop: 1 },
});
