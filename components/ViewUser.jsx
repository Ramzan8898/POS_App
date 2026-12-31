import { StyleSheet, Text, View } from "react-native";
import { formatCurrency, useAppTheme } from "../lib/theme";
import AppIcon from "./AppIcon";
import { Avatar, StatusBadge } from "./ui";

export default function ViewUser({ data }) {
  const { colors } = useAppTheme();
  if (!data) return null;

  const badgeLabel = data.role
    ? String(data.role).toUpperCase()
    : data.type
    ? String(data.type).toUpperCase()
    : data.shopname
    ? "CUSTOMER"
    : data.salary != null
    ? "EMPLOYEE"
    : null;

  const rows = [
    { icon: "phone", label: "Phone", value: data.phone },
    { icon: "email-outline", label: "Email", value: data.email },
    { icon: "wallet", label: "Salary", value: data.salary ? formatCurrency(data.salary) : null },
    { icon: "money", label: "Balance", value: data.balance != null && data.balance !== "" ? formatCurrency(data.balance) : null },
    { icon: "shop", label: "Shop Name", value: data.shopname },
    { icon: "location", label: "Address", value: data.address },
  ].filter((r) => r.value);

  return (
    <View style={styles.container}>
      <Avatar uri={data.photo} name={data.name} size={84} rounded={26} ring />
      <Text style={[styles.name, { color: colors.text }]}>{data.name}</Text>
      {badgeLabel ? (
        <StatusBadge label={badgeLabel} tone="gold" style={{ marginTop: 6 }} />
      ) : null}

      <View
        style={[
          styles.detailsCard,
          { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
        ]}
      >
        {rows.length === 0 ? (
          <Text style={[styles.empty, { color: colors.muted }]}>No extra details recorded.</Text>
        ) : (
          rows.map((r, i) => (
            <View
              key={r.label}
              style={[
                styles.row,
                i < rows.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.border },
              ]}
            >
              <View style={[styles.iconBox, { backgroundColor: colors.surface }]}>
                <AppIcon name={r.icon} size={16} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowLabel, { color: colors.muted }]}>{r.label}</Text>
                <Text style={[styles.rowValue, { color: colors.text }]}>{r.value}</Text>
              </View>
            </View>
          ))
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 20, paddingVertical: 18, alignItems: "center" },
  name: { fontSize: 21, fontWeight: "800", letterSpacing: -0.3, marginTop: 14 },
  detailsCard: { width: "100%", borderRadius: 18, borderWidth: 1, marginTop: 20, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14 },
  iconBox: { width: 34, height: 34, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  rowLabel: { fontSize: 11, fontWeight: "600" },
  rowValue: { fontSize: 14, fontWeight: "600", marginTop: 1 },
  empty: { padding: 16, textAlign: "center", fontSize: 13 },
});
