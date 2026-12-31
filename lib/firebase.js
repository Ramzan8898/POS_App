import { getApps, initializeApp } from "firebase/app";
import { getAuth, initializeAuth, getReactNativePersistence, connectAuthEmulator } from "firebase/auth";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { collection, doc, getFirestore, connectFirestoreEmulator, runTransaction, serverTimestamp } from "firebase/firestore";

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

function initPrimaryAuth(firebaseApp) {
  if (!firebaseApp) return null;
  if (Platform.OS === "web") return getAuth(firebaseApp);
  try {
    return initializeAuth(firebaseApp, {
      persistence: getReactNativePersistence(AsyncStorage),
    });
  } catch {
    return getAuth(firebaseApp);
  }
}

export const firebaseConfigured = Object.values(firebaseConfig).every(Boolean);
const app = firebaseConfigured ? (getApps()[0] ?? initializeApp(firebaseConfig)) : null;

export const firebaseAuth = initPrimaryAuth(app);
export const firestore = app ? getFirestore(app) : null;

// Explicit opt-in for local verification. Never route a production project to the emulator.
if (process.env.EXPO_PUBLIC_USE_EMULATORS === '1') {
  if (firebaseConfig.projectId !== 'demo-wrm-sync') throw new Error('Emulator verification requires demo-wrm-sync.');
  if (firebaseAuth && firestore) {
    connectAuthEmulator(firebaseAuth, 'http://127.0.0.1:9199', { disableWarnings: true });
    connectFirestoreEmulator(firestore, '127.0.0.1', 8189);
  }
}

export function getSecondaryFirebase() {
  if (!firebaseConfigured) throw new Error("Firebase is not configured for this installation.");
  const secondaryApp = getApps().find((a) => a.name === "wrm-admin") ?? initializeApp(firebaseConfig, "wrm-admin");
  const secondaryAuth = getAuth(secondaryApp);
  const secondaryDb = getFirestore(secondaryApp);
  return { auth: secondaryAuth, db: secondaryDb };
}

export function organizationCollection(organizationId, collectionName) {
  if (!organizationId || !/^[a-zA-Z0-9_-]+$/.test(organizationId)) {
    throw new Error("A valid organization ID is required.");
  }
  if (!collectionName || collectionName.includes("/")) {
    throw new Error("Invalid collection name.");
  }
  return `organizations/${organizationId}/${collectionName}`;
}

/** Create the first tenant atomically after the owner signs in with Firebase Auth. */
export async function createOrganization(owner, name) {
  if (!firestore) throw new Error("Firebase is not configured for this installation.");
  const normalizedName = String(name || "").trim();
  if (normalizedName.length < 2 || normalizedName.length > 80) {
    throw new Error("Business name must be between 2 and 80 characters.");
  }
  const organization = doc(collection(firestore, "organizations"));
  const profile = doc(firestore, "userProfiles", owner.uid);
  const membership = doc(firestore, "organizations", organization.id, "members", owner.uid);
  await runTransaction(firestore, async (transaction) => {
    transaction.set(organization, { ownerUid: owner.uid, name: normalizedName, plan: "spark", createdAt: serverTimestamp() });
    transaction.set(membership, { uid: owner.uid, role: "owner", permissions: [], createdAt: serverTimestamp() });
    transaction.set(profile, { uid: owner.uid, organizationId: organization.id, displayName: owner.displayName || normalizedName, email: owner.email || "", createdAt: serverTimestamp() });
  });
  return organization.id;
}
