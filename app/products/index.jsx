import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  FlatList,
  Image,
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
  LoadingState,
  SearchBar,
  StatusBadge,
} from "../../components/ui";
import { API_ORIGIN } from "../../lib/config.js";
import { cloudList } from "../../lib/cloud-data";
import { firebaseConfigured } from "../../lib/firebase";
import { formatCurrency, resolveMediaUrl, useAppTheme } from "../../lib/theme";

const BASE_URL = API_ORIGIN;

export default function Products() {
  const router = useRouter();
  const { colors, isDark, shadow } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchProducts = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      if (firebaseConfigured) { setProducts(await cloudList('products')); return; }
      const token = await AsyncStorage.getItem("token");
      const res = await fetch(`${BASE_URL}/api/products`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
      });
      const data = await res.json();
      if (data.products) setProducts(data.products);
    } catch (err) {
      console.log("Fetch Error:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        (p.product_name || "").toLowerCase().includes(q) ||
        (p.product_code || "").toLowerCase().includes(q)
    );
  }, [products, search]);

  const lowStockCount = useMemo(
    () => products.filter((p) => Number(p.product_store ?? p.stock ?? 0) <= 5).length,
    [products]
  );

  if (loading) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
        <Header title="Products" showBack />
        <LoadingState label="Loading inventory..." />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
      <Header
        title="Products"
        subtitle={`${products.length} items · ${lowStockCount} low stock`}
        showBack
      />

      <View style={styles.searchWrap}>
        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Search product name or code..."
        />
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id.toString()}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchProducts(true);
            }}
            tintColor={colors.primary}
          />
        }
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: Math.max(insets.bottom, 20) + 16 },
        ]}
        ListEmptyComponent={
          <EmptyState
            icon="package-variant"
            title="No products found"
            message={search ? "Try clearing your search query." : "Your product catalog is currently empty."}
          />
        }
        renderItem={({ item }) => {
          const stock = Number(item.product_store ?? item.stock ?? 0);
          const out = stock <= 0;
          const low = stock > 0 && stock <= 5;
          const imgUri = resolveMediaUrl(item.product_image);

          return (
            <Pressable
              onPress={() => router.push(`/products/detail?id=${item.id}`)}
              style={({ pressed }) => [
                styles.card,
                shadow.sm,
                { backgroundColor: colors.surface, borderColor: colors.border },
                pressed && { opacity: 0.86, transform: [{ scale: 0.99 }] },
              ]}
            >
              <Image
                source={
                  imgUri ? { uri: imgUri } : require("../../assets/images/product.webp")
                }
                style={styles.img}
                resizeMode="cover"
              />
              <View style={styles.body}>
                <Text numberOfLines={1} style={[styles.name, { color: colors.text }]}>
                  {item.product_name}
                </Text>
                <Text style={[styles.price, { color: isDark ? colors.goldStrong : colors.primary }]}>
                  {formatCurrency(item.selling_price)}
                </Text>
                <View style={styles.metaRow}>
                  <StatusBadge
                    compact
                    label={out ? "Out of stock" : low ? `Low · ${stock}` : `Stock: ${stock}`}
                    tone={out ? "danger" : low ? "warning" : "success"}
                  />
                  {item.product_code ? (
                    <Text style={[styles.code, { color: colors.muted }]}>
                      #{item.product_code}
                    </Text>
                  ) : null}
                </View>
              </View>
              <View style={[styles.chevronBox, { backgroundColor: colors.surfaceAlt }]}>
                <AppIcon name="chevron-right" size={16} color={colors.textSecondary} />
              </View>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  searchWrap: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 },
  listContent: { paddingHorizontal: 16, paddingTop: 10, gap: 10 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderRadius: 18,
    borderWidth: 1,
    gap: 12,
  },
  img: {
    width: 58,
    height: 58,
    borderRadius: 14,
    backgroundColor: "#E8ECF4",
  },
  body: { flex: 1, gap: 3 },
  name: { fontSize: 15, fontWeight: "700", letterSpacing: -0.2 },
  price: { fontSize: 14, fontWeight: "800", fontVariant: ["tabular-nums"] },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 2 },
  code: { fontSize: 11, fontWeight: "600" },
  chevronBox: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
});
