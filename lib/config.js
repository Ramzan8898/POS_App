const configuredUrl = process.env.EXPO_PUBLIC_API_URL || "http://192.168.1.17:8000/api";
export const API_ROOT = configuredUrl.replace(/\/$/, "");
export const API_ORIGIN = API_ROOT.replace(/\/api$/, "");
