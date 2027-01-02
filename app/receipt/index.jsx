import AsyncStorage from "@react-native-async-storage/async-storage";
import { urduFontStyle } from "../../lib/urdu-font";
import * as FileSystem from "expo-file-system/legacy";
import * as MediaLibrary from "expo-media-library/legacy";
import * as Print from "expo-print";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as Sharing from "expo-sharing";
import { useEffect, useRef, useState } from "react";
import { Alert, Image, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import ViewShot from "react-native-view-shot";
import BrandEmblem from "../../components/BrandEmblem";
import Header from "../../components/header";
import { PrimaryButton, StatusBadge } from "../../components/ui";
import { API_ORIGIN, API_ROOT } from "../../lib/config.js";
import { formatCurrency, useAppTheme } from "../../lib/theme";
import { loadCompany } from "../../lib/company-settings";
import { firebaseConfigured } from "../../lib/firebase";

export default function Receipt() {
  const params = useLocalSearchParams();
  const router = useRouter();
  const shotRef = useRef(null);
  const { colors, shadow } = useAppTheme();
  const insets = useSafeAreaInsets();

  const cart = (() => {
    try {
      return JSON.parse(params.cart || "[]");
    } catch {
      return [];
    }
  })();

  const subtotal = Number(params.subtotal || 0);
  const tax = Number(params.tax || 0);
  const discount = Number(params.discount || 0);
  const total = Number(params.total || 0);
  const paid = Number(params.paid || 0);
  const due = Number(params.due || 0);
  const totalItemsCount = cart.reduce(
    (sum, item) => sum + Number(item.qty ?? item.quantity ?? 1),
    0
  );
  const isComplete = String(params.status || "").toLowerCase() === "complete" || due <= 0;

  const [company, setCompany] = useState(null);

  useEffect(() => {
    const fetchCompany = async () => {
      try {
        if (firebaseConfigured) {
          setCompany(await loadCompany());
          return;
        }
        const token = await AsyncStorage.getItem("token");
        const res = await fetch(`${API_ROOT}/company`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const json = await res.json();
        const c =
          json.company ||
          json.Company ||
          json.data ||
          (Array.isArray(json) ? json[0] : null);
        if (c) setCompany(c);
      } catch (e) {
        console.log("COMPANY FETCH ERROR:", e);
      }
    };
    fetchCompany();
  }, []);

  const saveAsImage = async () => {
    try {
      const { status } = await MediaLibrary.requestPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission", "Gallery access needed to save image");
        return;
      }

      const uri = await shotRef.current.capture();
      const fileName = `invoice_${params.invoice || Date.now()}.png`;
      const dest = `${FileSystem.documentDirectory}${fileName}`;

      await FileSystem.copyAsync({ from: uri, to: dest });
      await MediaLibrary.saveToLibraryAsync(dest);
      await Sharing.shareAsync(dest);

      Alert.alert("Success", "Invoice saved to gallery & shared!");
    } catch (err) {
      console.log(err);
      Alert.alert("Error", "Failed to save image");
    }
  };

  const generatePDF = async () => {
    try {
      const itemsRows = cart
        .map(
          (item) => `
          <tr>
            <td style="padding:10px 8px; border-bottom:1px solid #E2E8F0;">
              ${item.product?.product_name || item.name || "Item"}
            </td>
            <td style="padding:10px 8px; text-align:center; border-bottom:1px solid #E2E8F0;">
              Rs ${Number(item.product?.selling_price ?? item.price ?? 0)}
            </td>
            <td style="padding:10px 8px; text-align:center; border-bottom:1px solid #E2E8F0;">
              ${Number(item.qty ?? item.quantity ?? 1)}
            </td>
            <td style="padding:10px 8px; text-align:right; border-bottom:1px solid #E2E8F0; font-weight:700;">
              Rs ${Number(item.qty ?? item.quantity ?? 1) * Number(item.product?.selling_price ?? item.price ?? 0)}
            </td>
          </tr>`
        )
        .join("");

      const html = `
        <html>
          <head>
            <style>
              body { font-family: Arial, sans-serif; padding: 30px 24px; background: white; color: #0E1A30; }
              .center { text-align: center; }
              .logo { width: 90px; height: 90px; object-fit: contain; margin-bottom: 10px; }
              h1 { color: #0F2B5B; margin: 8px 0 4px; font-size: 24px; }
              .meta { margin: 20px 0; padding: 14px; background: #F4F6FA; border-radius: 10px; }
              table { width: 100%; border-collapse: collapse; margin: 20px 0; }
              th { background: #0F2B5B; color: white; padding: 12px 10px; text-align: left; }
              .total-bar { display: flex; justify-content: space-between; padding: 14px 0; margin-top: 12px; border-top: 3px solid #0F2B5B; font-size: 20px; font-weight: 800; color: #0F2B5B; }
              .row { display: flex; justify-content: space-between; padding: 5px 0; font-size: 14px; }
              .footer { text-align: center; margin-top: 36px; color: #64748B; font-size: 13px; }
            </style>
          </head>
          <body>
            <div class="center">
              ${company?.logo ? `<img src="${API_ORIGIN}/storage/${company.logo}" class="logo" />` : ""}
              <h1>${company?.name || "Wholesale Retail"}</h1>
              <p>${company?.address || ""}<br>Phone: ${company?.phone || ""}</p>
            </div>
            <div class="meta">
              <div class="row"><span><strong>Invoice No:</strong></span><span>#${params.invoice || "N/A"}</span></div>
              <div class="row"><span><strong>Customer:</strong></span><span>${params.customer || "Walk-in"}</span></div>
              <div class="row"><span><strong>Date:</strong></span><span>${params.date || new Date().toLocaleDateString()}</span></div>
            </div>
            <table>
              <thead>
                <tr><th>Product</th><th style="text-align:right;">Price</th><th style="text-align:center;">Qty</th><th style="text-align:right;">Value</th></tr>
              </thead>
              <tbody>${itemsRows}</tbody>
              <tfoot>
                <tr>
                  <td colspan="3" style="padding:12px 8px; border-top:2px solid #0F2B5B; font-weight:700;">Total items</td>
                  <td style="padding:12px 8px; border-top:2px solid #0F2B5B; text-align:right; font-weight:700;">${totalItemsCount}</td>
                </tr>
              </tfoot>
            </table>
            <div class="row"><span>Subtotal</span><span>Rs ${subtotal}</span></div>
            <div class="row"><span>Tax</span><span>Rs ${tax}</span></div>
            <div class="row"><span>Discount</span><span>- Rs ${discount}</span></div>
            <div class="row"><span>Paid</span><span>Rs ${paid}</span></div>
            <div class="row"><span>Due</span><span>Rs ${due}</span></div>
            <div class="row"><span>Previous Balance</span><span>Rs ${params.balance || 0}</span></div>
            <div class="total-bar"><span>TOTAL</span><span>Rs ${total}</span></div>
            <div class="footer"><p>Thank you for shopping with us!</p></div>
          </body>
        </html>`;

      const { uri } = await Print.printToFileAsync({ html });
      await Sharing.shareAsync(uri);
    } catch (err) {
      console.log("PDF Error:", err);
      Alert.alert("Error", "Failed to generate PDF");
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
      <Header
        title="Receipt"
        subtitle={params.invoice ? `Invoice #${params.invoice}` : "Sale invoice"}
        showBack
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 18,
          paddingTop: 14,
          paddingBottom: Math.max(insets.bottom, 20) + 24,
        }}
      >
        <ViewShot
          ref={shotRef}
          options={{ format: "png", quality: 1, result: "tmpfile" }}
        >
          {/* Receipt is always crisp white paper for printing/sharing */}
          <View style={[styles.receiptBox, shadow.md]}>
            <View style={styles.topAccentBar} />

            <View style={styles.brandBlock}>
              {company?.logo ? (
                <Image
                  source={{ uri: company.logo.startsWith("data:") ? company.logo : `${API_ORIGIN}/storage/${company.logo}` }}
                  style={styles.companyLogo}
                />
              ) : (
                <View style={styles.emblemFallback}>
                  <BrandEmblem size={42} />
                </View>
              )}
              <Text style={[styles.companyName, urduFontStyle(company?.name, 20)]}>
                {company?.name || "Wholesale Retail"}
              </Text>
              {company?.address ? (
                <Text style={[styles.companyInfo, urduFontStyle(company.address, 13)]}>{company.address}</Text>
              ) : null}
              {company?.phone ? (
                <Text style={styles.companyInfo}>Phone: {company.phone}</Text>
              ) : null}

              <StatusBadge
                label={isComplete ? "PAID" : "PENDING"}
                tone={isComplete ? "success" : "warning"}
                style={{ marginTop: 10 }}
              />
            </View>

            <View style={styles.metaCard}>
              <MetaRow label="Invoice No" value={`#${params.invoice || "N/A"}`} />
              <MetaRow label="Customer" value={params.customer || "Walk-in Customer"} />
              <MetaRow label="Date" value={params.date || new Date().toISOString().slice(0, 10)} />
            </View>

            <View style={styles.tableHead}>
              <Text style={[styles.col1, styles.tableHeadTxt]}>PRODUCT</Text>
              <Text style={[styles.col2, styles.tableHeadTxt]}>PRICE</Text>
              <Text style={[styles.col3, styles.tableHeadTxt]}>QTY</Text>
              <Text style={[styles.col4, styles.tableHeadTxt]}>VALUE</Text>
            </View>

            {cart.map((item, i) => {
              const qty = Number(item.qty ?? item.quantity ?? 1);
              const price = Number(item.product?.selling_price ?? item.price ?? 0);
              return (
                <View
                  key={i}
                  style={[
                    styles.tableRow,
                    i < cart.length - 1 && {
                      borderBottomWidth: 1,
                      borderBottomColor: "#EEF2F7",
                    },
                  ]}
                >
                  <Text numberOfLines={2} style={[styles.col1, styles.itemName, urduFontStyle(item.product?.product_name || item.name, 13)]}>
                    {item.product?.product_name || item.name || "Item"}
                  </Text>
                  <Text style={[styles.col2, styles.itemPrice]}>
                    {formatCurrency(price)}
                  </Text>
                  <Text style={[styles.col3, styles.itemQty]}>{qty}</Text>
                  <Text style={[styles.col4, styles.itemAmt]}>
                    {formatCurrency(qty * price)}
                  </Text>
                </View>
              );
            })}

            <View style={styles.itemCountRow}>
              <Text style={styles.itemCountLabel}>Total items</Text>
              <Text style={styles.itemCountValue}>{totalItemsCount}</Text>
            </View>

            <View style={styles.dashedLine} />

            <AmountRow label="Subtotal" value={formatCurrency(subtotal)} />
            <AmountRow label="Tax" value={formatCurrency(tax)} />
            <AmountRow label="Discount" value={`- ${formatCurrency(discount)}`} />
            <AmountRow label="Paid" value={formatCurrency(paid)} color="#14804A" />
            <AmountRow label="Due" value={formatCurrency(due)} color={due > 0 ? "#C93B3B" : "#47536B"} />
            <AmountRow label="Prev. Balance" value={formatCurrency(params.balance || 0)} />

            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>TOTAL</Text>
              <Text style={styles.totalValue}>{formatCurrency(total)}</Text>
            </View>

            <View style={styles.footerBox}>
              <Text style={styles.footerTitle}>Thank you for your business!</Text>
              <Text style={styles.footerSub}>Wholesale Retail · Official Invoice</Text>
            </View>
          </View>
        </ViewShot>

        <View style={styles.actions}>
          <PrimaryButton
            title="Share / Download PDF"
            icon="download"
            variant="gradient"
            size="lg"
            onPress={generatePDF}
          />
          <View style={styles.actionRow}>
            <PrimaryButton
              title="Save Image"
              icon="image-plus"
              variant="secondary"
              onPress={saveAsImage}
              style={{ flex: 1 }}
            />
            <PrimaryButton
              title="Back"
              icon="arrow-left"
              variant="outline"
              onPress={() => router.back()}
              style={{ flex: 0.7 }}
            />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

function MetaRow({ label, value }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

function AmountRow({ label, value, color }) {
  return (
    <View style={styles.amountRow}>
      <Text style={styles.amountLabel}>{label}</Text>
      <Text style={[styles.amountVal, color && { color }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  receiptBox: {
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    overflow: "hidden",
    paddingBottom: 22,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  topAccentBar: { height: 6, backgroundColor: "#0F2B5B" },
  brandBlock: { alignItems: "center", paddingTop: 22, paddingHorizontal: 20, paddingBottom: 16 },
  companyLogo: { width: 76, height: 76, resizeMode: "contain", marginBottom: 8 },
  emblemFallback: {
    width: 62,
    height: 62,
    borderRadius: 18,
    backgroundColor: "#FDF6E3",
    borderWidth: 1,
    borderColor: "rgba(205,160,77,0.34)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  companyName: { fontSize: 20, fontWeight: "800", color: "#0F2B5B", textAlign: "center" },
  companyInfo: { textAlign: "center", color: "#64748B", fontSize: 12, marginTop: 3 },
  metaCard: {
    marginHorizontal: 18,
    padding: 13,
    borderRadius: 14,
    backgroundColor: "#F4F6FA",
    gap: 7,
    marginBottom: 18,
  },
  infoRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  label: { color: "#64748B", fontSize: 12.5, fontWeight: "600" },
  value: { fontWeight: "700", color: "#0E1A30", fontSize: 13 },
  tableHead: {
    flexDirection: "row",
    marginHorizontal: 18,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: "#0F2B5B",
  },
  tableHeadTxt: { fontSize: 10, fontWeight: "800", color: "#FFFFFF", letterSpacing: 1 },
  tableRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 11,
    marginHorizontal: 20,
  },
  col1: { flex: 1.7 },
  col2: { flex: 0.95, textAlign: "right" },
  col3: { flex: 0.48, textAlign: "center" },
  col4: { flex: 1.05, textAlign: "right" },
  itemName: { fontSize: 12.5, fontWeight: "600", color: "#0E1A30" },
  itemPrice: { fontSize: 10.5, fontWeight: "600", color: "#47536B" },
  itemQty: { fontSize: 11.5, fontWeight: "700", color: "#64748B" },
  itemAmt: { fontSize: 11.5, fontWeight: "700", color: "#0E1A30", fontVariant: ["tabular-nums"] },
  itemCountRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginHorizontal: 18,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: "#D8E0EB",
  },
  itemCountLabel: { fontSize: 12, fontWeight: "700", color: "#47536B" },
  itemCountValue: { fontSize: 12, fontWeight: "800", color: "#0E1A30", fontVariant: ["tabular-nums"] },
  dashedLine: {
    marginVertical: 14,
    marginHorizontal: 18,
    borderTopWidth: 1.5,
    borderColor: "#CBD5E1",
    borderStyle: "dashed",
  },
  amountRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 4,
  },
  amountLabel: { fontSize: 13, color: "#47536B", fontWeight: "500" },
  amountVal: { fontSize: 13.5, fontWeight: "700", color: "#0E1A30", fontVariant: ["tabular-nums"] },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginHorizontal: 18,
    marginTop: 14,
    paddingTop: 14,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: "#EBF0F9",
  },
  totalLabel: { fontSize: 13, fontWeight: "800", color: "#0F2B5B", letterSpacing: 1 },
  totalValue: { fontSize: 22, fontWeight: "800", color: "#0F2B5B", fontVariant: ["tabular-nums"] },
  footerBox: { alignItems: "center", marginTop: 20, paddingHorizontal: 20 },
  footerTitle: { fontSize: 13, fontWeight: "700", color: "#0F2B5B" },
  footerSub: { fontSize: 11, color: "#94A3B8", marginTop: 3 },
  actions: { marginTop: 18, gap: 10 },
  actionRow: { flexDirection: "row", gap: 10 },
});
