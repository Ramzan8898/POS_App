import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AppIcon from "../../components/AppIcon";
import { LoadingSkeleton } from "../../components/Shimmer";
import AddCustomer from "../../components/AddCustomer";
import Header from "../../components/header";
import {
  Avatar,
  EmptyState,
  IconButton,
  SearchBar,
  SectionHeader,
  StatusBadge,
} from "../../components/ui";
import { API_ROOT } from "../../lib/config.js";
import {
  cloudList,
  ensureWalkInCustomer,
  postCloudSale,
  WALK_IN_NAME,
} from "../../lib/cloud-data";
import { firebaseConfigured } from "../../lib/firebase";
import { formatCurrency, resolveMediaUrl, useAppTheme } from "../../lib/theme";

const PRODUCT_URL = `${API_ROOT}/products`;
const CUSTOMER_URL = `${API_ROOT}/customers`;

export default function POSScreen() {
  const router = useRouter();
  const { colors, isDark, shadow } = useAppTheme();
  const insets = useSafeAreaInsets();

  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState("");
  const [customerSearch, setCustomerSearch] = useState("");
  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [customerModal, setCustomerModal] = useState(false);
  const [addCustomerModal, setAddCustomerModal] = useState(false);
  const [walkInCustomer, setWalkInCustomer] = useState(null);
  const [selectedCustomer, setSelectedCustomer] = useState(null);

  const [previousBalance, setPreviousBalance] = useState(0);
  const [taxPercent, setTaxPercent] = useState("");
  const [discountPercent, setDiscountPercent] = useState("");
  // null means "auto pay full billTotal" (just like Desktop POS)
  const [paidInput, setPaidInput] = useState(null);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      if (firebaseConfigured) { setProducts(await cloudList('products')); return; }
      const token = await AsyncStorage.getItem("token");
      const res = await fetch(PRODUCT_URL, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      setProducts(
        Array.isArray(json) ? json : json.Products ?? json.products ?? []
      );
    } catch (e) {
      console.log("Product Fetch Error:", e);
      setProducts([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchCustomers = async (autoSelectDefault = false) => {
    try {
      if (firebaseConfigured) {
        const [walkIn, list] = await Promise.all([
          ensureWalkInCustomer(),
          cloudList('customers'),
        ]);
        setWalkInCustomer(walkIn);
        setCustomers(list);
        if (autoSelectDefault) {
          setSelectedCustomer((prev) => prev || walkIn);
          setPreviousBalance((prev) => (prev ? prev : 0));
        }
        return list;
      }
      const token = await AsyncStorage.getItem("token");
      const res = await fetch(CUSTOMER_URL, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      const list =
        json.customers ||
        json.Customers ||
        json.data ||
        (Array.isArray(json) ? json : []);
      setCustomers(list);
      const foundWalkIn = list.find((c) =>
        String(c.name || "").toLowerCase().includes("walk")
      );
      if (foundWalkIn) setWalkInCustomer(foundWalkIn);
      if (autoSelectDefault && foundWalkIn) {
        setSelectedCustomer((prev) => prev || foundWalkIn);
      }
      return list;
    } catch (e) {
      console.log("Customer Fetch Error:", e);
      setCustomers([]);
      return [];
    }
  };

  useEffect(() => {
    fetchProducts();
    fetchCustomers(true);
  }, []);

  const filtered = useMemo(
    () =>
      products.filter((item) =>
        (item.product_name || "").toLowerCase().includes(search.trim().toLowerCase())
      ),
    [products, search]
  );

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    const list = customers.filter((c) => {
      if (!q) return true;
      return (
        (c.name || "").toLowerCase().includes(q) ||
        (c.phone || "").toLowerCase().includes(q) ||
        (c.shopname || "").toLowerCase().includes(q) ||
        (c.notes || "").toLowerCase().includes(q)
      );
    });
    if (
      walkInCustomer &&
      (!q || String(walkInCustomer.name || "").toLowerCase().includes(q))
    ) {
      return [walkInCustomer, ...list];
    }
    return list;
  }, [customers, customerSearch, walkInCustomer]);

  const cartQtyMap = useMemo(() => {
    const map = {};
    cart.forEach((c) => {
      map[c.id] = c.qty;
    });
    return map;
  }, [cart]);

  const hapticTap = () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
  };

  const addToCart = (product) => {
    if ((product.product_store ?? 0) <= 0) return;
    hapticTap();

    const exists = cart.find((p) => p.id === product.id);
    if (exists) {
      increaseQty(product.id);
    } else {
      setCart((prev) => [...prev, { ...product, qty: 1 }]);
      setProducts((prev) =>
        prev.map((p) =>
          p.id === product.id ? { ...p, product_store: p.product_store - 1 } : p
        )
      );
    }
  };

  const increaseQty = (id) => {
    const prod = products.find((p) => p.id === id);
    if (!prod || prod.product_store <= 0) return;
    hapticTap();

    setCart((prev) =>
      prev.map((p) => (p.id === id ? { ...p, qty: p.qty + 1 } : p))
    );
    setProducts((prev) =>
      prev.map((p) =>
        p.id === id ? { ...p, product_store: p.product_store - 1 } : p
      )
    );
  };

  const decreaseQty = (id) => {
    hapticTap();
    setCart((prev) =>
      prev
        .map((p) => (p.id === id ? { ...p, qty: p.qty - 1 } : p))
        .filter((p) => p.qty > 0)
    );
    setProducts((prev) =>
      prev.map((p) =>
        p.id === id ? { ...p, product_store: p.product_store + 1 } : p
      )
    );
  };

  const deleteItem = (id) => {
    const item = cart.find((p) => p.id === id);
    if (item) {
      setProducts((prev) =>
        prev.map((p) =>
          p.id === id ? { ...p, product_store: p.product_store + item.qty } : p
        )
      );
    }
    setCart((prev) => prev.filter((p) => p.id !== id));
  };

  const clearPOS = () => {
    setCart([]);
    setSelectedCustomer(walkInCustomer);
    setPaidInput(null);
    setPreviousBalance(0);
    setTaxPercent("");
    setDiscountPercent("");
    fetchProducts();
  };

  const confirmClear = () => {
    if (cart.length === 0 && (!selectedCustomer || selectedCustomer.isWalkIn) && paidInput === null && !taxPercent && !discountPercent) {
      return;
    }
    Alert.alert("Reset POS", "Clear cart and reset customer to Walk-in?", [
      { text: "Cancel", style: "cancel" },
      { text: "Reset", style: "destructive", onPress: clearPOS },
    ]);
  };

  // BILL CALCULATIONS
  const subtotal = cart.reduce(
    (sum, item) => sum + Number(item.selling_price || 0) * item.qty,
    0
  );
  const totalItemsCount = cart.reduce((s, p) => s + p.qty, 0);
  const tax = firebaseConfigured ? 0 : Number(taxPercent) || 0;
  const discount = firebaseConfigured ? 0 : Number(discountPercent) || 0;
  const billTotal = Math.max(0, subtotal + tax - discount);
  const effectivePaidRaw = paidInput === null ? billTotal : Number(paidInput) || 0;
  const appliedPaid = Math.min(Math.max(0, effectivePaidRaw), billTotal);
  const changeToReturn = Math.max(0, effectivePaidRaw - billTotal);
  const billDue = Math.max(0, billTotal - appliedPaid);
  const due = billDue + previousBalance;
  const isWalkInSelected =
    !selectedCustomer ||
    Boolean(selectedCustomer.isWalkIn) ||
    (walkInCustomer && selectedCustomer.id === walkInCustomer.id) ||
    String(selectedCustomer.name || "").toLowerCase() === WALK_IN_NAME.toLowerCase();
  const walkInCreditBlocked = isWalkInSelected && billDue > 0.004;

  const selectCustomer = (cust) => {
    hapticTap();
    setSelectedCustomer(cust);
    setPreviousBalance(Number(cust.balance || 0));
    if (cust.isWalkIn || (walkInCustomer && cust.id === walkInCustomer.id)) {
      setPaidInput(null);
    }
    setCustomerModal(false);
    setCustomerSearch("");
  };

  const handleCustomerCreated = async (created) => {
    const list = await fetchCustomers(false);
    if (created?.id != null) {
      const matched = list.find((c) => c.id === created.id) || created;
      setSelectedCustomer(matched);
      setPreviousBalance(Number(matched.balance || 0));
    }
    setCustomerModal(false);
    setAddCustomerModal(false);
  };

  const proceedToPayment = async () => {
    if (cart.length === 0) {
      return Alert.alert("Empty Cart", "Add at least one product to continue.");
    }

    let customer = selectedCustomer || walkInCustomer;
    if (!customer && firebaseConfigured) {
      try {
        customer = await ensureWalkInCustomer();
        setWalkInCustomer(customer);
        setSelectedCustomer(customer);
      } catch (err) {
        return Alert.alert("Customer Error", err.message || "Could not prepare Walk-in customer.");
      }
    }
    if (!customer) {
      return Alert.alert("Select Customer", "Please choose or create a customer before submitting.");
    }

    const customerIsWalkIn =
      Boolean(customer.isWalkIn) ||
      (walkInCustomer && customer.id === walkInCustomer.id) ||
      String(customer.name || "").toLowerCase() === WALK_IN_NAME.toLowerCase();
    if (customerIsWalkIn && billDue > 0.004) {
      return Alert.alert(
        "Full payment required",
        "Walk-in customers must pay in full. Select or create a customer to sell on credit."
      );
    }

    try {
      setSubmitting(true);
      const token = await AsyncStorage.getItem("token");

      const payload = {
        customer_id: customer.id,
        payment_status: appliedPaid >= billTotal ? "complete" : "pending",
        subtotal,
        tax,
        discount,
        previous_balance: previousBalance,
        total: billTotal,
        total_products: totalItemsCount,
        cart_items: cart.map((item) => ({
          id: item.id,
          qty: item.qty,
          price: item.selling_price,
          total: item.qty * item.selling_price,
        })),
        pay: appliedPaid,
        due: due,
      };

      let json;
      if (firebaseConfigured) {
        json = {
          success: true,
          ...(await postCloudSale({
            customerId: customer.id,
            items: cart,
            paid: appliedPaid,
          })),
        };
      } else {
        const res = await fetch(`${API_ROOT}/orders/store`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        });

        json = await res.json();
      }
      if (!json.success) {
        Alert.alert("Order Failed", json.message || "Could not submit order.");
        return;
      }

      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }

      router.push({
        pathname: "/receipt",
        params: {
          order_id: json.order_id,
          total: billTotal,
          paid: appliedPaid,
          due: due,
          customer: customer?.name ?? WALK_IN_NAME,
          date: new Date().toISOString().slice(0, 10),
          status: appliedPaid >= billTotal ? "complete" : "pending",
          previousBalance: previousBalance,
          discount: discount,
          tax: tax,
          subtotal: subtotal,
          balance: customer?.balance ?? 0,
          invoice: json.Order?.invoice_no ?? json.order_id,
          cart: JSON.stringify(
            cart.map((item) => ({
              name: item.product_name,
              qty: item.qty,
              price: item.selling_price,
              total: item.selling_price * item.qty,
            }))
          ),
        },
      });

      setTimeout(() => clearPOS(), 400);
    } catch (e) {
      console.log("ORDER STORE ERROR:", e);
      Alert.alert("Order failed", e.message || "Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const canCheckout = cart.length > 0 && !walkInCreditBlocked;
  const bottomBarOffset = Math.max(insets.bottom, 10) + 84;

  return (
    <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
      <Header
        title="Point of Sale"
        subtitle={
          totalItemsCount > 0 ? `${totalItemsCount} item${totalItemsCount > 1 ? "s" : ""} in cart` : "New checkout"
        }
        rightAction={
          <IconButton
            icon="reset"
            tone={cart.length > 0 || selectedCustomer ? "danger" : "neutral"}
            size={42}
            iconSize={18}
            onPress={confirmClear}
          />
        }
      />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: bottomBarOffset + (canCheckout ? 88 : 20) },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* CUSTOMER PICKER CARD */}
        <View
          style={[
            styles.customerCard,
            shadow.sm,
            {
              backgroundColor: colors.surface,
              borderColor: colors.goldBorder,
            },
          ]}
        >
          <Pressable
            onPress={() => setCustomerModal(true)}
            style={({ pressed }) => [styles.customerMain, pressed && styles.pressed]}
          >
            <Avatar
              uri={selectedCustomer?.photo}
              name={selectedCustomer?.name || WALK_IN_NAME}
              size={44}
              rounded={14}
              ring
            />
            <View style={{ flex: 1 }}>
              <Text style={[styles.customerEyebrow, { color: colors.goldText }]}>
                {isWalkInSelected ? "DEFAULT · CASH ONLY" : "SELECTED CUSTOMER"}
              </Text>
              <Text numberOfLines={1} style={[styles.customerName, { color: colors.text }]}>
                {selectedCustomer ? selectedCustomer.name : WALK_IN_NAME}
              </Text>
              {!isWalkInSelected && previousBalance > 0 && (
                <Text style={{ fontSize: 11, fontWeight: "700", color: colors.warning, marginTop: 1 }}>
                  Udhaar {formatCurrency(previousBalance)}
                </Text>
              )}
            </View>
            <AppIcon name="chevron-right" size={18} color={colors.muted} />
          </Pressable>

          <Pressable
            onPress={() => setAddCustomerModal(true)}
            style={({ pressed }) => [
              styles.newCustBtn,
              {
                backgroundColor: isDark ? colors.goldSoft : colors.primarySoft,
                borderColor: isDark ? colors.goldBorder : colors.border,
              },
              pressed && styles.pressed,
            ]}
          >
            <AppIcon
              name="plus"
              size={15}
              color={isDark ? colors.goldStrong : colors.primary}
              strokeWidth={2.4}
            />
            <Text
              style={[
                styles.newCustText,
                { color: isDark ? colors.goldStrong : colors.primary },
              ]}
            >
              New
            </Text>
          </Pressable>
        </View>

        {/* PRODUCTS HEADER + SEARCH */}
        <SectionHeader
          title="Catalog"
          meta={`${filtered.length} products`}
          style={{ marginTop: 18, marginBottom: 10 }}
        />
        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Search products by name..."
          style={{ marginBottom: 12 }}
        />

        {/* PRODUCT LIST */}
        {loading ? (
          <View accessibilityRole="progressbar" accessibilityLabel="Loading catalog">
            <Text style={[styles.inlineLoaderText, { color: colors.textSecondary, marginBottom: 12 }]}>
              Loading catalog...
            </Text>
            <LoadingSkeleton />
          </View>
        ) : filtered.length === 0 ? (
          <View
            style={[
              styles.inlineEmpty,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <AppIcon name="package-variant" size={24} color={colors.muted} />
            <Text style={[styles.inlineEmptyText, { color: colors.textSecondary }]}>
              No matching products found
            </Text>
          </View>
        ) : (
          <View style={styles.productList}>
            {filtered.map((item) => {
              const stock = Number(item.product_store ?? 0);
              const outOfStock = stock <= 0;
              const lowStock = stock > 0 && stock <= 5;
              const inCartQty = cartQtyMap[item.id] || 0;
              const imgUri = resolveMediaUrl(item.product_image);

              return (
                <Pressable
                  key={item.id}
                  disabled={outOfStock}
                  onPress={() => addToCart(item)}
                  style={({ pressed }) => [
                    styles.productCard,
                    shadow.sm,
                    {
                      backgroundColor: colors.surface,
                      borderColor: inCartQty > 0 ? colors.goldBorder : colors.border,
                      opacity: outOfStock ? 0.52 : 1,
                    },
                    pressed && !outOfStock && styles.pressed,
                  ]}
                >
                  <View style={styles.productTopRow}>
                    <View style={styles.productImgWrap}>
                      <Image
                        source={
                          imgUri
                            ? { uri: imgUri }
                            : require("../../assets/images/product.webp")
                        }
                        style={styles.productImg}
                        resizeMode="cover"
                      />
                      {inCartQty > 0 && (
                        <View
                          style={[
                            styles.inCartPill,
                            { backgroundColor: colors.primary },
                          ]}
                        >
                          <Text style={[styles.inCartText, { color: colors.onPrimary }]}>
                            {inCartQty}
                          </Text>
                        </View>
                      )}
                    </View>
                    <View
                      style={[
                        styles.addOrb,
                        {
                          backgroundColor: outOfStock
                            ? colors.surfaceAlt
                            : colors.primarySoft,
                        },
                      ]}
                    >
                      <AppIcon
                        name="plus"
                        size={17}
                        color={outOfStock ? colors.muted : isDark ? colors.goldStrong : colors.primary}
                        strokeWidth={2.4}
                      />
                    </View>
                  </View>

                  <View style={styles.productDetails}>
                    <Text
                      numberOfLines={2}
                      style={[styles.productName, { color: colors.text }]}
                    >
                      {item.product_name}
                    </Text>
                    <View style={styles.productMetaRow}>
                      <Text style={[styles.productPrice, { color: isDark ? colors.goldStrong : colors.primary }]}>
                        {formatCurrency(item.selling_price)}
                      </Text>
                      <StatusBadge
                        compact
                        label={outOfStock ? "Out" : lowStock ? `Low · ${stock}` : `${stock} left`}
                        tone={outOfStock ? "danger" : lowStock ? "warning" : "success"}
                      />
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}

        {/* SELECTED ITEMS (CART) */}
        <SectionHeader
          title="Selected items"
          meta={cart.length > 0 ? `${totalItemsCount} units` : "Cart empty"}
          style={{ marginTop: 22, marginBottom: 10 }}
        />

        {cart.length === 0 ? (
          <View
            style={[
              styles.inlineEmpty,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <AppIcon name="cart-plus" size={24} color={colors.muted} />
            <Text style={[styles.inlineEmptyText, { color: colors.textSecondary }]}>
              Tap any product above to add it to the bill
            </Text>
          </View>
        ) : (
          <View
            style={[
              styles.cartContainer,
              shadow.sm,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {cart.map((item, idx) => {
              const imgUri = resolveMediaUrl(item.product_image);
              const isLast = idx === cart.length - 1;
              return (
                <View
                  key={item.id}
                  style={[
                    styles.cartRow,
                    !isLast && { borderBottomWidth: 1, borderBottomColor: colors.border },
                  ]}
                >
                  <Image
                    source={
                      imgUri
                        ? { uri: imgUri }
                        : require("../../assets/images/product.webp")
                    }
                    style={styles.cartImg}
                  />
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={[styles.cartName, { color: colors.text }]}>
                      {item.product_name}
                    </Text>
                    <Text style={[styles.cartSub, { color: colors.textSecondary }]}>
                      {formatCurrency(item.selling_price)} × {item.qty} ={" "}
                      <Text style={{ color: colors.text, fontWeight: "700" }}>
                        {formatCurrency(item.selling_price * item.qty)}
                      </Text>
                    </Text>
                  </View>

                  <View style={[styles.stepper, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
                    <TouchableOpacity onPress={() => decreaseQty(item.id)} style={styles.stepBtn}>
                      <AppIcon name="minus" size={14} color={colors.text} strokeWidth={2.4} />
                    </TouchableOpacity>
                    <Text style={[styles.stepQty, { color: colors.text }]}>{item.qty}</Text>
                    <TouchableOpacity onPress={() => increaseQty(item.id)} style={styles.stepBtn}>
                      <AppIcon name="plus" size={14} color={colors.text} strokeWidth={2.4} />
                    </TouchableOpacity>
                  </View>

                  <IconButton
                    icon="delete"
                    tone="danger"
                    size={32}
                    iconSize={15}
                    onPress={() => deleteItem(item.id)}
                    style={{ marginLeft: 6 }}
                  />
                </View>
              );
            })}
          </View>
        )}

        {/* BILLING ADJUSTMENTS */}
        <SectionHeader
          title="Payment & adjustments"
          meta="Amounts in Rs"
          style={{ marginTop: 22, marginBottom: 10 }}
        />
        <View
          style={[
            styles.billInputsCard,
            shadow.sm,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          {!firebaseConfigured && (
            <View style={[styles.inputGrid, { marginBottom: 12 }]}>
              <LabeledMoneyInput
                label="Tax"
                value={taxPercent}
                onChangeText={setTaxPercent}
                placeholder="0"
              />
              <LabeledMoneyInput
                label="Discount"
                value={discountPercent}
                onChangeText={setDiscountPercent}
                placeholder="0"
              />
            </View>
          )}
          <View style={styles.inputGrid}>
            <LabeledMoneyInput
              label="Previous balance"
              value={String(previousBalance)}
              editable={false}
              placeholder="0"
            />
            <LabeledMoneyInput
              label="Paid now"
              value={paidInput === null ? (billTotal > 0 ? String(billTotal) : "") : paidInput}
              onChangeText={(val) => setPaidInput(val)}
              placeholder={billTotal > 0 ? String(billTotal) : "0"}
              highlight
            />
          </View>

          <View style={styles.quickPayRow}>
            <Pressable
              onPress={() => setPaidInput(null)}
              style={[
                styles.quickPayChip,
                {
                  backgroundColor:
                    paidInput === null || effectivePaidRaw >= billTotal
                      ? isDark
                        ? colors.goldSoft
                        : colors.primary
                      : colors.surfaceAlt,
                  borderColor:
                    paidInput === null || effectivePaidRaw >= billTotal
                      ? isDark
                        ? colors.goldBorder
                        : colors.primary
                      : colors.border,
                },
              ]}
            >
              <Text
                style={{
                  fontSize: 12.5,
                  fontWeight: "700",
                  color:
                    paidInput === null || effectivePaidRaw >= billTotal
                      ? isDark
                        ? colors.goldStrong
                        : "#FFFFFF"
                      : colors.textSecondary,
                }}
              >
                Pay Full{billTotal > 0 ? ` (${formatCurrency(billTotal)})` : ""}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                if (isWalkInSelected) {
                  Alert.alert(
                    "Choose a customer",
                    "Walk-in customers must pay in full. Select or add a customer to sell on credit.",
                    [
                      { text: "Cancel", style: "cancel" },
                      { text: "Select Customer", onPress: () => setCustomerModal(true) },
                      { text: "New Customer", onPress: () => setAddCustomerModal(true) },
                    ]
                  );
                  return;
                }
                setPaidInput("0");
              }}
              style={[
                styles.quickPayChip,
                {
                  backgroundColor:
                    !isWalkInSelected && paidInput === "0"
                      ? colors.warningSoft
                      : colors.surfaceAlt,
                  borderColor:
                    !isWalkInSelected && paidInput === "0"
                      ? colors.warning
                      : colors.border,
                },
              ]}
            >
              <Text
                style={{
                  fontSize: 12.5,
                  fontWeight: "700",
                  color:
                    !isWalkInSelected && paidInput === "0"
                      ? colors.warning
                      : colors.textSecondary,
                }}
              >
                Pay Later (Credit)
              </Text>
            </Pressable>
          </View>

          {walkInCreditBlocked && (
            <View
              style={[
                styles.creditWarnBox,
                { backgroundColor: colors.warningSoft, borderColor: colors.warning },
              ]}
            >
              <AppIcon name="alert-circle" size={16} color={colors.warning} />
              <Text style={{ flex: 1, fontSize: 12, fontWeight: "600", color: colors.warning }}>
                Walk-in customers must pay in full. Tap “Pay Full” or choose/create a customer for credit.
              </Text>
            </View>
          )}
        </View>

        {/* EXECUTIVE SUMMARY RECEIPT CARD */}
        <LinearGradient
          colors={[colors.heroStart, colors.heroMid]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.summaryCard, shadow.lg]}
        >
          <Text style={styles.summaryTitle}>BILL SUMMARY</Text>
          <SummaryRow label="Subtotal" value={formatCurrency(subtotal)} />
          {!firebaseConfigured && <SummaryRow label="Tax" value={formatCurrency(tax)} />}
          {!firebaseConfigured && (
            <SummaryRow label="Discount" value={`- ${formatCurrency(discount)}`} muted />
          )}
          <SummaryRow label="Bill total" value={formatCurrency(billTotal)} bold />
          {previousBalance > 0 && (
            <SummaryRow label="Previous balance" value={formatCurrency(previousBalance)} />
          )}
          <SummaryRow label="Paid now" value={formatCurrency(appliedPaid)} accent="#4ADE80" />
          {changeToReturn > 0.004 && (
            <SummaryRow
              label="Change to return"
              value={formatCurrency(changeToReturn)}
              accent="#F5D884"
            />
          )}

          <View style={styles.summaryDivider} />

          <View style={styles.dueRow}>
            <View>
              <Text style={styles.dueLabel}>DUE (UDHAAR)</Text>
              <Text style={styles.dueSub}>
                {due <= 0 ? "Settled in full" : "Remaining balance"}
              </Text>
            </View>
            <Text style={[styles.dueValue, { color: due > 0 ? colors.champagne : "#4ADE80" }]}>
              {formatCurrency(due)}
            </Text>
          </View>

          <Pressable
            disabled={!canCheckout || submitting}
            onPress={proceedToPayment}
            style={({ pressed }) => [
              styles.inlineCheckoutBtn,
              {
                backgroundColor:
                  canCheckout && !submitting ? colors.champagne : "rgba(255,255,255,0.16)",
              },
              pressed && canCheckout && styles.pressed,
            ]}
          >
            {submitting ? (
              <ActivityIndicator size="small" color="#081124" />
            ) : (
              <>
                <Text
                  style={[
                    styles.inlineCheckoutText,
                    { color: canCheckout ? "#081124" : "rgba(255,255,255,0.6)" },
                  ]}
                >
                  {cart.length === 0
                    ? "Add products to checkout"
                    : walkInCreditBlocked
                    ? "Pay full or pick customer"
                    : `Complete Sale · ${formatCurrency(billTotal)}`}
                </Text>
                {canCheckout && (
                  <AppIcon name="arrow-right" size={18} color="#081124" strokeWidth={2.4} />
                )}
              </>
            )}
          </Pressable>
        </LinearGradient>
      </ScrollView>

      {/* FLOATING CHECKOUT BAR */}
      {cart.length > 0 && (
        <View style={[styles.floatingBar, { bottom: bottomBarOffset }]}>
          <Pressable
            disabled={submitting || !canCheckout}
            onPress={proceedToPayment}
            style={({ pressed }) => [shadow.lg, styles.payWrap, pressed && canCheckout && styles.pressed]}
          >
            <LinearGradient
              colors={
                !canCheckout
                  ? [colors.muted, colors.muted]
                  : isDark
                  ? [colors.champagne, colors.gold]
                  : [colors.heroMid, colors.primaryDeep]
              }
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.payBtn}
            >
              <View>
                <Text
                  style={[
                    styles.payMeta,
                    { color: isDark && canCheckout ? "rgba(8,17,36,0.72)" : "rgba(255,255,255,0.78)" },
                  ]}
                >
                  {totalItemsCount} ITEM{totalItemsCount > 1 ? "S" : ""} ·{" "}
                  {isWalkInSelected ? "WALK-IN" : (selectedCustomer?.name || "CUSTOMER").toUpperCase()}
                </Text>
                <Text
                  style={[
                    styles.payTotal,
                    { color: isDark && canCheckout ? "#081124" : "#FFFFFF" },
                  ]}
                >
                  {formatCurrency(billTotal)}
                </Text>
              </View>
              <View
                style={[
                  styles.payAction,
                  {
                    backgroundColor:
                      isDark && canCheckout
                        ? "rgba(8,17,36,0.14)"
                        : "rgba(255,255,255,0.18)",
                  },
                ]}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color={isDark ? "#081124" : "#FFFFFF"} />
                ) : (
                  <>
                    <Text
                      style={[
                        styles.payActionText,
                        { color: isDark && canCheckout ? "#081124" : "#FFFFFF" },
                      ]}
                    >
                      {walkInCreditBlocked ? "Pay Full" : "Checkout"}
                    </Text>
                    <AppIcon
                      name="arrow-right"
                      size={16}
                      color={isDark && canCheckout ? "#081124" : "#FFFFFF"}
                      strokeWidth={2.4}
                    />
                  </>
                )}
              </View>
            </LinearGradient>
          </Pressable>
        </View>
      )}

      {/* CUSTOMER SELECTION BOTTOM SHEET */}
      <Modal
        visible={customerModal}
        transparent
        animationType="slide"
        onRequestClose={() => setCustomerModal(false)}
      >
        <KeyboardAvoidingView
          style={styles.sheetOverlay}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <Pressable
            style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]}
            onPress={() => setCustomerModal(false)}
          />
          <View
            style={[
              styles.sheetBox,
              {
                backgroundColor: colors.canvas,
                borderColor: colors.border,
                paddingBottom: Math.max(insets.bottom, 16) + 8,
              },
            ]}
          >
            <View style={[styles.sheetHandle, { backgroundColor: colors.muted }]} />
            <View style={styles.sheetHeader}>
              <View>
                <Text style={[styles.sheetTitle, { color: colors.text }]}>
                  Select Customer
                </Text>
                <Text style={[styles.sheetSub, { color: colors.textSecondary }]}>
                  {filteredCustomers.length} options available
                </Text>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Pressable
                  onPress={() => {
                    setCustomerModal(false);
                    setAddCustomerModal(true);
                  }}
                  style={[
                    styles.newCustBtn,
                    {
                      backgroundColor: isDark ? colors.goldSoft : colors.primary,
                      borderColor: isDark ? colors.goldBorder : colors.primary,
                    },
                  ]}
                >
                  <AppIcon
                    name="plus"
                    size={14}
                    color={isDark ? colors.goldStrong : "#FFFFFF"}
                    strokeWidth={2.4}
                  />
                  <Text
                    style={[
                      styles.newCustText,
                      { color: isDark ? colors.goldStrong : "#FFFFFF" },
                    ]}
                  >
                    New
                  </Text>
                </Pressable>
                <IconButton
                  icon="close"
                  size={36}
                  onPress={() => setCustomerModal(false)}
                />
              </View>
            </View>

            <SearchBar
              value={customerSearch}
              onChangeText={setCustomerSearch}
              placeholder="Search name, phone, or shop..."
              style={{ marginBottom: 12 }}
            />

            <FlatList
              data={filteredCustomers}
              keyExtractor={(item) => item.id.toString()}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ gap: 9, paddingBottom: 12 }}
              ListEmptyComponent={
                <EmptyState
                  icon="account-multiple-outline"
                  title="No customers found"
                  message="Tap + New above to add a customer."
                />
              }
              renderItem={({ item }) => {
                const isSelected = selectedCustomer?.id === item.id;
                const bal = Number(item.balance || 0);
                const isWalk = Boolean(item.isWalkIn);
                return (
                  <Pressable
                    onPress={() => selectCustomer(item)}
                    style={({ pressed }) => [
                      styles.custRow,
                      {
                        backgroundColor: colors.surface,
                        borderColor: isSelected ? colors.goldBorder : colors.border,
                      },
                      pressed && styles.pressed,
                    ]}
                  >
                    <Avatar uri={item.photo} name={item.name} size={42} rounded={13} />
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={[styles.custName, { color: colors.text }]}>
                        {item.name}
                      </Text>
                      <Text numberOfLines={1} style={[styles.custMeta, { color: colors.textSecondary }]}>
                        {isWalk
                          ? "Default counter sale · Pay in full"
                          : item.shopname || item.phone || item.notes || "Customer account"}
                      </Text>
                    </View>
                    <StatusBadge
                      label={isWalk ? "DEFAULT" : formatCurrency(bal)}
                      tone={isWalk ? "gold" : bal > 0 ? "warning" : "success"}
                      compact
                    />
                  </Pressable>
                );
              }}
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ADD NEW CUSTOMER MODAL */}
      <Modal
        visible={addCustomerModal}
        transparent
        animationType="slide"
        onRequestClose={() => setAddCustomerModal(false)}
      >
        <KeyboardAvoidingView
          style={styles.sheetOverlay}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <Pressable
            style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]}
            onPress={() => setAddCustomerModal(false)}
          />
          <View
            style={[
              styles.sheetBox,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                paddingHorizontal: 0,
                paddingBottom: Math.max(insets.bottom, 16) + 8,
              },
            ]}
          >
            <View style={[styles.sheetHandle, { backgroundColor: colors.muted }]} />
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <AddCustomer
                onSuccess={handleCustomerCreated}
                onClose={() => setAddCustomerModal(false)}
              />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

function LabeledMoneyInput({ label, value, onChangeText, placeholder, editable = true, highlight = false }) {
  const { colors, isDark } = useAppTheme();
  return (
    <View style={{ flex: 1 }}>
      <Text style={[styles.fieldLabel, { color: highlight ? colors.goldText : colors.textSecondary }]}>
        {label}
      </Text>
      <View
        style={[
          styles.moneyWrap,
          {
            backgroundColor: editable ? colors.surfaceAlt : colors.surfaceMuted,
            borderColor: highlight
              ? isDark
                ? colors.gold
                : colors.primary
              : colors.border,
          },
        ]}
      >
        <Text style={[styles.prefix, { color: colors.muted }]}>Rs</Text>
        <TextInput
          keyboardType="numeric"
          placeholder={placeholder}
          placeholderTextColor={colors.muted}
          value={value}
          onChangeText={onChangeText}
          editable={editable}
          style={[
            styles.moneyInput,
            { color: editable ? colors.text : colors.textSecondary },
          ]}
        />
      </View>
    </View>
  );
}

function SummaryRow({ label, value, bold = false, muted = false, accent }) {
  return (
    <View style={styles.summaryRow}>
      <Text style={[styles.summaryLabel, muted && { opacity: 0.72 }]}>{label}</Text>
      <Text
        style={[
          styles.summaryVal,
          bold && { fontWeight: "800", fontSize: 15, color: "#FFFFFF" },
          accent && { color: accent },
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingTop: 14 },
  customerCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: 18,
    borderWidth: 1,
  },
  customerMain: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  newCustBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  newCustText: { fontSize: 12.5, fontWeight: "700" },
  quickPayRow: { flexDirection: "row", gap: 9, marginTop: 12 },
  quickPayChip: {
    flex: 1,
    height: 40,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  creditWarnBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 12,
    padding: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  inlineCheckoutBtn: {
    marginTop: 16,
    height: 50,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  inlineCheckoutText: { fontSize: 14.5, fontWeight: "800" },
  customerEyebrow: { fontSize: 9.5, fontWeight: "800", letterSpacing: 1.2 },
  customerName: { fontSize: 15, fontWeight: "700", marginTop: 2 },
  selectChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  selectChipText: { fontSize: 12, fontWeight: "700" },
  productList: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 9,
  },
  productCard: {
    width: "48.5%",
    minHeight: 142,
    justifyContent: "space-between",
    padding: 10,
    borderRadius: 16,
    borderWidth: 1,
  },
  productTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  productDetails: { flex: 1, justifyContent: "flex-end" },
  productImgWrap: { position: "relative" },
  productImg: { width: 46, height: 46, borderRadius: 12, backgroundColor: "#E8ECF4" },
  inCartPill: {
    position: "absolute",
    top: -5,
    right: -5,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 5,
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },
  inCartText: { fontSize: 10, fontWeight: "800" },
  productName: { fontSize: 12.5, lineHeight: 16, fontWeight: "700", minHeight: 32 },
  productMetaRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 4, marginTop: 4 },
  productPrice: { fontSize: 11.5, fontWeight: "800", fontVariant: ["tabular-nums"] },
  addOrb: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  inlineLoader: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, paddingVertical: 28 },
  inlineLoaderText: { fontSize: 13, fontWeight: "600" },
  inlineEmpty: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 22,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: "dashed",
  },
  inlineEmptyText: { fontSize: 13, fontWeight: "500" },
  cartContainer: { borderRadius: 18, borderWidth: 1, overflow: "hidden" },
  cartRow: { flexDirection: "row", alignItems: "center", padding: 12, gap: 10 },
  cartImg: { width: 42, height: 42, borderRadius: 11, backgroundColor: "#E8ECF4" },
  cartName: { fontSize: 13.5, fontWeight: "700" },
  cartSub: { fontSize: 11.5, marginTop: 2, fontVariant: ["tabular-nums"] },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 3,
    paddingVertical: 3,
    gap: 4,
  },
  stepBtn: { width: 26, height: 26, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  stepQty: { minWidth: 18, textAlign: "center", fontSize: 13, fontWeight: "800", fontVariant: ["tabular-nums"] },
  billInputsCard: { borderRadius: 18, borderWidth: 1, padding: 14 },
  inputGrid: { flexDirection: "row", gap: 11 },
  fieldLabel: { fontSize: 11, fontWeight: "700", marginBottom: 6, marginLeft: 2 },
  moneyWrap: {
    flexDirection: "row",
    alignItems: "center",
    height: 46,
    borderRadius: 12,
    borderWidth: 1.5,
    paddingHorizontal: 12,
    gap: 6,
  },
  prefix: { fontSize: 12, fontWeight: "700" },
  moneyInput: { flex: 1, fontSize: 14, fontWeight: "700", fontVariant: ["tabular-nums"] },
  summaryCard: { borderRadius: 22, padding: 19, marginTop: 16 },
  summaryTitle: { color: "#F5D884", fontSize: 10, fontWeight: "800", letterSpacing: 1.6, marginBottom: 12 },
  summaryRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 5 },
  summaryLabel: { color: "#C7D4E8", fontSize: 13, fontWeight: "500" },
  summaryVal: { color: "#EEF3FB", fontSize: 13.5, fontWeight: "700", fontVariant: ["tabular-nums"] },
  summaryDivider: { height: 1, backgroundColor: "rgba(255,255,255,0.14)", marginVertical: 12 },
  dueRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  dueLabel: { color: "#FFFFFF", fontSize: 12, fontWeight: "800", letterSpacing: 0.9 },
  dueSub: { color: "#A8BAD8", fontSize: 11, marginTop: 2 },
  dueValue: { fontSize: 25, fontWeight: "800", letterSpacing: -0.5, fontVariant: ["tabular-nums"] },
  floatingBar: { position: "absolute", left: 16, right: 16 },
  payWrap: { borderRadius: 18 },
  payBtn: {
    height: 62,
    borderRadius: 18,
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  payMeta: { fontSize: 9.5, fontWeight: "800", letterSpacing: 1.1 },
  payTotal: { fontSize: 19, fontWeight: "800", fontVariant: ["tabular-nums"], marginTop: 1 },
  payAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 13,
  },
  payActionText: { fontSize: 14, fontWeight: "800" },
  pressed: { opacity: 0.84, transform: [{ scale: 0.985 }] },
  sheetOverlay: { flex: 1, justifyContent: "flex-end" },
  sheetBox: {
    maxHeight: "82%",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  sheetHandle: { width: 40, height: 4, borderRadius: 2, opacity: 0.35, alignSelf: "center", marginBottom: 14 },
  sheetHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 14 },
  sheetTitle: { fontSize: 19, fontWeight: "800", letterSpacing: -0.3 },
  sheetSub: { fontSize: 12, marginTop: 2 },
  custRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 15,
    borderWidth: 1,
  },
  custName: { fontSize: 14, fontWeight: "700" },
  custMeta: { fontSize: 12, marginTop: 1 },
});
