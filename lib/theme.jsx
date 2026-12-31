import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { Platform, useColorScheme } from "react-native";
import { API_ORIGIN } from "./config";

const palette = {
  light: {
    canvas: "#F4F6FA",
    canvasAlt: "#ECEFF6",
    surface: "#FFFFFF",
    surfaceAlt: "#F1F4F9",
    surfaceRaised: "#FFFFFF",
    surfaceMuted: "#E8ECF4",
    border: "#E1E6F0",
    borderStrong: "#CBD3E3",
    text: "#0E1A30",
    textSecondary: "#4B5873",
    muted: "#7D89A1",
    primary: "#0F2B5B",
    primaryDeep: "#0A1D40",
    primaryMid: "#1B3D78",
    primaryPressed: "#16356A",
    primarySoft: "#EBF0F9",
    onPrimary: "#FFFFFF",
    gold: "#CDA04D",
    goldStrong: "#B17D28",
    goldText: "#805514",
    goldSoft: "#FDF6E3",
    goldBorder: "rgba(205,160,77,0.34)",
    champagne: "#F5D884",
    success: "#14804A",
    successSoft: "#E6F5ED",
    warning: "#B87314",
    warningSoft: "#FEF3DD",
    danger: "#C93B3B",
    dangerSoft: "#FDECEC",
    dangerBorder: "#F5CCCC",
    info: "#1D5BA6",
    infoSoft: "#EAF2FD",
    overlay: "rgba(7,15,32,0.54)",
    nav: "rgba(255,255,255,0.92)",
    navBorder: "rgba(15,43,91,0.09)",
    heroStart: "#0B1F44",
    heroMid: "#133166",
    heroEnd: "#1F3F75",
    heroText: "#F8FAFE",
    heroMuted: "#C2CFE6",
    shadowColor: "#0E1F3F",
  },
  dark: {
    canvas: "#070E1E",
    canvasAlt: "#0B152A",
    surface: "#101B32",
    surfaceAlt: "#172542",
    surfaceRaised: "#14223E",
    surfaceMuted: "#1E2E4F",
    border: "rgba(220,230,248,0.09)",
    borderStrong: "rgba(245,216,132,0.22)",
    text: "#F4F7FC",
    textSecondary: "#A8B6CE",
    muted: "#7282A0",
    primary: "#D6A853",
    primaryDeep: "#B98A36",
    primaryMid: "#E5C174",
    primaryPressed: "#F5D884",
    primarySoft: "rgba(214,168,83,0.14)",
    onPrimary: "#081124",
    gold: "#D6A853",
    goldStrong: "#F5D884",
    goldText: "#F5D884",
    goldSoft: "rgba(214,168,83,0.15)",
    goldBorder: "rgba(245,216,132,0.28)",
    champagne: "#F5D884",
    success: "#3CD084",
    successSoft: "rgba(60,208,132,0.14)",
    warning: "#F5B84B",
    warningSoft: "rgba(245,184,75,0.15)",
    danger: "#F87171",
    dangerSoft: "rgba(248,113,113,0.14)",
    dangerBorder: "rgba(248,113,113,0.28)",
    info: "#6BA8F6",
    infoSoft: "rgba(107,168,246,0.14)",
    overlay: "rgba(2,6,15,0.72)",
    nav: "rgba(14,24,46,0.92)",
    navBorder: "rgba(245,216,132,0.16)",
    heroStart: "#0E1A33",
    heroMid: "#13264A",
    heroEnd: "#0F2B5B",
    heroText: "#F7FAFF",
    heroMuted: "#AFC0DC",
    shadowColor: "#000000",
  },
};

export const radius = {
  xs: 8,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 22,
  xxl: 28,
  pill: 999,
};

export function makeShadows(mode) {
  const dark = mode === "dark";
  const color = dark ? "#000000" : "#0E1F3F";
  return {
    none: {},
    sm: Platform.select({
      ios: { shadowColor: color, shadowOffset: { width: 0, height: 2 }, shadowOpacity: dark ? 0.28 : 0.055, shadowRadius: 8 },
      android: { elevation: dark ? 3 : 2 },
      default: { shadowColor: color, shadowOffset: { width: 0, height: 2 }, shadowOpacity: dark ? 0.28 : 0.055, shadowRadius: 8 },
    }),
    md: Platform.select({
      ios: { shadowColor: color, shadowOffset: { width: 0, height: 6 }, shadowOpacity: dark ? 0.36 : 0.085, shadowRadius: 16 },
      android: { elevation: dark ? 6 : 4 },
      default: { shadowColor: color, shadowOffset: { width: 0, height: 6 }, shadowOpacity: dark ? 0.36 : 0.085, shadowRadius: 16 },
    }),
    lg: Platform.select({
      ios: { shadowColor: color, shadowOffset: { width: 0, height: 12 }, shadowOpacity: dark ? 0.45 : 0.14, shadowRadius: 24 },
      android: { elevation: dark ? 10 : 8 },
      default: { shadowColor: color, shadowOffset: { width: 0, height: 12 }, shadowOpacity: dark ? 0.45 : 0.14, shadowRadius: 24 },
    }),
  };
}

export function formatCurrency(value, { prefix = "Rs ", decimals = 0 } = {}) {
  const num = Number(value);
  const safe = Number.isFinite(num) ? num : 0;
  const abs = Math.abs(safe).toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return `${safe < 0 ? "-" : ""}${prefix}${abs}`;
}

export function resolveMediaUrl(value) {
  if (!value || typeof value !== "string") return null;
  if (/^(https?:|file:|content:|data:)/i.test(value)) return value;
  return `${API_ORIGIN}/storage/${value.replace(/^\/+/, "")}`;
}

export function getInitials(name, fallback = "G") {
  const clean = String(name || "").trim();
  if (!clean) return fallback;
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const systemScheme = useColorScheme();
  const [preference, setPreference] = useState("system");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem("app-theme")
      .then((value) => {
        if (["light", "dark", "system"].includes(value)) setPreference(value);
      })
      .finally(() => setReady(true));
  }, []);

  const mode = preference === "system" ? (systemScheme === "dark" ? "dark" : "light") : preference;

  const value = useMemo(
    () => ({
      mode,
      isDark: mode === "dark",
      preference,
      colors: palette[mode],
      shadow: makeShadows(mode),
      radius,
      ready,
      setPreference: async (next) => {
        if (!["light", "dark", "system"].includes(next)) return;
        setPreference(next);
        await AsyncStorage.setItem("app-theme", next);
      },
    }),
    [mode, preference, ready]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("useAppTheme must be used within ThemeProvider");
  return value;
}
