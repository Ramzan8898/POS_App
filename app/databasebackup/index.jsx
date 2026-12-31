import { LinearGradient } from "expo-linear-gradient";
import { useState } from "react";
import { Alert, FlatList, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AppIcon from "../../components/AppIcon";
import Header from "../../components/header";
import {
  EmptyState,
  IconButton,
  PrimaryButton,
  SectionHeader,
  StatusBadge,
} from "../../components/ui";
import { useAppTheme } from "../../lib/theme";

export default function DatabaseBackupScreen() {
  const { colors, isDark, shadow } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [backupList, setBackupList] = useState([
    { id: 1, date: "2025-01-20", size: "1.2 MB" },
    { id: 2, date: "2025-01-19", size: "1.1 MB" },
    { id: 3, date: "2025-01-18", size: "1.1 MB" },
  ]);

  const createBackup = () => {
    const today = new Date().toISOString().split("T")[0];
    const newBackup = {
      id: Date.now(),
      date: today,
      size: "1.2 MB",
    };
    setBackupList([newBackup, ...backupList]);
    Alert.alert("Success", "Backup created successfully!");
  };

  const downloadBackup = (item) => {
    Alert.alert("Download", `Downloading backup: ${item.date}`);
  };

  const deleteBackup = (item) => {
    Alert.alert("Delete Backup", `Remove snapshot from ${item.date}?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => setBackupList((prev) => prev.filter((b) => b.id !== item.id)),
      },
    ]);
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
      <Header title="Database Backup" subtitle="Snapshots & safety" showBack />

      <FlatList
        data={backupList}
        keyExtractor={(item) => item.id.toString()}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: Math.max(insets.bottom, 20) + 24 },
        ]}
        ListHeaderComponent={
          <View style={{ marginBottom: 8 }}>
            <LinearGradient
              colors={[colors.heroStart, colors.heroMid]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.hero, shadow.lg]}
            >
              <View style={styles.heroOrb} />
              <View style={styles.heroRow}>
                <View style={styles.heroIcon}>
                  <AppIcon name="backup" size={24} color={colors.champagne} />
                </View>
                <View style={{ flex: 1 }}>
                  <StatusBadge label="AUTO-BACKUP ACTIVE" tone="gold" compact />
                  <Text style={styles.heroTitle}>Protected Every Night</Text>
                </View>
              </View>
              <Text style={styles.heroDesc}>
                Your store catalog, sales history, and customer balances are backed up automatically.
              </Text>
              <PrimaryButton
                title="Create Manual Backup"
                icon="cloud-upload"
                onPress={createBackup}
                style={{ marginTop: 16, backgroundColor: colors.champagne }}
                textStyle={{ color: "#0B1F44" }}
              />
            </LinearGradient>

            <SectionHeader
              title="Backup history"
              meta={`${backupList.length} snapshots`}
              style={{ marginTop: 22 }}
            />
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            icon="backup"
            title="No backups yet"
            message="Create a manual snapshot above to keep a copy of your data."
          />
        }
        renderItem={({ item, index }) => (
          <View
            style={[
              styles.row,
              shadow.sm,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View
              style={[
                styles.rowIcon,
                { backgroundColor: index === 0 ? colors.successSoft : colors.primarySoft },
              ]}
            >
              <AppIcon
                name="hard-drive-download"
                size={19}
                color={
                  index === 0
                    ? colors.success
                    : isDark
                    ? colors.goldStrong
                    : colors.primary
                }
              />
            </View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Text style={[styles.date, { color: colors.text }]}>{item.date}</Text>
                {index === 0 && <StatusBadge label="Latest" tone="success" compact />}
              </View>
              <Text style={[styles.size, { color: colors.textSecondary }]}>
                Snapshot size · {item.size}
              </Text>
            </View>

            <View style={styles.actions}>
              <IconButton
                icon="download"
                tone="primary"
                size={34}
                iconSize={15}
                onPress={() => downloadBackup(item)}
              />
              <IconButton
                icon="delete"
                tone="danger"
                size={34}
                iconSize={15}
                onPress={() => deleteBackup(item)}
              />
            </View>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  listContent: { paddingHorizontal: 16, paddingTop: 14, gap: 10 },
  hero: { borderRadius: 24, padding: 20, overflow: "hidden", position: "relative" },
  heroOrb: {
    position: "absolute",
    width: 140,
    height: 140,
    borderRadius: 70,
    right: -40,
    top: -45,
    backgroundColor: "rgba(245,216,132,0.12)",
  },
  heroRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  heroIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: "rgba(245,216,132,0.15)",
    borderWidth: 1,
    borderColor: "rgba(245,216,132,0.28)",
    alignItems: "center",
    justifyContent: "center",
  },
  heroTitle: { color: "#FFFFFF", fontSize: 19, fontWeight: "800", marginTop: 6 },
  heroDesc: { color: "#C6D3E8", fontSize: 13, lineHeight: 19, marginTop: 12 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    padding: 13,
    borderRadius: 18,
    borderWidth: 1,
    gap: 12,
  },
  rowIcon: { width: 42, height: 42, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  date: { fontSize: 15, fontWeight: "700" },
  size: { fontSize: 12, marginTop: 2 },
  actions: { flexDirection: "row", gap: 7 },
});
