import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AppIcon from "../../components/AppIcon";
import Header from "../../components/header";
import {
  EmptyState,
  IconButton,
  LoadingState,
  PrimaryButton,
  SearchBar,
  StatusBadge,
} from "../../components/ui";
import { API_ROOT } from "../../lib/config.js";
import { cloudList } from "../../lib/cloud-data";
import { firebaseConfigured } from "../../lib/firebase";
import { formatCurrency, useAppTheme } from "../../lib/theme";

const ORDER_URL = `${API_ROOT}/orders`;

export default function Orders({ embedded = false }) {
  const router = useRouter();
  const { colors, isDark, shadow } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const fetchOrders = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      if (firebaseConfigured) { setOrders(await cloudList('orders')); return; }
      const token = await AsyncStorage.getItem("token");
      const res = await fetch(ORDER_URL, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      const list =
        json.orders ||
        json.data ||
        json.Orders ||
        (Array.isArray(json) ? json : []);
      setOrders(list);
    } catch (e) {
      console.log("Orders Fetch Error:", e);
      setOrders([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((item) => {
      const matchesStatus =
        statusFilter === "all" ||
        (item.payment_status || "").toLowerCase() === statusFilter;
      if (!matchesStatus) return false;
      if (!q) return true;
      return (
        String(item.invoice_no || "").toLowerCase().includes(q) ||
        (item.customer?.name || "").toLowerCase().includes(q)
      );
    });
  }, [orders, search, statusFilter]);

  const openReceipt = (order) => {
    const products =
      order.order_details ||
      order.details ||
      order.items ||
      order.products ||
      [];

    router.push({
      pathname: "/receipt",
      params: {
        order_id: order.id,
        total: order.total,
        paid: order.pay,
        due: order.due,
        customer: order.customer?.name ?? "Walk-in Customer",
        date: order.order_date,
        status: order.payment_status,
        previousBalance: order.previous_balance ?? 0,
        discount: order.discount ?? 0,
        tax: order.tax ?? 0,
        subtotal: order.subtotal ?? order.total,
        cart: JSON.stringify(products),
        balance: order.customer?.balance ?? 0,
        invoice: order.invoice_no,
      },
    });
  };

  const editOrder = (order) => {
    const products =
      order.order_details ||
      order.details ||
      order.items ||
      order.products ||
      [];

    router.push({
      pathname: "/(tabs)/pos",
      params: {
        edit: "true",
        order_id: order.id,
        customer_id: order.customer_id,
        customer_balance: order.customer?.balance ?? 0,
        subtotal: order.subtotal,
        discount: order.discount,
        tax: order.tax,
        previousBalance: order.previous_balance,
        paid: order.pay,
        due: order.due,
        total: order.total,
        cart: JSON.stringify(products),
      },
    });
  };

  const deleteOrder = (id) => {
    Alert.alert("Delete Order", "Remove this order permanently?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            const token = await AsyncStorage.getItem("token");
            const res = await fetch(`${ORDER_URL}/delete/${id}`, {
              method: "DELETE",
              headers: {
                Accept: "application/json",
                Authorization: `Bearer ${token}`,
              },
            });
            const json = await res.json();
            if (json.success) {
              setOrders((prev) => prev.filter((order) => order.id !== id));
            } else {
              Alert.alert("Error", json.message ?? "Delete failed");
            }
          } catch (e) {
            console.log("Order Delete Error:", e);
          }
        },
      },
    ]);
  };

  const chips = [
    { key: "all", label: "All" },
    { key: "complete", label: "Complete" },
    { key: "pending", label: "Pending" },
  ];

  return (
    <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
      <Header
        title="Orders"
        subtitle={`${orders.length} invoices`}
        showBack
      />

      <View style={styles.topControls}>
        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Search invoice # or customer..."
        />
        <View style={styles.chipsRow}>
          {chips.map((c) => {
            const active = statusFilter === c.key;
            return (
              <Pressable
                key={c.key}
                onPress={() => setStatusFilter(c.key)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active
                      ? isDark
                        ? colors.goldSoft
                        : colors.primary
                      : colors.surface,
                    borderColor: active
                      ? isDark
                        ? colors.goldBorder
                        : colors.primary
                      : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    {
                      color: active
                        ? isDark
                          ? colors.goldStrong
                          : "#FFFFFF"
                        : colors.textSecondary,
                    },
                  ]}
                >
                  {c.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {loading ? (
        <LoadingState label="Loading orders..." />
      ) : (
        <FlatList
          data={filteredOrders}
          keyExtractor={(item) => item.id.toString()}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchOrders(true);
              }}
              tintColor={colors.primary}
            />
          }
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: Math.max(insets.bottom, 16) + (embedded ? 164 : 92) },
          ]}
          ListEmptyComponent={
            <EmptyState
              icon="receipt-text-outline"
              title="No orders found"
              message="Start a new sale in POS to record invoices."
              actionLabel="Create Order"
              onAction={() => router.push("/(tabs)/pos")}
            />
          }
          renderItem={({ item }) => {
            const isComplete = (item.payment_status || "").toLowerCase() === "complete";
            return (
              <Pressable
                onPress={() => openReceipt(item)}
                style={({ pressed }) => [
                  styles.card,
                  shadow.sm,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                  pressed && { opacity: 0.88, transform: [{ scale: 0.99 }] },
                ]}
              >
                <View style={styles.cardHeader}>
                  <View style={styles.invoiceRow}>
                    <View
                      style={[
                        styles.invoiceIcon,
                        { backgroundColor: isComplete ? colors.successSoft : colors.warningSoft },
                      ]}
                    >
                      <AppIcon
                        name="receipt-text-outline"
                        size={17}
                        color={isComplete ? colors.success : colors.warning}
                      />
                    </View>
                    <View>
                      <Text style={[styles.orderId, { color: colors.text }]}>
                        #{item.invoice_no}
                      </Text>
                      <Text style={[styles.dateText, { color: colors.muted }]}>
                        {item.order_date || "Recent invoice"}
                      </Text>
                    </View>
                  </View>
                  <StatusBadge
                    compact
                    label={isComplete ? "Complete" : item.payment_status || "Pending"}
                    tone={isComplete ? "success" : "warning"}
                  />
                </View>

                <Text numberOfLines={1} style={[styles.customer, { color: colors.text }]}>
                  {item.customer?.name ?? "Walk-in Customer"}
                </Text>

                <View style={[styles.metricsStrip, { backgroundColor: colors.surfaceAlt }]}>
                  <View style={styles.metric}>
                    <Text style={[styles.metricLabel, { color: colors.muted }]}>TOTAL</Text>
                    <Text style={[styles.metricVal, { color: colors.text }]}>
                      {formatCurrency(item.total)}
                    </Text>
                  </View>
                  <View style={[styles.metricDiv, { backgroundColor: colors.border }]} />
                  <View style={styles.metric}>
                    <Text style={[styles.metricLabel, { color: colors.muted }]}>PAID</Text>
                    <Text style={[styles.metricVal, { color: colors.success }]}>
                      {formatCurrency(item.pay)}
                    </Text>
                  </View>
                  <View style={[styles.metricDiv, { backgroundColor: colors.border }]} />
                  <View style={styles.metric}>
                    <Text style={[styles.metricLabel, { color: colors.muted }]}>DUE</Text>
                    <Text
                      style={[
                        styles.metricVal,
                        { color: Number(item.due || 0) > 0 ? colors.danger : colors.textSecondary },
                      ]}
                    >
                      {formatCurrency(item.due)}
                    </Text>
                  </View>
                </View>

                <View style={styles.cardFooter}>
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    <IconButton
                      icon="pencil"
                      tone="primary"
                      size={34}
                      iconSize={15}
                      onPress={() => editOrder(item)}
                    />
                    <IconButton
                      icon="delete"
                      tone="danger"
                      size={34}
                      iconSize={15}
                      onPress={() => deleteOrder(item.id)}
                    />
                  </View>
                  <View style={styles.viewReceipt}>
                    <Text style={[styles.viewReceiptText, { color: isDark ? colors.goldStrong : colors.primary }]}>
                      View receipt
                    </Text>
                    <AppIcon
                      name="chevron-right"
                      size={16}
                      color={isDark ? colors.goldStrong : colors.primary}
                    />
                  </View>
                </View>
              </Pressable>
            );
          }}
        />
      )}

      <View
        style={[
          styles.fabWrap,
          { bottom: Math.max(insets.bottom, 16) + (embedded ? 82 : 8) },
        ]}
      >
        <PrimaryButton
          title="Create New Order"
          icon="plus"
          variant="gradient"
          size="lg"
          onPress={() => router.push("/(tabs)/pos")}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  topControls: { paddingHorizontal: 16, paddingTop: 12, gap: 10 },
  chipsRow: { flexDirection: "row", gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipText: { fontSize: 12, fontWeight: "700" },
  listContent: { paddingHorizontal: 16, paddingTop: 12, gap: 12 },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 15,
    gap: 12,
  },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  invoiceRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  invoiceIcon: { width: 36, height: 36, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  orderId: { fontSize: 15, fontWeight: "800", letterSpacing: -0.2 },
  dateText: { fontSize: 11, marginTop: 1 },
  customer: { fontSize: 14.5, fontWeight: "700" },
  metricsStrip: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 6,
  },
  metric: { flex: 1, alignItems: "center" },
  metricDiv: { width: 1, height: 24 },
  metricLabel: { fontSize: 9.5, fontWeight: "800", letterSpacing: 0.9 },
  metricVal: { fontSize: 13.5, fontWeight: "800", marginTop: 2, fontVariant: ["tabular-nums"] },
  cardFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  viewReceipt: { flexDirection: "row", alignItems: "center", gap: 3 },
  viewReceiptText: { fontSize: 12.5, fontWeight: "700" },
  fabWrap: { position: "absolute", left: 16, right: 16 },
});
