import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import AppIcon from "../../components/AppIcon";
import BrandEmblem from "../../components/BrandEmblem";
import { API_ROOT } from "../../lib/config.js";
import { useAppTheme } from "../../lib/theme";
import { cloudLogin, cloudRegister, cloudResetPassword } from "../../lib/cloud-data";
import { firebaseConfigured } from "../../lib/firebase";

const API_URL = `${API_ROOT}/login`;

export default function LoginScreen() {
  const router = useRouter();
  const { colors, isDark, shadow } = useAppTheme();
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState(null);

  const isSignup = firebaseConfigured && mode === "signup";

  const handleSubmit = async () => {
    if (isSignup) {
      if (!name.trim() || !email.trim() || !password) {
        return Alert.alert("Missing details", "Enter your name, email, and password to create an account.");
      }
      if (password.length < 6) {
        return Alert.alert("Weak password", "Use at least 6 characters for your password.");
      }
      if (password !== confirmPassword) {
        return Alert.alert("Passwords do not match", "Re-enter the same password in both fields.");
      }
      setBusy(true);
      try {
        const session = await cloudRegister({
          name: name.trim(),
          username: username.trim(),
          email: email.trim(),
          password,
        });
        await AsyncStorage.multiSet([
          ["cloud-session", JSON.stringify(session)],
          ["token", "firebase"],
          ["user", JSON.stringify(session)],
        ]);
        router.replace("/(tabs)");
      } catch (error) {
        Alert.alert("Could not create account", error.message || "Please try again.");
      } finally {
        setBusy(false);
      }
      return;
    }

    if (!email.trim() || !password) {
      return Alert.alert("Missing details", "Enter your email and password to continue.");
    }
    setBusy(true);
    try {
      if (firebaseConfigured) {
        const session = await cloudLogin(email.trim(), password);
        await AsyncStorage.multiSet([["cloud-session", JSON.stringify(session)], ["token", "firebase"], ["user", JSON.stringify(session)]]);
        router.replace("/(tabs)");
        return;
      }
      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.token) {
        throw new Error(data.message || "Check your sign-in details and try again.");
      }
      await AsyncStorage.multiSet([
        ["token", data.token],
        ["user", JSON.stringify(data.user || {})],
      ]);
      router.replace("/(tabs)");
    } catch (error) {
      Alert.alert(
        "Could not sign in",
        error.message || "The server could not be reached. Check your connection and server address."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleResetPassword = async () => {
    const target = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(target)) {
      return Alert.alert("Enter your email", "Type your email address first so we can send a reset link.");
    }
    setResetBusy(true);
    try {
      await cloudResetPassword(target);
      Alert.alert("Reset link sent", `Check ${target} for instructions to reset your password.`);
    } catch (error) {
      Alert.alert("Could not send reset email", error.message || "Please try again.");
    } finally {
      setResetBusy(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Executive Hero Card */}
          <LinearGradient
            colors={[colors.heroStart, colors.heroMid, colors.heroEnd]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.banner, shadow.lg]}
          >
            <View style={styles.orbLarge} />
            <View style={styles.orbSmall} />

            <View style={styles.brandRow}>
              <View style={styles.brandIcon}>
                <BrandEmblem size={36} />
              </View>
              <View>
                <Text style={styles.brandName}>Wholesale Retail</Text>
                <Text style={styles.brandSub}>WHOLESALE & RETAIL</Text>
              </View>
            </View>

            <View style={{ marginTop: 28 }}>
              <Text style={styles.welcome}>
                Your business,{"\n"}in executive hands.
              </Text>
              <Text style={styles.bannerCopy}>
                Sales, inventory, staff attendance, and customer ledgers unified in one sleek workspace.
              </Text>
            </View>

            <View style={styles.bannerFooter}>
              <View style={styles.securePill}>
                <AppIcon name="shield-check-outline" size={14} color={colors.champagne} />
                <Text style={[styles.secure, { color: colors.champagne }]}>
                  ENCRYPTED ACCESS
                </Text>
              </View>
              <Text style={styles.liveLabel}>POS READY</Text>
            </View>
          </LinearGradient>

          {/* Form Surface */}
          <View
            style={[
              styles.form,
              shadow.md,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            {firebaseConfigured && (
              <View style={[styles.modeSwitch, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
                {[
                  { id: "login", label: "Sign in" },
                  { id: "signup", label: "Create account" },
                ].map((tab) => {
                  const active = mode === tab.id;
                  return (
                    <Pressable
                      key={tab.id}
                      onPress={() => {
                        setMode(tab.id);
                        setConfirmPassword("");
                      }}
                      style={[
                        styles.modeBtn,
                        active && {
                          backgroundColor: isDark ? colors.goldSoft : colors.primary,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.modeText,
                          {
                            color: active
                              ? isDark
                                ? colors.goldStrong
                                : "#FFFFFF"
                              : colors.textSecondary,
                          },
                        ]}
                      >
                        {tab.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}

            <View style={[styles.eyebrowPill, { backgroundColor: colors.goldSoft, borderColor: colors.goldBorder }]}>
              <Text style={[styles.eyebrow, { color: colors.goldText }]}>
                {isSignup ? "NEW ACCOUNT" : "WELCOME BACK"}
              </Text>
            </View>
            <Text style={[styles.heading, { color: colors.text }]}>
              {isSignup ? "Create shared account" : "Sign in to continue"}
            </Text>
            <Text style={[styles.description, { color: colors.textSecondary }]}>
              {firebaseConfigured
                ? isSignup
                  ? "Use the same email and password to sign in on both desktop and mobile."
                  : "Sign in with the same email and password used on the desktop app."
                : "Enter your staff credentials connected to the store server."}
            </Text>

            {isSignup && (
              <>
                <Text style={[styles.label, { color: colors.text }]}>Full name</Text>
                <View
                  style={[
                    styles.inputWrap,
                    {
                      backgroundColor: colors.surfaceAlt,
                      borderColor:
                        focusedField === "name"
                          ? isDark
                            ? colors.gold
                            : colors.primary
                          : colors.border,
                    },
                  ]}
                >
                  <AppIcon
                    name="user"
                    size={18}
                    color={focusedField === "name" ? colors.primary : colors.muted}
                  />
                  <TextInput
                    style={[styles.input, { color: colors.text }]}
                    value={name}
                    onChangeText={setName}
                    onFocus={() => setFocusedField("name")}
                    onBlur={() => setFocusedField(null)}
                    placeholder="Your full name"
                    placeholderTextColor={colors.muted}
                    autoCapitalize="words"
                    returnKeyType="next"
                  />
                </View>

                <Text style={[styles.label, { color: colors.text }]}>Username (optional)</Text>
                <View
                  style={[
                    styles.inputWrap,
                    {
                      backgroundColor: colors.surfaceAlt,
                      borderColor:
                        focusedField === "username"
                          ? isDark
                            ? colors.gold
                            : colors.primary
                          : colors.border,
                    },
                  ]}
                >
                  <AppIcon
                    name="account-circle-outline"
                    size={18}
                    color={focusedField === "username" ? colors.primary : colors.muted}
                  />
                  <TextInput
                    style={[styles.input, { color: colors.text }]}
                    value={username}
                    onChangeText={(v) => setUsername(v.toLowerCase())}
                    onFocus={() => setFocusedField("username")}
                    onBlur={() => setFocusedField(null)}
                    placeholder="Auto-generated if empty"
                    placeholderTextColor={colors.muted}
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="next"
                  />
                </View>
              </>
            )}

            <Text style={[styles.label, { color: colors.text }]}>Email address</Text>
            <View
              style={[
                styles.inputWrap,
                {
                  backgroundColor: colors.surfaceAlt,
                  borderColor:
                    focusedField === "email"
                      ? isDark
                        ? colors.gold
                        : colors.primary
                      : colors.border,
                },
              ]}
            >
              <AppIcon
                name="email-outline"
                size={18}
                color={focusedField === "email" ? colors.primary : colors.muted}
              />
              <TextInput
                style={[styles.input, { color: colors.text }]}
                value={email}
                onChangeText={setEmail}
                onFocus={() => setFocusedField("email")}
                onBlur={() => setFocusedField(null)}
                placeholder="you@business.com"
                placeholderTextColor={colors.muted}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="next"
              />
            </View>

            <Text style={[styles.label, { color: colors.text }]}>Password</Text>
            <View
              style={[
                styles.inputWrap,
                {
                  backgroundColor: colors.surfaceAlt,
                  borderColor:
                    focusedField === "password"
                      ? isDark
                        ? colors.gold
                        : colors.primary
                      : colors.border,
                },
              ]}
            >
              <AppIcon
                name="lock-outline"
                size={18}
                color={focusedField === "password" ? colors.primary : colors.muted}
              />
              <TextInput
                style={[styles.input, { color: colors.text }]}
                value={password}
                onChangeText={setPassword}
                onFocus={() => setFocusedField("password")}
                onBlur={() => setFocusedField(null)}
                placeholder={isSignup ? "At least 6 characters" : "Enter your password"}
                placeholderTextColor={colors.muted}
                secureTextEntry={!showPassword}
                returnKeyType={isSignup ? "next" : "go"}
                onSubmitEditing={isSignup ? undefined : handleSubmit}
              />
              <Pressable onPress={() => setShowPassword(!showPassword)} hitSlop={10}>
                <AppIcon
                  name={showPassword ? "eye-off-outline" : "eye-outline"}
                  size={18}
                  color={colors.muted}
                />
              </Pressable>
            </View>

            {isSignup && (
              <>
                <Text style={[styles.label, { color: colors.text }]}>Confirm password</Text>
                <View
                  style={[
                    styles.inputWrap,
                    {
                      backgroundColor: colors.surfaceAlt,
                      borderColor:
                        focusedField === "confirm"
                          ? isDark
                            ? colors.gold
                            : colors.primary
                          : colors.border,
                    },
                  ]}
                >
                  <AppIcon
                    name="lock-outline"
                    size={18}
                    color={focusedField === "confirm" ? colors.primary : colors.muted}
                  />
                  <TextInput
                    style={[styles.input, { color: colors.text }]}
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    onFocus={() => setFocusedField("confirm")}
                    onBlur={() => setFocusedField(null)}
                    placeholder="Repeat your password"
                    placeholderTextColor={colors.muted}
                    secureTextEntry={!showPassword}
                    returnKeyType="go"
                    onSubmitEditing={handleSubmit}
                  />
                </View>
              </>
            )}

            <Pressable
              onPress={handleSubmit}
              disabled={busy}
              style={({ pressed }) => [
                styles.submitWrap,
                shadow.md,
                pressed && styles.pressed,
                busy && styles.disabled,
              ]}
            >
              <LinearGradient
                colors={isDark ? [colors.champagne, colors.gold] : [colors.heroMid, colors.primaryDeep]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.submit}
              >
                {busy ? (
                  <ActivityIndicator color={isDark ? "#081124" : "#FFFFFF"} />
                ) : (
                  <>
                    <Text style={[styles.submitText, { color: isDark ? "#081124" : "#FFFFFF" }]}>
                      {isSignup ? "Create account" : "Sign in securely"}
                    </Text>
                    <View
                      style={[
                        styles.submitArrow,
                        {
                          backgroundColor: isDark
                            ? "rgba(8,17,36,0.14)"
                            : "rgba(255,255,255,0.16)",
                        },
                      ]}
                    >
                      <AppIcon
                        name="arrow-right"
                        size={18}
                        color={isDark ? "#081124" : "#FFFFFF"}
                      />
                    </View>
                  </>
                )}
              </LinearGradient>
            </Pressable>

            {firebaseConfigured && !isSignup && (
              <Pressable
                onPress={handleResetPassword}
                disabled={resetBusy || busy}
                style={{ alignSelf: "center", marginTop: 12, paddingVertical: 4 }}
              >
                <Text style={{ fontSize: 12.5, fontWeight: "700", color: isDark ? colors.goldStrong : colors.primary }}>
                  {resetBusy ? "Sending reset email..." : "Forgot password?"}
                </Text>
              </Pressable>
            )}

            <View
              style={[
                styles.help,
                { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
              ]}
            >
              <AppIcon name="information-outline" size={16} color={colors.muted} />
              <Text style={[styles.helpText, { color: colors.textSecondary }]}>
                {firebaseConfigured
                  ? "Accounts are synced live via Firebase Auth across desktop and mobile apps."
                  : "Connects automatically to the business server configured for this device."}
              </Text>
            </View>
          </View>

          <Text style={[styles.version, { color: colors.muted }]}>
            GEO MEDICAL STORE · BUSINESS MANAGER
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: {
    flexGrow: 1,
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 26,
    justifyContent: "center",
  },
  banner: {
    borderRadius: 26,
    padding: 24,
    overflow: "hidden",
    position: "relative",
  },
  orbLarge: {
    position: "absolute",
    width: 190,
    height: 190,
    borderRadius: 95,
    right: -55,
    top: -65,
    backgroundColor: "rgba(245,216,132,0.12)",
  },
  orbSmall: {
    position: "absolute",
    width: 110,
    height: 110,
    borderRadius: 55,
    left: -30,
    bottom: -40,
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  brandIcon: {
    width: 48,
    height: 48,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.96)",
    borderWidth: 1,
    borderColor: "rgba(245,216,132,0.45)",
    alignItems: "center",
    justifyContent: "center",
  },
  brandName: { fontSize: 16, fontWeight: "800", color: "#FFFFFF", letterSpacing: -0.2 },
  brandSub: { fontSize: 9, fontWeight: "800", color: "#F5D884", letterSpacing: 1.4, marginTop: 2 },
  welcome: {
    color: "#FFFFFF",
    fontSize: 30,
    lineHeight: 36,
    fontWeight: "800",
    letterSpacing: -0.8,
  },
  bannerCopy: {
    color: "#C6D3E8",
    fontSize: 13,
    lineHeight: 20,
    marginTop: 10,
    maxWidth: 300,
  },
  bannerFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 22,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.12)",
  },
  securePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: "rgba(245,216,132,0.12)",
  },
  secure: { fontSize: 9.5, fontWeight: "800", letterSpacing: 1.1 },
  liveLabel: { fontSize: 9.5, fontWeight: "700", color: "rgba(255,255,255,0.55)", letterSpacing: 1.2 },
  form: {
    borderWidth: 1,
    borderRadius: 24,
    padding: 22,
    marginTop: 16,
  },
  eyebrowPill: {
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  modeSwitch: {
    flexDirection: "row",
    padding: 4,
    borderRadius: 14,
    borderWidth: 1,
    gap: 4,
    marginBottom: 16,
  },
  modeBtn: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  modeText: {
    fontSize: 13,
    fontWeight: "700",
  },
  eyebrow: { fontSize: 9.5, fontWeight: "800", letterSpacing: 1.4 },
  heading: { fontWeight: "800", fontSize: 23, letterSpacing: -0.5, marginTop: 10 },
  description: { fontSize: 13, lineHeight: 19, marginTop: 5, marginBottom: 18 },
  label: { fontSize: 12, fontWeight: "700", marginBottom: 7, marginTop: 14 },
  inputWrap: {
    height: 52,
    borderWidth: 1.5,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    gap: 11,
  },
  input: { flex: 1, height: "100%", fontSize: 14, fontWeight: "500" },
  submitWrap: { marginTop: 22, borderRadius: 15 },
  submit: {
    height: 54,
    borderRadius: 15,
    paddingHorizontal: 18,
    alignItems: "center",
    justifyContent: "space-between",
    flexDirection: "row",
  },
  submitText: { fontWeight: "800", fontSize: 15, letterSpacing: 0.1 },
  submitArrow: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: { opacity: 0.88, transform: [{ scale: 0.99 }] },
  disabled: { opacity: 0.65 },
  help: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    marginTop: 16,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  helpText: { flex: 1, fontSize: 11.5, lineHeight: 16 },
  version: {
    fontSize: 9.5,
    fontWeight: "700",
    letterSpacing: 1.4,
    textAlign: "center",
    marginTop: 22,
  },
});
