import { saveCloudParty } from "../lib/cloud-data";
import { firebaseConfigured } from "../lib/firebase";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import { Alert, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { API_ROOT } from "../lib/config.js";
import { useAppTheme } from "../lib/theme";
import AppIcon from "./AppIcon";
import InputField from "./input";
import { PrimaryButton } from "./ui";

const BASE_URL = API_ROOT;

export default function AddSupplier({ onSuccess, onClose }) {
  const { colors } = useAppTheme();
  const [image, setImage] = useState(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [type, setType] = useState("");
  const [address, setAddress] = useState("");
  const [saving, setSaving] = useState(false);

  const pickImage = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.7,
    });
    if (!res.canceled) setImage(res.assets[0]);
  };

  const handleSave = async () => {
    if (!name || !phone) {
      return Alert.alert("Required", "Supplier name & phone are required!");
    }

    try {
      setSaving(true);
      if (firebaseConfigured) {
        await saveCloudParty({ name, phone, address }, 'supplier');
        Alert.alert('Success', 'Supplier added.'); onSuccess?.(); onClose?.(); return;
      }
      const token = await AsyncStorage.getItem("token");

      const form = new FormData();
      form.append("name", name);
      form.append("phone", phone);
      form.append("type", type);
      form.append("address", address);

      if (image) {
        form.append("photo", {
          uri: image.uri,
          type: "image/jpeg",
          name: `supplier_${Date.now()}.jpg`,
        });
      }

      const res = await fetch(`${BASE_URL}/supplier/store`, {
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
        Alert.alert("Success", "Supplier added successfully!");
        onSuccess?.();
        onClose?.();
      } else {
        Alert.alert("Error", "Unable to add supplier!");
      }
    } catch (e) {
      console.log("STORE ERROR:", e);
      Alert.alert("Error", "Something went wrong");
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={[styles.eyebrow, { color: colors.goldText }]}>VENDOR PARTNER</Text>
        <Text style={[styles.heading, { color: colors.text }]}>Add Supplier</Text>
      </View>

      <Pressable onPress={pickImage} style={styles.imageRow}>
        <View style={[styles.avatarWrap, { borderColor: colors.goldBorder, backgroundColor: colors.primarySoft }]}>
          <Image
            source={image ? { uri: image.uri } : require("../assets/images/placeholder.jpg")}
            style={styles.profile}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.photoTitle, { color: colors.text }]}>Supplier photo</Text>
          <Text style={[styles.photoSub, { color: colors.textSecondary }]}>
            {image ? "Tap to replace image" : "Optional · Tap to choose from gallery"}
          </Text>
        </View>
        <View style={[styles.browseChip, { backgroundColor: colors.primarySoft }]}>
          <AppIcon name="image-plus" size={16} color={colors.primary} />
        </View>
      </Pressable>

      <InputField
        label="Supplier Name"
        placeholder="Enter supplier name"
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
        placeholder="e.g. Distributor, Wholesaler"
        value={type}
        onChangeText={setType}
        iconLeft={<AppIcon name="category" size={18} color={colors.muted} />}
      />
      <InputField
        label="Address"
        placeholder="Enter full address"
        value={address}
        multiline
        onChangeText={setAddress}
        iconLeft={<AppIcon name="location" size={18} color={colors.muted} />}
      />

      <View style={styles.btnRow}>
        <PrimaryButton title="Cancel" variant="secondary" onPress={onClose} style={{ flex: 1 }} />
        <PrimaryButton
          title={saving ? "Saving..." : "Save Supplier"}
          variant="gradient"
          loading={saving}
          onPress={handleSave}
          style={{ flex: 1.4 }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingVertical: 14 },
  header: { paddingHorizontal: 20, marginBottom: 16 },
  eyebrow: { fontSize: 10, fontWeight: "800", letterSpacing: 1.4 },
  heading: { fontSize: 22, fontWeight: "800", letterSpacing: -0.4, marginTop: 3 },
  imageRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    marginBottom: 18,
    gap: 13,
  },
  avatarWrap: {
    width: 62,
    height: 62,
    borderRadius: 20,
    borderWidth: 1.5,
    overflow: "hidden",
  },
  profile: { width: "100%", height: "100%" },
  photoTitle: { fontSize: 14, fontWeight: "700" },
  photoSub: { fontSize: 12, marginTop: 2 },
  browseChip: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  btnRow: { flexDirection: "row", gap: 10, marginTop: 10, paddingHorizontal: 20 },
});
