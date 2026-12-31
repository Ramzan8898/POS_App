import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { formatCurrency, useAppTheme } from "../lib/theme";
import AppIcon from "./AppIcon";
import { Avatar, EmptyState, IconButton, StatusBadge } from "./ui";

export default function UserTable({
  data = [],
  showSalary = true,
  showShopName = true,
  showType = false,
  showRole = false,
  onView,
  onEdit,
  onDelete,
  emptyTitle = "No records yet",
  emptyMessage = "Tap the button below to add your first entry.",
  contentContainerStyle,
}) {
  const { colors, shadow } = useAppTheme();

  if (!data || data.length === 0) {
    return (
      <EmptyState
        icon="account-multiple-outline"
        title={emptyTitle}
        message={emptyMessage}
      />
    );
  }

  return (
    <FlatList
      data={data}
      keyExtractor={(item, index) => (item.id != null ? String(item.id) : String(index))}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[styles.listContent, contentContainerStyle]}
      renderItem={({ item }) => {
        const badges = [];
        if (showSalary && item.salary != null && item.salary !== "") {
          badges.push({ label: formatCurrency(item.salary), tone: "success", icon: "wallet" });
        }
        if (showShopName && (item.shopname || item.shopName)) {
          badges.push({ label: item.shopname || item.shopName, tone: "primary", icon: "shop" });
        }
        if (showType && item.type) {
          badges.push({ label: item.type, tone: "info", icon: "category" });
        }
        if (showRole && item.role) {
          badges.push({ label: String(item.role).toUpperCase(), tone: "gold", icon: "shield" });
        }

        return (
          <Pressable
            onPress={() => onView?.(item)}
            style={({ pressed }) => [
              styles.card,
              shadow.sm,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
              pressed && { opacity: 0.88, transform: [{ scale: 0.99 }] },
            ]}
          >
            <Avatar uri={item.photo} name={item.name} size={50} rounded={16} ring />

            <View style={styles.body}>
              <Text numberOfLines={1} style={[styles.name, { color: colors.text }]}>
                {item.name || "Unnamed"}
              </Text>
              <View style={styles.phoneRow}>
                <AppIcon name="phone" size={12} color={colors.muted} />
                <Text numberOfLines={1} style={[styles.phone, { color: colors.textSecondary }]}>
                  {item.phone || item.email || "No contact"}
                </Text>
              </View>

              {badges.length > 0 && (
                <View style={styles.badgesRow}>
                  {badges.map((b, i) => (
                    <StatusBadge
                      key={i}
                      label={b.label}
                      tone={b.tone}
                      icon={b.icon}
                      compact
                    />
                  ))}
                </View>
              )}
            </View>

            <View style={styles.actions}>
              {onEdit && (
                <IconButton
                  icon="pencil"
                  tone="primary"
                  size={34}
                  iconSize={15}
                  onPress={() => onEdit(item)}
                />
              )}
              {onDelete && (
                <IconButton
                  icon="delete"
                  tone="danger"
                  size={34}
                  iconSize={15}
                  onPress={() => onDelete(item)}
                />
              )}
            </View>
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 120,
    gap: 10,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 13,
    borderRadius: 18,
    borderWidth: 1,
  },
  body: {
    flex: 1,
    gap: 3,
  },
  name: {
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: -0.2,
  },
  phoneRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  phone: {
    fontSize: 12.5,
    fontWeight: "500",
  },
  badgesRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 5,
  },
  actions: {
    flexDirection: "row",
    gap: 7,
    alignItems: "center",
  },
});
