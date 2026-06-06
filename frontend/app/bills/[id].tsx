import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";

import { Screen } from "@/src/components/ui/Screen";
import { Header } from "@/src/components/ui/Header";
import { Card } from "@/src/components/ui/Card";
import { Button } from "@/src/components/ui/Button";
import { Input } from "@/src/components/ui/Input";
import { Badge } from "@/src/components/ui/Badge";
import { SectionLabel } from "@/src/components/ui/Section";
import { api } from "@/src/api/client";
import { useAuth } from "@/src/context/AuthContext";
import { colors, fonts, radius } from "@/src/theme";
import { formatMoney, formatDate } from "@/src/utils/format";
import { buildBillHtml } from "@/src/utils/billPdf";

export default function BillDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const [bill, setBill] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("cash");
  const [payNote, setPayNote] = useState("");
  const [paySubmitting, setPaySubmitting] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const res = await api<{ bill: any }>(`/bills/${id}`);
      setBill(res.bill);
    } catch (e: any) {
      Alert.alert("Bill not found", e?.message || "");
      router.back();
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const buildPdfPayload = () => {
    if (!bill) return null;
    return buildBillHtml(
      {
        bill_number: bill.bill_number,
        bill_date: bill.bill_date,
        customer_snapshot: {
          name: bill.customer_snapshot?.name,
          phone: bill.customer_snapshot?.phone,
          email: bill.customer_snapshot?.email,
          address: bill.customer_snapshot?.address,
          gstin: bill.customer_snapshot?.gst_number || bill.customer_snapshot?.gstin,
        },
        transport: bill.transport || {},
        items: (bill.items || []).map((li: any) => ({
          description: li.description,
          hsn_code: li.hsn_code,
          quantity: li.quantity,
          rate: li.rate,
          gst_percent: li.gst_percent,
          amount: li.amount,
        })),
        subtotal: bill.subtotal,
        gst_total: bill.gst_total,
        freight_charges: bill.freight_charges,
        grand_total: bill.grand_total,
        paid_amount: bill.paid_amount || 0,
        status: bill.status,
        notes: bill.notes,
      },
      {
        company_name: user?.company_name || "iTBS",
        company_address: user?.company_address || "",
        company_gstin: user?.company_gstin || "",
        company_phone: user?.company_phone || "",
      },
    );
  };

  const onShareOrPrint = useCallback(async (mode: "share" | "print") => {
    const html = buildPdfPayload();
    if (!html) return;
    setExporting(true);
    try {
      if (mode === "print") {
        await Print.printAsync({ html });
      } else {
        const { uri } = await Print.printToFileAsync({ html, base64: false });
        const canShare = await Sharing.isAvailableAsync();
        if (canShare) {
          await Sharing.shareAsync(uri, { mimeType: "application/pdf", dialogTitle: bill.bill_number });
        } else {
          Alert.alert("PDF created", uri);
        }
      }
    } catch (e: any) {
      Alert.alert(mode === "print" ? "Print failed" : "Share failed", e?.message || "Try again.");
    } finally {
      setExporting(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bill, user]);

  const onRecordPayment = useCallback(async () => {
    const amt = parseFloat(payAmount);
    if (!amt || amt <= 0) {
      Alert.alert("Invalid amount", "Please enter a positive amount.");
      return;
    }
    setPaySubmitting(true);
    try {
      const res = await api<{ bill: any }>(`/bills/${id}/payments`, {
        method: "POST",
        body: { amount: amt, method: payMethod, note: payNote },
      });
      setBill(res.bill);
      setPayOpen(false);
      setPayAmount("");
      setPayNote("");
    } catch (e: any) {
      Alert.alert("Could not record payment", e?.message || "");
    } finally {
      setPaySubmitting(false);
    }
  }, [id, payAmount, payMethod, payNote]);

  const onDelete = useCallback(() => {
    Alert.alert(
      "Delete bill?",
      "This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await api(`/bills/${id}`, { method: "DELETE" });
              router.back();
            } catch (e: any) {
              Alert.alert("Delete failed", e?.message || "");
            }
          },
        },
      ],
    );
  }, [id]);

  if (loading || !bill) {
    return (
      <Screen>
        <Header title="Bill" back />
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator color={colors.textMain} />
        </View>
      </Screen>
    );
  }

  const balance = Math.max((bill.grand_total || 0) - (bill.paid_amount || 0), 0);
  const c = bill.customer_snapshot || {};
  const t = bill.transport || {};

  return (
    <Screen>
      <Header
        title={bill.bill_number}
        subtitle={formatDate(bill.bill_date)}
        back
        right={
          <Pressable onPress={onDelete} hitSlop={12} style={styles.iconBtn}>
            <Ionicons name="trash-outline" size={20} color={colors.danger} />
          </Pressable>
        }
      />

      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 160 }}>
        {/* Status & total hero */}
        <Card style={styles.hero}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
            <View>
              <Text style={styles.heroLabel}>Grand Total</Text>
              <Text style={styles.heroValue}>{formatMoney(bill.grand_total)}</Text>
              {bill.paid_amount > 0 ? (
                <Text style={styles.heroSub}>
                  Paid {formatMoney(bill.paid_amount)} • Balance {formatMoney(balance)}
                </Text>
              ) : null}
            </View>
            <Badge label={bill.status} variant={bill.status} />
          </View>
        </Card>

        {/* Customer */}
        <SectionLabel label="Bill To" />
        <Card>
          <Text style={styles.lineTitle}>{c.name || "-"}</Text>
          {c.phone ? <Text style={styles.lineMeta}>{c.phone}</Text> : null}
          {c.email ? <Text style={styles.lineMeta}>{c.email}</Text> : null}
          {c.address ? <Text style={styles.lineMeta}>{c.address}</Text> : null}
          {(c.gst_number || c.gstin) ? <Text style={styles.lineMeta}>GSTIN: {c.gst_number || c.gstin}</Text> : null}
        </Card>

        {/* Transport */}
        {(t.vehicle_no || t.lr_no || t.from_location || t.to_location || t.weight || (t.freight_charges || 0) > 0) ? (
          <>
            <SectionLabel label="Transport" />
            <Card>
              {t.vehicle_no ? <KV k="Vehicle" v={t.vehicle_no} /> : null}
              {t.lr_no ? <KV k="LR / Consignment" v={t.lr_no} /> : null}
              {(t.from_location || t.to_location) ? (
                <KV k="Route" v={`${t.from_location || "-"} → ${t.to_location || "-"}`} />
              ) : null}
              {t.weight ? <KV k="Weight" v={t.weight} /> : null}
              {(t.freight_charges || 0) > 0 ? (
                <KV k={`Freight (GST ${t.freight_gst_percent || 0}%)`} v={formatMoney(t.freight_charges)} />
              ) : null}
            </Card>
          </>
        ) : null}

        {/* Items */}
        <SectionLabel label="Items" />
        {(bill.items || []).length === 0 ? (
          <Card>
            <Text style={styles.lineMeta}>No items</Text>
          </Card>
        ) : (
          (bill.items || []).map((li: any, i: number) => (
            <Card key={i} style={{ marginBottom: 8 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={styles.lineTitle}>{li.description}</Text>
                  <Text style={styles.lineMeta}>
                    Qty {li.quantity} × {formatMoney(li.rate)} • GST {li.gst_percent || 0}%
                    {li.hsn_code ? `  • HSN ${li.hsn_code}` : ""}
                  </Text>
                </View>
                <Text style={styles.lineAmount}>{formatMoney(li.amount)}</Text>
              </View>
            </Card>
          ))
        )}

        {/* Totals */}
        <SectionLabel label="Summary" />
        <Card>
          <KV k="Subtotal" v={formatMoney(bill.subtotal)} />
          <KV k="GST Total" v={formatMoney(bill.gst_total)} />
          {(bill.freight_charges || 0) > 0 ? <KV k="Freight" v={formatMoney(bill.freight_charges)} /> : null}
          <View style={styles.divider} />
          <View style={styles.rowLine}>
            <Text style={styles.grandLabel}>Grand Total</Text>
            <Text style={styles.grandValue}>{formatMoney(bill.grand_total)}</Text>
          </View>
          {bill.paid_amount > 0 ? <KV k="Paid" v={formatMoney(bill.paid_amount)} /> : null}
          {balance > 0 ? <KV k="Balance Due" v={formatMoney(balance)} highlight /> : null}
        </Card>

        {bill.notes ? (
          <>
            <SectionLabel label="Notes" />
            <Card>
              <Text style={styles.lineMeta}>{bill.notes}</Text>
            </Card>
          </>
        ) : null}
      </ScrollView>

      {/* Sticky actions */}
      <View style={styles.cta}>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Button title="Share PDF" icon="share-outline" loading={exporting} onPress={() => onShareOrPrint("share")} full />
          </View>
          <View style={{ flex: 1 }}>
            <Button title="Print" icon="print-outline" variant="secondary" onPress={() => onShareOrPrint("print")} full />
          </View>
        </View>
        {balance > 0 ? (
          <Button
            title={`Record Payment • ${formatMoney(balance)} due`}
            icon="cash-outline"
            variant="secondary"
            onPress={() => { setPayAmount(String(balance)); setPayOpen(true); }}
            full
            style={{ marginTop: 8 }}
          />
        ) : null}
      </View>

      {/* Payment modal */}
      <Modal visible={payOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setPayOpen(false)}>
        <Screen>
          <Header
            title="Record Payment"
            subtitle={`Balance due ${formatMoney(balance)}`}
            right={
              <Pressable onPress={() => setPayOpen(false)} hitSlop={12}>
                <Ionicons name="close" size={24} color={colors.textMain} />
              </Pressable>
            }
          />
          <ScrollView contentContainerStyle={{ padding: 20 }}>
            <Input
              label="Amount (₹)"
              value={payAmount}
              onChangeText={setPayAmount}
              keyboardType="decimal-pad"
              placeholder="0.00"
            />
            <View style={styles.methods}>
              {["cash", "upi", "bank", "cheque"].map((m) => (
                <Pressable
                  key={m}
                  onPress={() => setPayMethod(m)}
                  style={[styles.method, payMethod === m && styles.methodActive]}
                >
                  <Text style={[styles.methodText, payMethod === m && styles.methodTextActive]}>
                    {m.toUpperCase()}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Input
              label="Note"
              value={payNote}
              onChangeText={setPayNote}
              placeholder="Reference / remark (optional)"
            />
            <Button
              title={paySubmitting ? "Saving..." : "Save payment"}
              icon="checkmark"
              loading={paySubmitting}
              onPress={onRecordPayment}
              full
              style={{ marginTop: 8 }}
            />
          </ScrollView>
        </Screen>
      </Modal>
    </Screen>
  );
}

function KV({ k, v, highlight }: { k: string; v: string; highlight?: boolean }) {
  return (
    <View style={styles.rowLine}>
      <Text style={styles.kvLabel}>{k}</Text>
      <Text style={[styles.kvValue, highlight && { color: colors.warning }]}>{v}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  hero: { backgroundColor: colors.textMain, borderColor: colors.textMain, paddingVertical: 22 },
  heroLabel: { fontFamily: fonts.bodySemi, fontSize: 11, color: "#94A3B8", letterSpacing: 2, textTransform: "uppercase" },
  heroValue: { fontFamily: fonts.headingBlack, fontSize: 32, color: "#fff", marginTop: 4, letterSpacing: -1 },
  heroSub: { fontFamily: fonts.body, fontSize: 12, color: "#CBD5E1", marginTop: 6 },
  lineTitle: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.textMain },
  lineMeta: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted, marginTop: 2 },
  lineAmount: { fontFamily: fonts.headingBlack, fontSize: 15, color: colors.textMain },
  rowLine: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 5 },
  kvLabel: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted },
  kvValue: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.textMain },
  grandLabel: { fontFamily: fonts.headingBlack, fontSize: 15, color: colors.textMain },
  grandValue: { fontFamily: fonts.headingBlack, fontSize: 18, color: colors.textMain },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 6 },
  cta: {
    position: "absolute", left: 0, right: 0, bottom: 0,
    paddingHorizontal: 20, paddingTop: 12,
    paddingBottom: Platform.OS === "ios" ? 28 : 16,
    backgroundColor: colors.background,
    borderTopWidth: 1, borderTopColor: colors.border,
  },
  methods: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 14 },
  method: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 999, backgroundColor: colors.surfaceAlt },
  methodActive: { backgroundColor: colors.textMain },
  methodText: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.textMuted, letterSpacing: 1 },
  methodTextActive: { color: "#fff" },
});
