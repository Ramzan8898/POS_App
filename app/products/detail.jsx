import { cloudList } from "../../lib/cloud-data";
import { firebaseConfigured } from "../../lib/firebase";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Image, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AppIcon from "../../components/AppIcon";
import Header from "../../components/header";
import {
  EmptyState,
  LoadingState,
  PrimaryButton,
  StatusBadge,
} from "../../components/ui";
import { API_ORIGIN } from "../../lib/config.js";
import { formatCurrency, resolveMediaUrl, useAppTheme } from "../../lib/theme";

const BASE_URL = API_ORIGIN;

export default function ProductDetail() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { colors, isDark, shadow } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchProductDetail = useCallback(async () => {
    try {
      if (firebaseConfigured) {
        setProduct((await cloudList("products")).find(p => String(p.id) === String(id)) || null);
        return;
      }
      const token = await AsyncStorage.getItem("token");
      const res = await fetch(`${BASE_URL}/api/products/${id}`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
      });
      const data = await res.json();
      if (data.product) setProduct(data.product);
    } catch (err) {
      console.log("Detail Fetch Error:", err);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchProductDetail();
  }, [fetchProductDetail]);

  if (loading) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
        <Header title="Product Detail" showBack />
        <LoadingState label="Loading product..." />
      </View>
    );
  }

  if (!product) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
        <Header title="Product Detail" showBack />
        <EmptyState
          icon="package-variant"
          title="Product not found"
          message="This item may have been removed from the catalog."
          actionLabel="Go Back"
          onAction={() => router.back()}
        />
      </View>
    );
  }

  const stock = Number(product.product_store ?? 0);
  const buy = Number(product.buying_price ?? 0);
  const sell = Number(product.selling_price ?? 0);
  const margin = sell - buy;
  const imgUri = resolveMediaUrl(product.product_image);

  const rows = [
    { icon: "category", label: "Product Code", value: product.product_code || "N/A" },
    { icon: "layers", label: "Category", value: product.category?.name || "N/A" },
    { icon: "truck-outline", label: "Supplier", value: product.supplier?.shopname || "N/A" },
    { icon: "package-variant", label: "Available Stock", value: `${stock} units` },
  ];

  return (
    <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
      <Header title="Product Detail" showBack />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 20) + 20 },
        ]}
      >
        <View
          style={[
            styles.imageCard,
            shadow.md,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Image
            source={imgUri ? { uri: imgUri } : require("../../assets/images/product.webp")}
            style={styles.img}
            resizeMode="cover"
          />
          <View style={styles.badgeOverlay}>
            <StatusBadge
              label={stock <= 0 ? "Out of stock" : stock <= 5 ? "Low stock" : "In stock"}
              tone={stock <= 0 ? "danger" : stock <= 5 ? "warning" : "success"}
            />
          </View>
        </View>

        <Text style={[styles.title, { color: colors.text }]}>{product.product_name}</Text>

        {/* Pricing Trio */}
        <LinearGradient
          colors={[colors.heroStart, colors.heroMid]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.priceBanner, shadow.lg]}
        >
          <View style={styles.priceCol}>
            <Text style={styles.priceLabel}>BUYING</Text>
            <Text style={styles.priceVal}>{formatCurrency(buy)}</Text>
          </View>
          <View style={styles.priceDivider} />
          <View style={styles.priceCol}>
            <Text style={styles.priceLabel}>SELLING</Text>
            <Text style={[styles.priceVal, { color: colors.champagne }]}>{formatCurrency(sell)}</Text>
          </View>
          <View style={styles.priceDivider} />
          <View style={styles.priceCol}>
            <Text style={styles.priceLabel}>MARGIN</Text>
            <Text style={[styles.priceVal, { color: margin >= 0 ? "#4ADE80" : "#F87171" }]}>
              {formatCurrency(margin)}
            </Text>
          </View>
        </LinearGradient>

        {/* Specification Card */}
        <View
          style={[
            styles.box,
            shadow.sm,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          {rows.map((row, idx) => (
            <View
              key={row.label}
              style={[
                styles.row,
                idx < rows.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.border },
              ]}
            >
              <View style={[styles.rowIcon, { backgroundColor: colors.primarySoft }]}>
                <AppIcon
                  name={row.icon}
                  size={16}
                  color={isDark ? colors.goldStrong : colors.primary}
                />
              </View>
              <Text style={[styles.label, { color: colors.textSecondary }]}>{row.label}</Text>
              <Text style={[styles.value, { color: colors.text }]}>{row.value}</Text>
            </View>
          ))}
        </View>

        <PrimaryButton
          title="Back to Products"
          icon="arrow-left"
          variant="secondary"
          onPress={() => router.back()}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: 18, paddingTop: 14 },
  imageCard: {
    borderRadius: 24,
    borderWidth: 1,
    overflow: "hidden",
    position: "relative",
    backgroundColor: "#E8ECF4",
  },
  img: { width: "100%", height: 250 },
  badgeOverlay: { position: "absolute", top: 14, right: 14 },
  title: {
    fontSize: 23,
    fontWeight: "800",
    letterSpacing: -0.4,
    marginTop: 18,
    marginBottom: 16,
  },
  priceBanner: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 20,
    paddingVertical: 18,
    paddingHorizontal: 12,
    marginBottom: 18,
  },
  priceCol: { flex: 1, alignItems: "center" },
  priceLabel: { color: "#AFC0DC", fontSize: 9.5, fontWeight: "800", letterSpacing: 1.2 },
  priceVal: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
    marginTop: 5,
    fontVariant: ["tabular-nums"],
  },
  priceDivider: { width: 1, height: 34, backgroundColor: "rgba(255,255,255,0.14)" },
  box: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: "hidden",
    marginBottom: 20,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 11,
  },
  rowIcon: { width: 34, height: 34, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  label: { flex: 1, fontSize: 13.5, fontWeight: "600" },
  value: { fontSize: 14, fontWeight: "700" },
});
