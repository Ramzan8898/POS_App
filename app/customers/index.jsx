import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Alert, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AddUser from "../../components/AddCustomer";
import BottomModal from "../../components/BottomModal";
import Header from "../../components/header";
import UserTable from "../../components/show";
import { LoadingState, PrimaryButton, SearchBar } from "../../components/ui";
import ViewUser from "../../components/ViewUser";
import { API_ROOT } from "../../lib/config.js";
import { cloudList, deactivateCloudParty } from "../../lib/cloud-data";
import { firebaseConfigured } from "../../lib/firebase";
import { useAppTheme } from "../../lib/theme";

const BASE_URL = API_ROOT;

export default function CustomersScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [mode, setMode] = useState("");
  const [selectedUser, setSelectedUser] = useState(null);

  const fetchCustomers = async () => {
    try {
      setLoading(true);
      if (firebaseConfigured) { setCustomers(await cloudList('customers')); return; }
      const token = await AsyncStorage.getItem("token");
      const res = await fetch(`${BASE_URL}/customers`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (Array.isArray(data.Customers)) setCustomers(data.Customers);
    } catch (e) {
      console.log("Fetch Error:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        (c.name || "").toLowerCase().includes(q) ||
        (c.phone || "").toLowerCase().includes(q) ||
        (c.shopname || c.shopName || "").toLowerCase().includes(q)
    );
  }, [customers, search]);

  const deleteCustomer = (id) => {
    Alert.alert("Confirm Delete", "Do you really want to delete this customer?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            if (firebaseConfigured) {
              await deactivateCloudParty(id);
              fetchCustomers();
              return;
            }
            const token = await AsyncStorage.getItem("token");
            const res = await fetch(`${BASE_URL}/customer/${id}`, {
              method: "DELETE",
              headers: { Authorization: `Bearer ${token}` },
            });
            const data = await res.json();
            if (data.success) {
              Alert.alert("Deleted!", "Customer removed successfully!");
              fetchCustomers();
            }
          } catch (e) {
            console.log("Delete Error:", e);
          }
        },
      },
    ]);
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
      <Header
        title="Customers"
        subtitle={`${customers.length} accounts`}
        showBack
      />

      <View style={styles.searchWrap}>
        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Search customer, shop, or phone..."
        />
      </View>

      {loading ? (
        <LoadingState label="Loading customers..." />
      ) : (
        <UserTable
          data={filtered}
          showSalary={false}
          showShopName={true}
          emptyTitle="No customers found"
          emptyMessage="Add your first customer account to start tracking orders and balances."
          onView={(user) => {
            setSelectedUser(user);
            setMode("view");
            setModalVisible(true);
          }}
          onEdit={(user) => router.push(`/customers/edit/${user.id}`)}
          onDelete={(user) => deleteCustomer(user.id)}
          contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 92 }}
        />
      )}

      <View style={[styles.fabWrap, { bottom: Math.max(insets.bottom, 16) + 8 }]}>
        <PrimaryButton
          title="Add Customer"
          icon="plus"
          variant="gradient"
          size="lg"
          onPress={() => {
            setMode("add");
            setSelectedUser(null);
            setModalVisible(true);
          }}
        />
      </View>

      <BottomModal visible={modalVisible} onClose={() => setModalVisible(false)}>
        {mode === "add" && (
          <AddUser
            title="Customer"
            onSuccess={fetchCustomers}
            onClose={() => setModalVisible(false)}
          />
        )}
        {mode === "view" && <ViewUser data={selectedUser} />}
      </BottomModal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  searchWrap: { paddingHorizontal: 16, paddingTop: 12 },
  fabWrap: { position: "absolute", left: 16, right: 16 },
});
