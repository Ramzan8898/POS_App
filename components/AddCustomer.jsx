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

export default function AddCustomer({ onSuccess, onClose }) {
  const { colors } = useAppTheme();
  const [image, setImage] = useState(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [balance, setBalance] = useState("");
  const [shopname, setShopName] = useState("");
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
    if (!name.trim() || (!firebaseConfigured && !phone.trim())) {
      return Alert.alert(
        "Required",
        firebaseConfigured
          ? "Customer name is required."
          : "Customer name & phone are required!"
      );
    }

    try {
      setSaving(true);
      if (firebaseConfigured) {
        const created = await saveCloudParty(
          { name: name.trim(), phone: phone.trim(), address: address.trim(), shopname: shopname.trim() },
          'customer'
        );
        Alert.alert('Success', 'Customer added.');
        onSuccess?.(created);
        onClose?.();
        return;
      }
      const token = await AsyncStorage.getItem("token");
      const form = new FormData();

      form.append("name", name);
      form.append("phone", phone);
      form.append("address", address);
      form.append("balance", balance);
      form.append("shopname", shopname);

      if (image) {
        form.append("photo", {
          uri: image.uri,
          type: "image/jpeg",
          name: `customer_${Date.now()}.jpg`,
        });
      }

      const response = await fetch(`${BASE_URL}/customer/store`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
          "Content-Type": "multipart/form-data",
        },
        body: form,
      });

      const data = await response.json();

      if (data.success || data.Message) {
        Alert.alert("Success", "Customer added!");
        onSuccess?.();
        onClose?.();
      } else {
        Alert.alert("Error", "Failed to add customer");
      }
    } catch (err) {
      console.log("ERR =>", err);
      Alert.alert("Error", "Something went wrong");
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={[styles.eyebrow, { color: colors.goldText }]}>NEW ACCOUNT</Text>
        <Text style={[styles.heading, { color: colors.text }]}>Add Customer</Text>
      </View>

      <Pressable onPress={pickImage} style={styles.imageRow}>
        <View style={[styles.avatarWrap, { borderColor: colors.goldBorder, backgroundColor: colors.primarySoft }]}>
          <Image
            source={image ? { uri: image.uri } : require("../assets/images/placeholder.jpg")}
            style={styles.profile}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.photoTitle, { color: colors.text }]}>Profile photo</Text>
          <Text style={[styles.photoSub, { color: colors.textSecondary }]}>
            {image ? "Tap to replace image" : "Optional · Tap to choose from gallery"}
          </Text>
        </View>
        <View style={[styles.browseChip, { backgroundColor: colors.primarySoft }]}>
          <AppIcon name="image-plus" size={16} color={colors.primary} />
        </View>
      </Pressable>

      <InputField
        label="Full Name"
        placeholder="Enter customer name"
        value={name}
        onChangeText={setName}
        iconLeft={<AppIcon name="user" size={18} color={colors.muted} />}
      />
      <InputField
        label="Opening Balance (Udhaar)"
        placeholder="0"
        value={balance}
        keyboardType="numeric"
        onChangeText={setBalance}
        iconLeft={<AppIcon name="money" size={18} color={colors.muted} />}
      />
      <InputField
        label="Shop Name"
        placeholder="Enter shop or pharmacy name"
        value={shopname}
        onChangeText={setShopName}
        iconLeft={<AppIcon name="shop" size={18} color={colors.muted} />}
      />
      <InputField
        label={firebaseConfigured ? "Phone Number (optional)" : "Phone Number"}
        placeholder="03XX-XXXXXXX"
        value={phone}
        keyboardType="phone-pad"
        onChangeText={setPhone}
        iconLeft={<AppIcon name="phone" size={18} color={colors.muted} />}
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
          title={saving ? "Saving..." : "Save Customer"}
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
