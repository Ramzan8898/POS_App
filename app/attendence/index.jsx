import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AppIcon from "../../components/AppIcon";
import Header from "../../components/header";
import {
  Avatar,
  EmptyState,
  LoadingState,
  PrimaryButton,
  StatusBadge,
} from "../../components/ui";
import { API_ROOT } from "../../lib/config.js";
import { useAppTheme } from "../../lib/theme";

const BASE_URL = API_ROOT;

const STATUS_OPTIONS = [
  { key: "present", label: "Present", tone: "success", icon: "check-circle" },
  { key: "absent", label: "Absent", tone: "danger", icon: "close-circle" },
  { key: "leave", label: "Leave", tone: "warning", icon: "clock" },
  { key: "late", label: "Late", tone: "info", icon: "alert-circle" },
];

export default function AttendanceScreen() {
  const { colors, shadow } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [modalVisible, setModalVisible] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);

  const fetchEmployees = async () => {
    try {
      setLoading(true);
      const token = await AsyncStorage.getItem("token");
      const today = new Date().toISOString().slice(0, 10);

      const empRes = await fetch(`${BASE_URL}/employees`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const empJson = await empRes.json();
      const employeesList = empJson.Employees ?? [];

      const attRes = await fetch(`${BASE_URL}/attendence/today?date=${today}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const attJson = await attRes.json();
      const todayAttendance = attJson.attendence ?? [];

      const merged = employeesList.map((emp) => {
        const found = todayAttendance.find((a) => a.employee_id === emp.id);
        return {
          ...emp,
          status: found ? found.status : "present",
        };
      });

      setEmployees(merged);
    } catch (err) {
      console.log("FETCH ERROR =>", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployees();
  }, []);

  const summary = useMemo(() => {
    const counts = { present: 0, absent: 0, leave: 0, late: 0 };
    employees.forEach((e) => {
      if (counts[e.status] != null) counts[e.status] += 1;
    });
    return counts;
  }, [employees]);

  const updateStatus = (status) => {
    setEmployees((prev) =>
      prev.map((item) =>
        item.id === selectedUser.id ? { ...item, status } : item
      )
    );
    setModalVisible(false);
  };

  const saveAttendance = async () => {
    try {
      setSaving(true);
      const token = await AsyncStorage.getItem("token");
      const payload = {
        date: new Date().toISOString().slice(0, 10),
        employees: employees.map((item) => ({
          employee_id: item.id,
          status: item.status,
        })),
      };

      const res = await fetch(`${BASE_URL}/attendence/store`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const json = await res.json();

      if (json.status === true) {
        Alert.alert("Saved", "Attendance saved successfully!");
        fetchEmployees();
      } else {
        Alert.alert("Error", "Failed to save attendance");
      }
    } catch (err) {
      console.log("ATTENDANCE ERROR =>", err);
      Alert.alert("Error", "Unable to save attendance");
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
      <Header
        title="Attendance"
        subtitle={new Date().toDateString()}
        showBack
      />

      {loading ? (
        <LoadingState label="Loading attendance..." />
      ) : (
        <FlatList
          data={employees}
          keyExtractor={(item) => item.id.toString()}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: Math.max(insets.bottom, 16) + 92 },
          ]}
          ListHeaderComponent={
            <LinearGradient
              colors={[colors.heroStart, colors.heroMid]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.summaryBanner, shadow.md]}
            >
              <View style={styles.summaryTop}>
                <View style={styles.calIcon}>
                  <AppIcon name="calendar-month" size={18} color={colors.champagne} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.bannerEyebrow}>TODAY&apos;S ROLL CALL</Text>
                  <Text style={styles.bannerDate}>{new Date().toDateString()}</Text>
                </View>
              </View>

              <View style={styles.statsRow}>
                <StatPill label="Present" count={summary.present} color="#4ADE80" />
                <StatPill label="Absent" count={summary.absent} color="#F87171" />
                <StatPill label="Leave" count={summary.leave} color="#F5D884" />
                <StatPill label="Late" count={summary.late} color="#93C5FD" />
              </View>
            </LinearGradient>
          }
          ListEmptyComponent={
            <EmptyState
              icon="calendar-check"
              title="No employees found"
              message="Add team members before marking daily attendance."
            />
          }
          renderItem={({ item }) => {
            const statusObj =
              STATUS_OPTIONS.find((s) => s.key === item.status) || STATUS_OPTIONS[0];
            return (
              <Pressable
                onPress={() => {
                  setSelectedUser(item);
                  setModalVisible(true);
                }}
                style={({ pressed }) => [
                  styles.card,
                  shadow.sm,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                  pressed && { opacity: 0.86 },
                ]}
              >
                <Avatar uri={item.photo} name={item.name} size={46} rounded={14} />
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={[styles.userName, { color: colors.text }]}>
                    {item.name}
                  </Text>
                  <Text style={[styles.userPhone, { color: colors.textSecondary }]}>
                    {item.phone || "No phone"}
                  </Text>
                </View>
                <StatusBadge
                  label={statusObj.label}
                  tone={statusObj.tone}
                  icon={statusObj.icon}
                />
              </Pressable>
            );
          }}
        />
      )}

      {employees.length > 0 && (
        <View style={[styles.fabWrap, { bottom: Math.max(insets.bottom, 16) + 8 }]}>
          <PrimaryButton
            title={saving ? "Saving..." : "Save Attendance"}
            icon="save"
            variant="gradient"
            size="lg"
            loading={saving}
            onPress={saveAttendance}
          />
        </View>
      )}

      <Modal
        transparent
        visible={modalVisible}
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalRoot}>
          <Pressable
            style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]}
            onPress={() => setModalVisible(false)}
          />
          <View
            style={[
              styles.modalBox,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                paddingBottom: Math.max(insets.bottom, 18) + 8,
              },
            ]}
          >
            <View style={[styles.handle, { backgroundColor: colors.muted }]} />
            <Text style={[styles.modalEyebrow, { color: colors.goldText }]}>UPDATE STATUS</Text>
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              {selectedUser?.name || "Select Status"}
            </Text>

            <View style={{ gap: 9, marginTop: 14 }}>
              {STATUS_OPTIONS.map((opt) => {
                const active = selectedUser?.status === opt.key;
                return (
                  <Pressable
                    key={opt.key}
                    onPress={() => updateStatus(opt.key)}
                    style={[
                      styles.optRow,
                      {
                        backgroundColor: active ? colors.primarySoft : colors.surfaceAlt,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <StatusBadge label={opt.label} tone={opt.tone} icon={opt.icon} />
                    {active && <AppIcon name="check" size={18} color={colors.primary} />}
                  </Pressable>
                );
              })}
            </View>

            <PrimaryButton
              title="Cancel"
              variant="secondary"
              onPress={() => setModalVisible(false)}
              style={{ marginTop: 16 }}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

function StatPill({ label, count, color }) {
  return (
    <View style={styles.statPill}>
      <Text style={[styles.statCount, { color }]}>{count}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  listContent: { paddingHorizontal: 16, paddingTop: 14, gap: 10 },
  summaryBanner: { borderRadius: 22, padding: 18, marginBottom: 6 },
  summaryTop: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 16 },
  calIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: "rgba(245,216,132,0.16)",
    alignItems: "center",
    justifyContent: "center",
  },
  bannerEyebrow: { color: "#F5D884", fontSize: 9.5, fontWeight: "800", letterSpacing: 1.3 },
  bannerDate: { color: "#FFFFFF", fontSize: 16, fontWeight: "800", marginTop: 2 },
  statsRow: { flexDirection: "row", gap: 8 },
  statPill: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 13,
    backgroundColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
  },
  statCount: { fontSize: 18, fontWeight: "800", fontVariant: ["tabular-nums"] },
  statLabel: { color: "#C7D4E8", fontSize: 10, fontWeight: "600", marginTop: 2 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    padding: 13,
    borderRadius: 18,
    borderWidth: 1,
    gap: 12,
  },
  userName: { fontSize: 15, fontWeight: "700" },
  userPhone: { fontSize: 12, marginTop: 2 },
  fabWrap: { position: "absolute", left: 16, right: 16 },
  modalRoot: { flex: 1, justifyContent: "flex-end" },
  modalBox: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  handle: { width: 40, height: 4, borderRadius: 2, opacity: 0.35, alignSelf: "center", marginBottom: 14 },
  modalEyebrow: { fontSize: 10, fontWeight: "800", letterSpacing: 1.4 },
  modalTitle: { fontSize: 20, fontWeight: "800", marginTop: 3 },
  optRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 14,
    borderWidth: 1.5,
  },
});
