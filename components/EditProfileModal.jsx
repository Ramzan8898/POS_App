import * as ImagePicker from "expo-image-picker";
import { useEffect, useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { resolveMediaUrl, useAppTheme } from "../lib/theme";
import AppIcon from "./AppIcon";
import InputField from "./input";
import { PrimaryButton } from "./ui";

export default function EditProfileModal({ visible, user, onClose, onSave }) {
  const { colors, shadow } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState("");
  const [username, setUserName] = useState("");
  const [email, setEmail] = useState("");
  const [photo, setPhoto] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible && user) {
      setName(user.name || "");
      setUserName(user.username || "");
      setEmail(user.email || "");
      setPhoto(user.photo || null);
    }
  }, [visible, user]);

  const pickImage = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      allowsEditing: true,
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
    });
    if (!res.canceled) setPhoto(res.assets[0].uri);
  };

  const handleSave = async () => {
    setSaving(true);
    const ok = await onSave({ name, username, email, photo });
    setSaving(false);
    if (ok) onClose();
  };

  const resolvedPhoto = resolveMediaUrl(photo);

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
              <Text style={[styles.eyebrow, { color: colors.goldText }]}>ACCOUNT SETTINGS</Text>
              <Text style={[styles.title, { color: colors.text }]}>Edit Profile</Text>
            </View>

            <Pressable onPress={pickImage} style={styles.center}>
              <View style={[styles.avatarWrap, { borderColor: colors.goldBorder, backgroundColor: colors.primarySoft }]}>
                <Image
                  source={
                    resolvedPhoto
                      ? { uri: resolvedPhoto }
                      : require("../assets/images/placeholder.jpg")
                  }
                  style={styles.avatar}
                />
              </View>
              <View style={[styles.changeBadge, { backgroundColor: colors.primarySoft }]}>
                <AppIcon name="image-plus" size={14} color={colors.primary} />
                <Text style={[styles.changePhoto, { color: colors.primary }]}>Change photo</Text>
              </View>
            </Pressable>

            <InputField
              label="Full Name"
              required
              value={name}
              onChangeText={setName}
              placeholder="Your full name"
              iconLeft={<AppIcon name="user" size={18} color={colors.muted} />}
            />
            <InputField
              label="Username"
              value={username}
              onChangeText={setUserName}
              placeholder="Username"
              autoCapitalize="none"
              iconLeft={<AppIcon name="account-circle-outline" size={18} color={colors.muted} />}
            />
            <InputField
              label="Email Address"
              value={email}
              onChangeText={setEmail}
              placeholder="you@business.com"
              keyboardType="email-address"
              autoCapitalize="none"
              iconLeft={<AppIcon name="email-outline" size={18} color={colors.muted} />}
            />

            <View style={styles.row}>
              <PrimaryButton title="Cancel" variant="secondary" onPress={onClose} style={{ flex: 1 }} />
              <PrimaryButton
                title={saving ? "Saving..." : "Save changes"}
                variant="gradient"
                loading={saving}
                onPress={handleSave}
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
    maxHeight: "90%",
    paddingTop: 10,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
  },
  handle: { width: 40, height: 4, borderRadius: 2, opacity: 0.35, alignSelf: "center", marginBottom: 12 },
  header: { paddingHorizontal: 20, marginBottom: 12 },
  eyebrow: { fontSize: 10, fontWeight: "800", letterSpacing: 1.4 },
  title: { fontSize: 22, fontWeight: "800", letterSpacing: -0.4, marginTop: 3 },
  center: { alignItems: "center", marginVertical: 14 },
  avatarWrap: { width: 92, height: 92, borderRadius: 28, borderWidth: 2, overflow: "hidden" },
  avatar: { width: "100%", height: "100%" },
  changeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    marginTop: 10,
  },
  changePhoto: { fontSize: 12, fontWeight: "700" },
  row: { flexDirection: "row", gap: 10, marginTop: 10, paddingHorizontal: 20 },
});
