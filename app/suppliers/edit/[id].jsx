import { cloudList, saveCloudParty } from "../../../lib/cloud-data";
import { firebaseConfigured } from "../../../lib/firebase";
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
import { useAppTheme } from "../../../lib/theme";

const BASE_URL = API_ROOT;

export default function EditSupplier() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { colors, shadow } = useAppTheme();
  const insets = useSafeAreaInsets();

  const [image, setImage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [type, setType] = useState("");
  const [address, setAddress] = useState("");

  const fetchSupplier = useCallback(async () => {
    try {
      if (firebaseConfigured) {
        const row = (await cloudList("suppliers")).find(p => String(p.id) === String(id));
        if (!row) throw new Error("Record not found.");
        setName(row.name || "");
        setPhone(row.phone || "");
        setAddress(row.address || "");
        return;
      }
      const token = await AsyncStorage.getItem("token");
      const res = await fetch(`${BASE_URL}/supplier/edit/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();

      if (data.Supplier) {
        const s = data.Supplier;
        setName(s.name || "");
        setPhone(s.phone || "");
        setType(s.type ?? "");
        setAddress(s.address ?? "");

        if (s.photo) {
          setImage({ uri: `${BASE_URL.replace("/api", "")}/storage/${s.photo}` });
        }
      }
    } catch (e) {
      console.log("FETCH EDIT ERROR:", e);
      Alert.alert("Error", "Unable to load supplier data");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchSupplier();
  }, [fetchSupplier]);

  const pickImage = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.7,
    });
    if (!res.canceled) setImage(res.assets[0]);
  };

  const handleUpdate = async () => {
    if (!name || !phone) {
      return Alert.alert("Required", "Name & Phone are required!");
    }

    try {
      setSaving(true);
      if (firebaseConfigured) {
        await saveCloudParty({ name, phone, address }, "supplier", id);
        Alert.alert("Updated", "Supplier updated successfully.");
        router.back();
        return;
      }
      const token = await AsyncStorage.getItem("token");

      const form = new FormData();
      form.append("_method", "PUT");
      form.append("name", name);
      form.append("phone", phone);
      form.append("type", type);
      form.append("address", address);

      if (image && !image.uri.startsWith("http")) {
        form.append("photo", {
          uri: image.uri,
          type: "image/jpeg",
          name: `supplier_${Date.now()}.jpg`,
        });
      }

      const res = await fetch(`${BASE_URL}/supplier/${id}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
          "Content-Type": "multipart/form-data",
        },
        body: form,
      });

      const data = await res.json();
      if (data.Message === "Success") {
        Alert.alert("Updated", "Supplier updated successfully!");
        router.back();
      }
    } catch {
      Alert.alert("Error", "Update failed!");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
        <Header title="Edit Supplier" showBack />
        <LoadingState label="Loading supplier..." />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
      <Header title="Edit Supplier" showBack />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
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
                    image
                      ? { uri: image.uri }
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
              label="Supplier Name"
              placeholder="Name"
              value={name}
              onChangeText={setName}
              iconLeft={<AppIcon name="user" size={18} color={colors.muted} />}
            />
            <InputField
              label="Phone Number"
              placeholder="03XX-XXXXXXX"
              value={phone}
              keyboardType="phone-pad"
              onChangeText={setPhone}
              iconLeft={<AppIcon name="phone" size={18} color={colors.muted} />}
            />
            <InputField
              label="Supplier Type"
              placeholder="Distributor / Wholesaler"
              value={type}
              onChangeText={setType}
              iconLeft={<AppIcon name="category" size={18} color={colors.muted} />}
            />
            <InputField
              label="Address"
              placeholder="Full address"
              value={address}
              multiline
              onChangeText={setAddress}
              iconLeft={<AppIcon name="location" size={18} color={colors.muted} />}
            />

            <View style={{ paddingHorizontal: 20, marginTop: 8 }}>
              <PrimaryButton
                title={saving ? "Updating..." : "Update Supplier"}
                variant="gradient"
                size="lg"
                loading={saving}
                onPress={handleUpdate}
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
