import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Alert, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AddSupplier from "../../components/AddSupplier";
import BottomModal from "../../components/BottomModal";
import Header from "../../components/header";
import UserTable from "../../components/show";
import { LoadingState, PrimaryButton, SearchBar } from "../../components/ui";
import ViewSupplier from "../../components/ViewSupplier";
import { API_ROOT } from "../../lib/config.js";
import { cloudList, deactivateCloudParty } from "../../lib/cloud-data";
import { firebaseConfigured } from "../../lib/firebase";
import { useAppTheme } from "../../lib/theme";

const BASE_URL = API_ROOT;

export default function SuppliersScreen() {
  const [suppliers, setSuppliers] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [mode, setMode] = useState("");
  const [selectedSupplier, setSelectedSupplier] = useState(null);
  const router = useRouter();
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();

  const fetchSuppliers = async () => {
    try {
      setLoading(true);
      if (firebaseConfigured) { setSuppliers(await cloudList('suppliers')); return; }
      const token = await AsyncStorage.getItem("token");
      const res = await fetch(`${BASE_URL}/suppliers`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.Suppliers) setSuppliers(data.Suppliers);
    } catch (e) {
      console.log("FETCH SUPPLIER ERROR:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSuppliers();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return suppliers;
    return suppliers.filter(
      (s) =>
        (s.name || "").toLowerCase().includes(q) ||
        (s.phone || "").toLowerCase().includes(q) ||
        (s.type || "").toLowerCase().includes(q)
    );
  }, [suppliers, search]);

  const deleteSupplier = (supplier) => {
    Alert.alert("Confirm Delete", `Delete ${supplier.name}?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            if (firebaseConfigured) {
              await deactivateCloudParty(supplier.id);
              setSuppliers(prev => prev.filter(item => item.id !== supplier.id));
              return;
            }
            const token = await AsyncStorage.getItem("token");
            const res = await fetch(`${BASE_URL}/supplier/${supplier.id}`, {
              method: "DELETE",
              headers: { Authorization: `Bearer ${token}` },
            });
            const data = await res.json();
            if (data.Message === "Success") {
              setSuppliers((prev) => prev.filter((item) => item.id !== supplier.id));
            } else {
              Alert.alert("Error", "Failed to delete supplier");
            }
          } catch (e) {
            console.log("DELETE ERROR:", e);
          }
        },
      },
    ]);
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
      <Header
        title="Suppliers"
        subtitle={`${suppliers.length} vendor partners`}
        showBack
      />

      <View style={styles.searchWrap}>
        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Search supplier, phone, or type..."
        />
      </View>

      {loading ? (
        <LoadingState label="Loading suppliers..." />
      ) : (
        <UserTable
          data={filtered}
          showSalary={false}
          showShopName={false}
          showType={true}
          emptyTitle="No suppliers found"
          emptyMessage="Add your distributors and wholesalers to track purchasing."
          onView={(supplier) => {
            setMode("view");
            setSelectedSupplier(supplier);
            setModalVisible(true);
          }}
          onEdit={(supplier) => router.push(`/suppliers/edit/${supplier.id}`)}
          onDelete={deleteSupplier}
          contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 92 }}
        />
      )}

      <View style={[styles.fabWrap, { bottom: Math.max(insets.bottom, 16) + 8 }]}>
        <PrimaryButton
          title="Add Supplier"
          icon="plus"
          variant="gradient"
          size="lg"
          onPress={() => {
            setMode("add");
            setSelectedSupplier(null);
            setModalVisible(true);
          }}
        />
      </View>

      <BottomModal visible={modalVisible} onClose={() => setModalVisible(false)}>
        {mode === "add" && (
          <AddSupplier
            onSuccess={fetchSuppliers}
            onClose={() => setModalVisible(false)}
          />
        )}
        {mode === "view" && <ViewSupplier data={selectedSupplier} />}
      </BottomModal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  searchWrap: { paddingHorizontal: 16, paddingTop: 12 },
  fabWrap: { position: "absolute", left: 16, right: 16 },
});
