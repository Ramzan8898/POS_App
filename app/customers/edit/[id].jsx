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

export default function EditCustomer() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { colors, shadow } = useAppTheme();
  const insets = useSafeAreaInsets();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [balance, setBalance] = useState("");
  const [shopname, setShopName] = useState("");
  const [address, setAddress] = useState("");

  const [photo, setPhoto] = useState(null);
  const [existingPhoto, setExistingPhoto] = useState(null);

  const fetchCustomer = useCallback(async () => {
    try {
      if (firebaseConfigured) {
        const row = (await cloudList("customers")).find(p => String(p.id) === String(id));
        if (!row) throw new Error("Record not found.");
        setName(row.name || "");
        setPhone(row.phone || "");
        setAddress(row.address || "");
        return;
      }
      const token = await AsyncStorage.getItem("token");
      const res = await fetch(`${BASE_URL}/customer/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const { Customer } = await res.json();

      setName(Customer.name || "");
      setPhone(Customer.phone || "");
      setBalance(String(Customer.balance ?? ""));
      setShopName(Customer.shopname ?? "");
      setAddress(Customer.address ?? "");

      if (Customer.photo) {
        setExistingPhoto(`${BASE_URL.replace("/api", "")}/storage/${Customer.photo}`);
      }
    } catch {
      Alert.alert("Error", "Unable to fetch customer!");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchCustomer();
  }, [fetchCustomer]);

  const pickImage = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.7,
    });
    if (!res.canceled) setPhoto(res.assets[0]);
  };

  const updateCustomer = async () => {
    if (!name || !phone) {
      return Alert.alert("Validation", "Name & Phone required!");
    }

    try {
      setSaving(true);
      if (firebaseConfigured) {
        await saveCloudParty({ name, phone, address }, "customer", id);
        Alert.alert("Updated", "Customer updated successfully.");
        router.back();
        return;
      }
      const token = await AsyncStorage.getItem("token");

      const form = new FormData();
      form.append("name", name);
      form.append("phone", phone);
      form.append("balance", balance);
      form.append("shopname", shopname);
      form.append("address", address);
      form.append("_method", "PUT");

      if (photo) {
        form.append("photo", {
          uri: photo.uri,
          type: "image/jpeg",
          name: `customer_${Date.now()}.jpg`,
        });
      }

      const res = await fetch(`${BASE_URL}/customer/${id}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });

      const data = await res.json();
      if (data.Message || data.success) {
        Alert.alert("Done!", "Customer updated successfully");
        router.back();
      } else {
        Alert.alert("Error", data.error ?? "Update failed!");
      }
    } catch {
      Alert.alert("Error", "Something went wrong!");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
        <Header title="Edit Customer" showBack />
        <LoadingState label="Loading customer..." />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
      <Header title="Edit Customer" showBack />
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
              placeholder="Customer name"
              iconLeft={<AppIcon name="user" size={18} color={colors.muted} />}
            />
            <InputField
              label="Balance (Udhaar)"
              value={balance}
              onChangeText={setBalance}
              placeholder="0"
              keyboardType="numeric"
              iconLeft={<AppIcon name="money" size={18} color={colors.muted} />}
            />
            <InputField
              label="Shop Name"
              value={shopname}
              onChangeText={setShopName}
              placeholder="Shop name"
              iconLeft={<AppIcon name="shop" size={18} color={colors.muted} />}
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
              label="Address"
              value={address}
              onChangeText={setAddress}
              placeholder="Full address"
              multiline
              iconLeft={<AppIcon name="location" size={18} color={colors.muted} />}
            />

            <View style={{ paddingHorizontal: 20, marginTop: 8 }}>
              <PrimaryButton
                title={saving ? "Updating..." : "Update Customer"}
                variant="gradient"
                size="lg"
                loading={saving}
                onPress={updateCustomer}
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
