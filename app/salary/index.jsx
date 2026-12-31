import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AppIcon from "../../components/AppIcon";
import Header from "../../components/header";
import InputField from "../../components/input";
import {
  Avatar,
  EmptyState,
  LoadingState,
  PrimaryButton,
  StatusBadge,
} from "../../components/ui";
import { API_ROOT } from "../../lib/config.js";
import { formatCurrency, useAppTheme } from "../../lib/theme";

const BASE_URL = API_ROOT;

export default function SalaryScreen() {
  const { colors, shadow } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  const [partialTarget, setPartialTarget] = useState(null);
  const [partialAmount, setPartialAmount] = useState("");
  const [paying, setPaying] = useState(false);

  const currentMonth = new Date().toLocaleString("en-US", {
    month: "long",
    year: "numeric",
  });

  const fetchEmployees = async () => {
    try {
      setLoading(true);
      const token = await AsyncStorage.getItem("token");

      const empRes = await fetch(`${BASE_URL}/employees`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const empJson = await empRes.json();
      const list = empJson.Employees ?? [];

      const updated = await Promise.all(
        list.map(async (emp) => {
          const res = await fetch(`${BASE_URL}/salary/employee/${emp.id}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          const js = await res.json();
          const s = js.salary ?? {};
          const basic = Number(s.basic_salary ?? emp.salary ?? 0);
          const paid = Number(s.paid_this_month ?? 0);
          return {
            ...emp,
            basic_salary: basic,
            paid_this_month: paid,
            remaining_salary: basic - paid,
            advance_salary: Number(s.advance_salary ?? 0),
          };
        })
      );

      setEmployees(updated);
    } catch (e) {
      console.log("SALARY FETCH ERROR", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployees();
  }, []);

  const totals = useMemo(() => {
    return employees.reduce(
      (acc, e) => {
        acc.basic += Number(e.basic_salary || 0);
        acc.paid += Number(e.paid_this_month || 0);
        acc.remaining += Math.max(0, Number(e.remaining_salary || 0));
        return acc;
      },
      { basic: 0, paid: 0, remaining: 0 }
    );
  }, [employees]);

  const paySalary = async (emp, amount) => {
    if (emp.remaining_salary <= 0) {
      return Alert.alert("Notice", "Salary fully paid already!");
    }

    try {
      setPaying(true);
      const token = await AsyncStorage.getItem("token");
      const payload = {
        employee_id: emp.id,
        date: new Date().toISOString().slice(0, 10),
        amount: amount,
      };

      const res = await fetch(`${BASE_URL}/salary/pay`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      Alert.alert(json.success ? "Success" : "Failed", json.message || "Processed");
      if (json.success) {
        setPartialTarget(null);
        setPartialAmount("");
        fetchEmployees();
      }
    } catch (err) {
      console.log("PAY ERROR =>", err);
      Alert.alert("Error", "Payment failed");
    } finally {
      setPaying(false);
    }
  };

  const submitPartial = () => {
    if (!partialTarget) return;
    const amount = Number(partialAmount);
    if (!amount || amount <= 0) return Alert.alert("Invalid Amount", "Enter a valid amount.");
    if (amount > partialTarget.remaining_salary) {
      return Alert.alert("Invalid Amount", "Amount cannot exceed remaining salary.");
    }
    paySalary(partialTarget, amount);
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
      <Header title="Salary & Payroll" subtitle={currentMonth} showBack />

      {loading ? (
        <LoadingState label="Loading payroll..." />
      ) : (
        <FlatList
          data={employees}
          keyExtractor={(i) => i.id.toString()}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: Math.max(insets.bottom, 20) + 20 },
          ]}
          ListHeaderComponent={
            <LinearGradient
              colors={[colors.heroStart, colors.heroMid]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.hero, shadow.md]}
            >
              <View style={styles.heroTop}>
                <View style={styles.heroIcon}>
                  <AppIcon name="cash-multiple" size={19} color={colors.champagne} />
                </View>
                <View>
                  <Text style={styles.heroEyebrow}>MONTHLY PAYROLL</Text>
                  <Text style={styles.heroMonth}>{currentMonth}</Text>
                </View>
              </View>

              <View style={styles.metricsRow}>
                <View style={styles.metricBox}>
                  <Text style={styles.metricLabel}>TOTAL</Text>
                  <Text style={styles.metricVal}>{formatCurrency(totals.basic)}</Text>
                </View>
                <View style={styles.metricBox}>
                  <Text style={styles.metricLabel}>PAID</Text>
                  <Text style={[styles.metricVal, { color: "#4ADE80" }]}>
                    {formatCurrency(totals.paid)}
                  </Text>
                </View>
                <View style={styles.metricBox}>
                  <Text style={styles.metricLabel}>DUE</Text>
                  <Text style={[styles.metricVal, { color: colors.champagne }]}>
                    {formatCurrency(totals.remaining)}
                  </Text>
                </View>
              </View>
            </LinearGradient>
          }
          ListEmptyComponent={
            <EmptyState
              icon="cash-multiple"
              title="No employees found"
              message="Add team members to manage salary disbursements."
            />
          }
          renderItem={({ item }) => {
            const isPaid = item.remaining_salary <= 0;
            const progress =
              item.basic_salary > 0
                ? Math.min(100, Math.round((item.paid_this_month / item.basic_salary) * 100))
                : 100;

            return (
              <View
                style={[
                  styles.card,
                  shadow.sm,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={styles.cardTop}>
                  <Avatar uri={item.photo} name={item.name} size={46} rounded={14} />
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={[styles.name, { color: colors.text }]}>
                      {item.name}
                    </Text>
                    <Text style={[styles.phone, { color: colors.textSecondary }]}>
                      {item.phone || "No phone"}
                    </Text>
                  </View>
                  <StatusBadge
                    compact
                    label={isPaid ? "Paid" : "Pending"}
                    tone={isPaid ? "success" : "warning"}
                  />
                </View>

                {/* Progress Bar */}
                <View style={[styles.barTrack, { backgroundColor: colors.surfaceAlt }]}>
                  <View
                    style={[
                      styles.barFill,
                      {
                        width: `${progress}%`,
                        backgroundColor: isPaid ? colors.success : colors.gold,
                      },
                    ]}
                  />
                </View>

                <View style={[styles.numbersStrip, { backgroundColor: colors.surfaceAlt }]}>
                  <MiniMetric label="BASIC" value={formatCurrency(item.basic_salary)} color={colors.text} />
                  <MiniMetric label="ADVANCE" value={formatCurrency(item.advance_salary)} color={colors.info} />
                  <MiniMetric label="PAID" value={formatCurrency(item.paid_this_month)} color={colors.success} />
                  <MiniMetric
                    label="REMAINING"
                    value={formatCurrency(item.remaining_salary)}
                    color={isPaid ? colors.success : colors.danger}
                  />
                </View>

                {!isPaid && (
                  <View style={styles.actions}>
                    <PrimaryButton
                      title="Full Pay"
                      variant="success"
                      size="sm"
                      icon="check"
                      onPress={() => paySalary(item, item.remaining_salary)}
                      style={{ flex: 1 }}
                    />
                    <PrimaryButton
                      title="Partial Pay"
                      variant="secondary"
                      size="sm"
                      icon="wallet"
                      onPress={() => {
                        setPartialTarget(item);
                        setPartialAmount("");
                      }}
                      style={{ flex: 1 }}
                    />
                  </View>
                )}
              </View>
            );
          }}
        />
      )}

      {/* Cross-platform Partial Payment Modal */}
      <Modal
        visible={Boolean(partialTarget)}
        transparent
        animationType="slide"
        onRequestClose={() => setPartialTarget(null)}
      >
        <KeyboardAvoidingView
          style={styles.modalRoot}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <Pressable
            style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]}
            onPress={() => setPartialTarget(null)}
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
            <View style={styles.modalHeader}>
              <Text style={[styles.modalEyebrow, { color: colors.goldText }]}>PARTIAL PAYMENT</Text>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                {partialTarget?.name}
              </Text>
              <Text style={[styles.modalSub, { color: colors.textSecondary }]}>
                Remaining: {formatCurrency(partialTarget?.remaining_salary || 0)}
              </Text>
            </View>

            <InputField
              label="Amount to Pay (Rs)"
              required
              placeholder="Enter amount"
              keyboardType="numeric"
              value={partialAmount}
              onChangeText={setPartialAmount}
              iconLeft={<AppIcon name="wallet" size={18} color={colors.muted} />}
            />

            <View style={styles.modalActions}>
              <PrimaryButton
                title="Cancel"
                variant="secondary"
                onPress={() => setPartialTarget(null)}
                style={{ flex: 1 }}
              />
              <PrimaryButton
                title={paying ? "Paying..." : "Confirm Pay"}
                variant="gradient"
                loading={paying}
                onPress={submitPartial}
                style={{ flex: 1.4 }}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

function MiniMetric({ label, value, color }) {
  const { colors } = useAppTheme();
  return (
    <View style={{ flex: 1, alignItems: "center" }}>
      <Text style={{ fontSize: 8.5, fontWeight: "800", color: colors.muted, letterSpacing: 0.6 }}>
        {label}
      </Text>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={{ fontSize: 12, fontWeight: "800", color, marginTop: 2, fontVariant: ["tabular-nums"] }}
      >
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  listContent: { paddingHorizontal: 16, paddingTop: 14, gap: 12 },
  hero: { borderRadius: 22, padding: 18, marginBottom: 4 },
  heroTop: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 16 },
  heroIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: "rgba(245,216,132,0.16)",
    alignItems: "center",
    justifyContent: "center",
  },
  heroEyebrow: { color: "#F5D884", fontSize: 9.5, fontWeight: "800", letterSpacing: 1.3 },
  heroMonth: { color: "#FFFFFF", fontSize: 17, fontWeight: "800", marginTop: 2 },
  metricsRow: { flexDirection: "row", gap: 8 },
  metricBox: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: 13,
    backgroundColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
  },
  metricLabel: { color: "#AFC0DC", fontSize: 9, fontWeight: "800", letterSpacing: 0.9 },
  metricVal: { color: "#FFFFFF", fontSize: 13.5, fontWeight: "800", marginTop: 3, fontVariant: ["tabular-nums"] },
  card: { borderRadius: 20, borderWidth: 1, padding: 15, gap: 12 },
  cardTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  name: { fontSize: 15, fontWeight: "700" },
  phone: { fontSize: 12, marginTop: 2 },
  barTrack: { height: 6, borderRadius: 4, overflow: "hidden" },
  barFill: { height: "100%", borderRadius: 4 },
  numbersStrip: { flexDirection: "row", borderRadius: 13, paddingVertical: 10, paddingHorizontal: 4 },
  actions: { flexDirection: "row", gap: 10 },
  modalRoot: { flex: 1, justifyContent: "flex-end" },
  modalBox: { borderTopLeftRadius: 28, borderTopRightRadius: 28, borderTopWidth: 1, paddingTop: 10 },
  handle: { width: 40, height: 4, borderRadius: 2, opacity: 0.35, alignSelf: "center", marginBottom: 12 },
  modalHeader: { paddingHorizontal: 20, marginBottom: 14 },
  modalEyebrow: { fontSize: 10, fontWeight: "800", letterSpacing: 1.4 },
  modalTitle: { fontSize: 20, fontWeight: "800", marginTop: 3 },
  modalSub: { fontSize: 13, marginTop: 2 },
  modalActions: { flexDirection: "row", gap: 10, paddingHorizontal: 20, marginTop: 8 },
});
