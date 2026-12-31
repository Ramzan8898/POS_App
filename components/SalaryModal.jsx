import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppTheme } from "../lib/theme";
import AppIcon from "./AppIcon";
import InputField from "./input";
import { PrimaryButton } from "./ui";

export default function SalaryModal({ visible, data, onClose, onSave }) {
  const { colors, shadow } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [paid, setPaid] = useState(String(data?.paid ?? 0));
  const [deduction, setDeduction] = useState(String(data?.deduction ?? 0));
  const [bonus, setBonus] = useState(String(data?.bonus ?? 0));
  const [remarks, setRemarks] = useState(data?.remarks ?? "");

  useEffect(() => {
    if (!data) return;
    setPaid(String(data.paid ?? 0));
    setDeduction(String(data.deduction ?? 0));
    setBonus(String(data.bonus ?? 0));
    setRemarks(data.remarks ?? "");
  }, [data]);

  if (!data) return null;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <Pressable
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]}
          onPress={onClose}
        />
        <View
          style={[
            styles.modalBox,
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
            <View style={styles.header}>
              <Text style={[styles.eyebrow, { color: colors.goldText }]}>PAYROLL</Text>
              <Text style={[styles.heading, { color: colors.text }]}>Salary Payment</Text>
            </View>

            <InputField
              label="Paid Amount (Rs)"
              required
              keyboardType="numeric"
              value={paid}
              onChangeText={setPaid}
              iconLeft={<AppIcon name="wallet" size={18} color={colors.muted} />}
            />
            <InputField
              label="Cutting / Deduction (Rs)"
              keyboardType="numeric"
              value={deduction}
              onChangeText={setDeduction}
              iconLeft={<AppIcon name="minus" size={18} color={colors.muted} />}
            />
            <InputField
              label="Bonus (Rs)"
              keyboardType="numeric"
              value={bonus}
              onChangeText={setBonus}
              iconLeft={<AppIcon name="sparkles" size={18} color={colors.muted} />}
            />
            <InputField
              label="Remarks"
              placeholder="Optional note..."
              multiline
              value={remarks}
              onChangeText={setRemarks}
              iconLeft={<AppIcon name="file-text" size={18} color={colors.muted} />}
            />

            <View style={styles.btnRow}>
              <PrimaryButton title="Cancel" variant="secondary" onPress={onClose} style={{ flex: 1 }} />
              <PrimaryButton
                title="Save Payment"
                variant="gradient"
                onPress={() =>
                  onSave({
                    ...data,
                    paid: Number(paid),
                    deduction: Number(deduction),
                    bonus: Number(bonus),
                    remarks,
                  })
                }
                style={{ flex: 1.4 }}
              />
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: "flex-end" },
  modalBox: {
    maxHeight: "88%",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    paddingTop: 10,
  },
  handle: { width: 40, height: 4, borderRadius: 2, opacity: 0.35, alignSelf: "center", marginBottom: 12 },
  header: { paddingHorizontal: 20, marginBottom: 14 },
  eyebrow: { fontSize: 10, fontWeight: "800", letterSpacing: 1.4 },
  heading: { fontSize: 22, fontWeight: "800", letterSpacing: -0.4, marginTop: 3 },
  btnRow: { flexDirection: "row", gap: 10, marginTop: 10, paddingHorizontal: 20 },
});
