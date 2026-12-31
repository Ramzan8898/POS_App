import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Alert, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AddUser from "../../components/AddEmployee";
import BottomModal from "../../components/BottomModal";
import Header from "../../components/header";
import UserTable from "../../components/show";
import { LoadingState, PrimaryButton, SearchBar } from "../../components/ui";
import ViewUser from "../../components/ViewUser";
import { API_ROOT } from "../../lib/config.js";
import { cloudList, deactivateCloudEmployee } from "../../lib/cloud-data";
import { firebaseConfigured } from "../../lib/firebase";
import { useAppTheme } from "../../lib/theme";

const BASE_URL = API_ROOT;

export default function EmployeesScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [employees, setEmployees] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [mode, setMode] = useState("");
  const [selectedUser, setSelectedUser] = useState(null);

  const fetchEmployees = async () => {
    try {
      setLoading(true);
      if (firebaseConfigured) {
        setEmployees(await cloudList("employees"));
        return;
      }
      const token = await AsyncStorage.getItem("token");
      const res = await fetch(`${BASE_URL}/employees`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      setEmployees(Array.isArray(data.Employees) ? data.Employees : []);
    } catch (e) {
      console.log("Fetch Employees Error:", e);
      Alert.alert("Could not load employees", e.message || "Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployees();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter(
      (e) =>
        (e.name || "").toLowerCase().includes(q) ||
        (e.phone || "").toLowerCase().includes(q)
    );
  }, [employees, search]);

  const handleDelete = (id) => {
    Alert.alert("Confirm Delete", "Are you sure you want to delete this employee?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            if (firebaseConfigured) {
              await deactivateCloudEmployee(id);
              Alert.alert("Deleted", "Employee removed successfully!");
              await fetchEmployees();
              return;
            }
            const token = await AsyncStorage.getItem("token");
            const res = await fetch(`${BASE_URL}/employee/${id}`, {
              method: "DELETE",
              headers: { Authorization: `Bearer ${token}` },
            });
            const data = await res.json();
            if (data.Message || data.message) {
              Alert.alert("Deleted", "Employee removed successfully!");
              fetchEmployees();
            }
          } catch (e) {
            console.log("Delete Error:", e);
            Alert.alert("Could not delete employee", e.message || "Please try again.");
          }
        },
      },
    ]);
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
      <Header
        title="Employees"
        subtitle={`${employees.length} team members`}
        showBack
      />

      <View style={styles.searchWrap}>
        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Search employee name or phone..."
        />
      </View>

      {loading ? (
        <LoadingState label="Loading employees..." />
      ) : (
        <UserTable
          data={filtered}
          showRole={false}
          showShopName={false}
          emptyTitle="No employees yet"
          emptyMessage="Add your team members to manage attendance and payroll."
          onView={(user) => {
            setSelectedUser(user);
            setMode("view");
            setModalVisible(true);
          }}
          onEdit={(emp) => router.push(`/employees/edit/${emp.id}`)}
          onDelete={(emp) => handleDelete(emp.id)}
          contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 92 }}
        />
      )}

      <View style={[styles.fabWrap, { bottom: Math.max(insets.bottom, 16) + 8 }]}>
        <PrimaryButton
          title="Add Employee"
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
        {mode === "view" && <ViewUser data={selectedUser} showShopName={false} />}
        {mode === "add" && (
          <AddUser
            onSuccess={fetchEmployees}
            onClose={() => setModalVisible(false)}
          />
        )}
      </BottomModal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  searchWrap: { paddingHorizontal: 16, paddingTop: 12 },
  fabWrap: { position: "absolute", left: 16, right: 16 },
});
