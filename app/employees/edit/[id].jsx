import AsyncStorage from "@react-native-async-storage/async-storage";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AppIcon from "../../../components/AppIcon";
import Header from "../../../components/header";
import InputField from "../../../components/input";
import { LoadingState, PrimaryButton } from "../../../components/ui";
import { API_ROOT } from "../../../lib/config.js";
import { cloudList, saveCloudEmployee } from "../../../lib/cloud-data";
import { firebaseConfigured } from "../../../lib/firebase";
import { useAppTheme } from "../../../lib/theme";

const BASE_URL = API_ROOT;

export default function EditEmployee() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { colors, shadow } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [salary, setSalary] = useState("");
  const [address, setAddress] = useState("");

  const [photo, setPhoto] = useState(null);
  const [existingPhoto, setExistingPhoto] = useState(null);

  const fetchEmployee = useCallback(async () => {
    try {
      if (firebaseConfigured) {
        const employee = (await cloudList("employees")).find(
          (row) => String(row.id) === String(id)
        );
        if (!employee) throw new Error("Employee no longer exists.");
        setName(employee.name || "");
        setPhone(employee.phone || "");
        setSalary(String(employee.salary || ""));
        setAddress(employee.address || "");
        setExistingPhoto(employee.photo || null);
        return;
      }

      const token = await AsyncStorage.getItem("token");
      const res = await fetch(`${BASE_URL}/employee/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      const employee = data.Employee;

      setName(employee.name || "");
      setPhone(employee.phone || "");
      setSalary(String(employee.salary || ""));
      setAddress(employee.address || "");
      setExistingPhoto(
        employee.photo ? `${BASE_URL.replace("/api", "")}/storage/${employee.photo}` : null
      );
    } catch (err) {
      console.log("Fetch Error:", err);
      Alert.alert("Could not load employee", err.message || "Unable to fetch employee.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchEmployee();
  }, [fetchEmployee]);

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.7,
    });
    if (!result.canceled) setPhoto(result.assets[0]);
  };

  const update = async () => {
    if (!name || !phone) return Alert.alert("Error", "Name & Phone required");

    try {
      setSaving(true);
      if (firebaseConfigured) {
        await saveCloudEmployee({ name, phone, salary, address, photo }, id);
        Alert.alert("Success", "Employee updated successfully!");
        router.back();
        return;
      }

      const token = await AsyncStorage.getItem("token");

      const form = new FormData();
      form.append("name", name);
      form.append("phone", phone);
      form.append("salary", salary);
      form.append("address", address);
      form.append("_method", "PUT");

      if (photo) {
        form.append("photo", {
          uri: photo.uri,
          name: `employee_${Date.now()}.jpg`,
          type: "image/jpeg",
        });
      }

      const res = await fetch(`${BASE_URL}/employee/${id}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });

      const data = await res.json();
      if (data.Message || data.message) {
        Alert.alert("Success", "Employee updated successfully!");
        router.back();
      }
    } catch (err) {
      console.log("Update Error:", err);
      Alert.alert("Could not update employee", err.message || "Update failed.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
        <Header title="Edit Employee" showBack />
        <LoadingState label="Loading employee..." />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
      <Header title="Edit Employee" showBack />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.content,
            { paddingBottom: Math.max(insets.bottom, 20) + 24 },
          ]}
        >
          <View
            style={[
              styles.card,
              shadow.sm,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Pressable onPress={pickImage} style={styles.photoBox}>
              <View style={[styles.photoWrap, { borderColor: colors.goldBorder }]}>
                <Image
                  source={
                    photo
                      ? { uri: photo.uri }
                      : existingPhoto
                      ? { uri: existingPhoto }
                      : require("../../../assets/images/placeholder.jpg")
                  }
                  style={styles.photo}
                />
              </View>
              <View style={[styles.pickBadge, { backgroundColor: colors.primarySoft }]}>
                <AppIcon name="image-plus" size={14} color={colors.primary} />
                <Text style={[styles.pickText, { color: colors.primary }]}>Change photo</Text>
              </View>
            </Pressable>

            <InputField
              label="Full Name"
              required
              value={name}
              onChangeText={setName}
              placeholder="Employee name"
              iconLeft={<AppIcon name="user" size={18} color={colors.muted} />}
            />
            <InputField
              label="Phone Number"
              required
              value={phone}
              onChangeText={setPhone}
              placeholder="03XX-XXXXXXX"
              keyboardType="phone-pad"
              iconLeft={<AppIcon name="phone" size={18} color={colors.muted} />}
            />
            <InputField
              label="Monthly Salary"
              value={salary}
              onChangeText={setSalary}
              placeholder="0"
              keyboardType="numeric"
              iconLeft={<AppIcon name="payments" size={18} color={colors.muted} />}
            />
            <InputField
              label="Address"
              value={address}
              onChangeText={setAddress}
              placeholder="Full address"
              multiline
              iconLeft={<AppIcon name="location" size={18} color={colors.muted} />}
            />

            <View style={{ paddingHorizontal: 20, marginTop: 8 }}>
              <PrimaryButton
                title={saving ? "Updating..." : "Update Employee"}
                variant="gradient"
                size="lg"
                loading={saving}
                onPress={update}
              />
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16 },
  card: { borderRadius: 22, borderWidth: 1, paddingVertical: 20 },
  photoBox: { alignItems: "center", marginBottom: 18 },
  photoWrap: { width: 100, height: 100, borderRadius: 30, borderWidth: 2, overflow: "hidden" },
  photo: { width: "100%", height: "100%" },
  pickBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    marginTop: 10,
  },
  pickText: { fontSize: 12, fontWeight: "700" },
});
