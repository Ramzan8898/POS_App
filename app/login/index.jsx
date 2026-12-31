import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Keyboard,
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
import { FormWaves } from "../../components/LoginWaves";
import { API_ROOT } from "../../lib/config.js";
import { useAppTheme } from "../../lib/theme";
import { cloudLogin, cloudRegister, cloudResetPassword } from "../../lib/cloud-data";
import { firebaseConfigured } from "../../lib/firebase";

const API_URL = `${API_ROOT}/login`;

export default function LoginScreen() {
  const router = useRouter();
  const scrollRef = useRef(null);
  const { colors, isDark } = useAppTheme();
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
        <FormWaves colors={colors} compact={isSignup} />
        <ScrollView
          ref={scrollRef}
          style={styles.scrollView}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          nestedScrollEnabled
          showsVerticalScrollIndicator
        >
          <View style={styles.authContent}>
          <View style={styles.logoArea}>
            <BrandEmblem size={60} navyColor={isDark ? "#FFFFFF" : colors.primary} curveColor={colors.champagne} />
            <Text style={[styles.logoLabel, { color: colors.text }]}>Wholesale Retail</Text>
          </View>
          <View style={styles.form}>
            <Text style={[styles.formEyebrow, { color: colors.goldText }]}>ACCOUNT ACCESS</Text>
            <Text style={[styles.heading, { color: colors.text }]}>
              {isSignup ? "Create your account" : "Welcome back!"}
            </Text>
            <Text style={[styles.description, { color: colors.textSecondary }]}>
              {firebaseConfigured
                ? isSignup
                  ? "Use the same email and password to sign in on desktop and mobile."
                  : "Sign in to continue to your business workspace."
                : "Sign in with your store account."}
            </Text>

            {isSignup && (
              <>
                <Text style={[styles.label, { color: colors.text }]}>
                  Full name<Text style={styles.required}> *</Text>
                </Text>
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

                <Text style={[styles.label, { color: colors.text }]}>Username</Text>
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

            <Text style={[styles.label, { color: colors.text }]}>
              Email address<Text style={styles.required}> *</Text>
            </Text>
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

            <Text style={[styles.label, { color: colors.text }]}>
              Password<Text style={styles.required}> *</Text>
            </Text>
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
                <Text style={[styles.label, { color: colors.text }]}>
                  Confirm password<Text style={styles.required}> *</Text>
                </Text>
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

            {firebaseConfigured && !isSignup && (
              <Pressable
                onPress={handleResetPassword}
                disabled={resetBusy || busy}
                style={{ alignSelf: "flex-end", marginTop: 10, paddingVertical: 4 }}
              >
                <Text style={{ fontSize: 12, fontWeight: "600", color: isDark ? colors.goldStrong : colors.primary }}>
                  {resetBusy ? "Sending reset email..." : "Forgot password?"}
                </Text>
              </Pressable>
            )}

            <Pressable
              onPress={handleSubmit}
              disabled={busy}
              style={({ pressed }) => [
                styles.submitWrap,
                pressed && styles.pressed,
                busy && styles.disabled,
              ]}
            >
              <LinearGradient
                colors={isDark ? [colors.champagne, colors.gold] : [colors.heroStart, colors.heroEnd]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.submitGradient}
              >
                <View style={styles.submit}>
                  {busy ? (
                    <ActivityIndicator color={colors.onPrimary} />
                  ) : (
                    <>
                      <Text style={[styles.submitText, { color: colors.onPrimary }]}>
                        {isSignup ? "Create account" : "Sign in"}
                      </Text>
                      <View style={[styles.submitArrow, { backgroundColor: isDark ? "rgba(8,17,36,0.10)" : "rgba(255,255,255,0.13)" }]}>
                        <AppIcon name="arrow-right" size={19} color={colors.onPrimary} />
                      </View>
                    </>
                  )}
                </View>
              </LinearGradient>
            </Pressable>

            {firebaseConfigured && (
              <View style={styles.modePrompt}>
                <Text style={[styles.modePromptText, { color: colors.textSecondary }]}>
                  {isSignup ? "Already have an account? " : "New user? "}
                </Text>
                <Pressable
                  onPress={() => {
                    Keyboard.dismiss();
                    setMode(isSignup ? "login" : "signup");
                    setConfirmPassword("");
                    requestAnimationFrame(() => scrollRef.current?.scrollTo({ y: 0, animated: false }));
                  }}
                  hitSlop={8}
                >
                  <Text style={[styles.modePromptLink, { color: isDark ? colors.goldStrong : colors.primary }]}>
                    {isSignup ? "Sign in" : "Sign up"}
                  </Text>
                </Pressable>
              </View>
            )}
          </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scrollView: { flex: 1 },
  content: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 20,
  },
  authContent: {
    width: "100%",
    maxWidth: 440,
    alignSelf: "center",
    paddingHorizontal: 8,
    paddingVertical: 12,
  },
  logoArea: { alignItems: "center", marginBottom: 16 },
  logoLabel: { fontSize: 17, fontWeight: "800", letterSpacing: -0.3, marginTop: 8 },
  form: {
    paddingTop: 4,
  },
  formEyebrow: { fontSize: 10, fontWeight: "800", letterSpacing: 1.7, marginBottom: 6, textAlign: "center" },
  heading: { fontWeight: "800", fontSize: 25, letterSpacing: -0.6, textAlign: "center" },
  description: { fontSize: 14, lineHeight: 20, marginTop: 5, marginBottom: 12, textAlign: "center" },
  label: { fontSize: 13, fontWeight: "600", marginBottom: 6, marginTop: 12 },
  inputWrap: {
    height: 50,
    borderWidth: 1,
    borderRadius: 16,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    gap: 9,
  },
  input: { flex: 1, height: "100%", fontSize: 14, fontWeight: "500" },
  required: { color: "#FF7777", fontWeight: "800" },
  submitWrap: { marginTop: 18, borderRadius: 17, overflow: "hidden" },
  submitGradient: { height: 52, borderRadius: 17 },
  submit: {
    flex: 1,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  submitText: { fontWeight: "700", fontSize: 16, letterSpacing: 0.1 },
  submitArrow: { width: 32, height: 32, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  modePrompt: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 13,
  },
  modePromptText: { fontSize: 13 },
  modePromptLink: { fontSize: 13, fontWeight: "700" },
  pressed: { opacity: 0.88, transform: [{ scale: 0.99 }] },
  disabled: { opacity: 0.65 },
  version: {
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1,
    textAlign: "center",
    marginTop: 22,
  },
});
