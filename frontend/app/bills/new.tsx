import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";

import { Screen } from "@/src/components/ui/Screen";
import { Header } from "@/src/components/ui/Header";
import { Card } from "@/src/components/ui/Card";
import { Button } from "@/src/components/ui/Button";
import { Input } from "@/src/components/ui/Input";
import { SectionLabel } from "@/src/components/ui/Section";
import { api } from "@/src/api/client";
import { colors, fonts, radius, spacing } from "@/src/theme";
import { formatMoney } from "@/src/utils/format";

type Customer = {
  customer_id: string;
  name: string;
  phone?: string;
  gstin?: string;
  address?: string;
  email?: string;
};

type Item = {
  item_id: string;
  description: string;
  default_rate?: number;
  hsn_code?: string;
  gst_percent?: number;
  unit?: string;
};

type LineItem = {
  description: string;
  hsn_code: string;
  quantity: string;
  rate: string;
  gst_percent: string;
};

const emptyLine = (): LineItem => ({
  description: "",
  hsn_code: "",
  quantity: "1",
  rate: "",
  gst_percent: "",
});

const todayIso = () => new Date().toISOString().slice(0, 10);

export default function NewBill() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [showCustomerPicker, setShowCustomerPicker] = useState(false);
  const [itemPickerIdx, setItemPickerIdx] = useState<number | null>(null);
  const [billDate, setBillDate] = useState(todayIso());

  // Transport
  const [vehicleNo, setVehicleNo] = useState("");
  const [lrNo, setLrNo] = useState("");
  const [fromLoc, setFromLoc] = useState("");
  const [toLoc, setToLoc] = useState("");
  const [weight, setWeight] = useState("");
  const [freight, setFreight] = useState("");
  const [freightGst, setFreightGst] = useState("5");

  // Items
  const [lines, setLines] = useState<LineItem[]>([emptyLine()]);
  const [notes, setNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [cRes, iRes] = await Promise.all([
          api<{ customers: Customer[] }>("/customers"),
          api<{ items: Item[] }>("/items"),
        ]);
        setCustomers(cRes.customers || []);
        setItems(iRes.items || []);
      } catch (e) {
        console.warn("load failed", e);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const selectedCustomer = customers.find((c) => c.customer_id === customerId) || null;

  // Live totals
  const totals = useMemo(() => {
    let subtotal = 0;
    let gstTotal = 0;
    for (const li of lines) {
      const qty = parseFloat(li.quantity) || 0;
      const rate = parseFloat(li.rate) || 0;
      const gst = parseFloat(li.gst_percent) || 0;
      const amount = qty * rate;
      subtotal += amount;
      gstTotal += (amount * gst) / 100;
    }
    const freightVal = parseFloat(freight) || 0;
    const freightGstVal = parseFloat(freightGst) || 0;
    const freightGstAmt = (freightVal * freightGstVal) / 100;
    gstTotal += freightGstAmt;
    const grand = subtotal + gstTotal + freightVal;
    return {
      subtotal: Math.round(subtotal * 100) / 100,
      gstTotal: Math.round(gstTotal * 100) / 100,
      freight: freightVal,
      grand: Math.round(grand * 100) / 100,
    };
  }, [lines, freight, freightGst]);

  const updateLine = (idx: number, patch: Partial<LineItem>) => {
    setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
  };

  const addLine = () => setLines((p) => [...p, emptyLine()]);
  const removeLine = (idx: number) =>
    setLines((p) => (p.length === 1 ? p : p.filter((_, i) => i !== idx)));

  const applyItem = (idx: number, it: Item) => {
    updateLine(idx, {
      description: it.description,
      hsn_code: it.hsn_code || "",
      rate: String(it.default_rate ?? ""),
      gst_percent: it.gst_percent != null ? String(it.gst_percent) : "",
    });
    setItemPickerIdx(null);
  };

  const onSubmit = useCallback(async () => {
    if (!customerId) {
      Alert.alert("Customer required", "Please select a customer for this bill.");
      return;
    }
    const cleanedLines = lines
      .filter((l) => l.description.trim() || parseFloat(l.rate) > 0)
      .map((l) => {
        const qty = parseFloat(l.quantity) || 0;
        const rate = parseFloat(l.rate) || 0;
        return {
          description: l.description.trim(),
          hsn_code: l.hsn_code.trim() || undefined,
          quantity: qty,
          rate,
          gst_percent: parseFloat(l.gst_percent) || 0,
          amount: qty * rate,
        };
      });
    const freightVal = parseFloat(freight) || 0;
    if (cleanedLines.length === 0 && freightVal <= 0) {
      Alert.alert("Add items or freight", "Add at least one item or set a freight charge.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        customer_id: customerId,
        bill_date: billDate,
        transport: {
          vehicle_no: vehicleNo.trim(),
          lr_no: lrNo.trim(),
          from_location: fromLoc.trim(),
          to_location: toLoc.trim(),
          weight: weight.trim(),
          freight_charges: freightVal,
          freight_gst_percent: parseFloat(freightGst) || 0,
        },
        items: cleanedLines,
        notes: notes.trim(),
      };
      const res = await api<any>("/bills", { method: "POST", body: payload });
      const billId = res?.bill?.bill_id || res?.bill_id;
      if (billId) {
        router.replace(`/bills/${billId}`);
      } else {
        router.replace("/(tabs)/bills");
      }
    } catch (e: any) {
      Alert.alert("Could not create bill", e?.message || "Please try again.");
    } finally {
      setSubmitting(false);
    }
  }, [customerId, billDate, vehicleNo, lrNo, fromLoc, toLoc, weight, freight, freightGst, lines, notes]);

  if (loading) {
    return (
      <Screen>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator color={colors.textMain} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <Header title="New Bill" subtitle="Create a transport invoice" back />

        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 140 }}
          keyboardShouldPersistTaps="handled"
        >
          {/* Customer */}
          <SectionLabel label="Customer" />
          <Pressable onPress={() => setShowCustomerPicker(true)}>
            <Card style={styles.picker}>
              {selectedCustomer ? (
                <View style={{ flex: 1 }}>
                  <Text style={styles.pickerName}>{selectedCustomer.name}</Text>
                  {selectedCustomer.phone ? (
                    <Text style={styles.pickerMeta}>{selectedCustomer.phone}</Text>
                  ) : null}
                  {selectedCustomer.gstin ? (
                    <Text style={styles.pickerMeta}>GSTIN: {selectedCustomer.gstin}</Text>
                  ) : null}
                </View>
              ) : (
                <View style={{ flex: 1 }}>
                  <Text style={styles.pickerPlaceholder}>Select a customer</Text>
                  <Text style={styles.pickerMeta}>Required to create the bill</Text>
                </View>
              )}
              <Ionicons name="chevron-forward" size={20} color={colors.textLight} />
            </Card>
          </Pressable>

          {/* Date */}
          <View style={{ marginTop: 12 }}>
            <Input
              label="Bill Date"
              value={billDate}
              onChangeText={setBillDate}
              placeholder="YYYY-MM-DD"
              autoCapitalize="none"
            />
          </View>

          {/* Transport */}
          <SectionLabel label="Transport Details" />
          <Card>
            <View style={styles.row2}>
              <View style={styles.col}>
                <Input label="Vehicle No" value={vehicleNo} onChangeText={setVehicleNo} placeholder="MH12AB1234" autoCapitalize="characters" />
              </View>
              <View style={styles.col}>
                <Input label="LR / Consignment" value={lrNo} onChangeText={setLrNo} placeholder="LR-001" />
              </View>
            </View>
            <View style={styles.row2}>
              <View style={styles.col}>
                <Input label="From" value={fromLoc} onChangeText={setFromLoc} placeholder="Origin" />
              </View>
              <View style={styles.col}>
                <Input label="To" value={toLoc} onChangeText={setToLoc} placeholder="Destination" />
              </View>
            </View>
            <View style={styles.row2}>
              <View style={styles.col}>
                <Input label="Weight" value={weight} onChangeText={setWeight} placeholder="e.g. 10 tons" />
              </View>
              <View style={styles.col}>
                <Input
                  label="Freight (₹)"
                  value={freight}
                  onChangeText={setFreight}
                  placeholder="0"
                  keyboardType="decimal-pad"
                />
              </View>
            </View>
            <Input
              label="GST on Freight (%)"
              value={freightGst}
              onChangeText={setFreightGst}
              placeholder="5"
              keyboardType="decimal-pad"
              hint="Default 5% as per transport billing norms"
            />
          </Card>

          {/* Items */}
          <SectionLabel
            label="Items"
            right={
              <Text onPress={addLine} style={styles.addBtn}>
                <Ionicons name="add" size={12} /> Add row
              </Text>
            }
          />
          {lines.map((li, idx) => (
            <Card key={idx} style={{ marginBottom: 10 }}>
              <View style={styles.lineHead}>
                <Text style={styles.lineHeadText}>Item {idx + 1}</Text>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  {items.length > 0 ? (
                    <Pressable onPress={() => setItemPickerIdx(idx)} hitSlop={8}>
                      <Text style={styles.fromCatalog}>
                        <Ionicons name="cube-outline" size={12} /> From catalog
                      </Text>
                    </Pressable>
                  ) : null}
                  {lines.length > 1 ? (
                    <Pressable onPress={() => removeLine(idx)} hitSlop={8}>
                      <Ionicons name="trash-outline" size={18} color={colors.danger} />
                    </Pressable>
                  ) : null}
                </View>
              </View>
              <Input
                label="Description"
                value={li.description}
                onChangeText={(v) => updateLine(idx, { description: v })}
                placeholder="Service or goods description"
              />
              <View style={styles.row2}>
                <View style={styles.col}>
                  <Input
                    label="HSN"
                    value={li.hsn_code}
                    onChangeText={(v) => updateLine(idx, { hsn_code: v })}
                    placeholder="Optional"
                  />
                </View>
                <View style={styles.col}>
                  <Input
                    label="Qty"
                    value={li.quantity}
                    onChangeText={(v) => updateLine(idx, { quantity: v })}
                    keyboardType="decimal-pad"
                  />
                </View>
              </View>
              <View style={styles.row2}>
                <View style={styles.col}>
                  <Input
                    label="Rate (₹)"
                    value={li.rate}
                    onChangeText={(v) => updateLine(idx, { rate: v })}
                    keyboardType="decimal-pad"
                  />
                </View>
                <View style={styles.col}>
                  <Input
                    label="GST %"
                    value={li.gst_percent}
                    onChangeText={(v) => updateLine(idx, { gst_percent: v })}
                    keyboardType="decimal-pad"
                  />
                </View>
              </View>
              <View style={styles.lineTotalRow}>
                <Text style={styles.lineTotalLabel}>Line Amount</Text>
                <Text style={styles.lineTotalValue}>
                  {formatMoney((parseFloat(li.quantity) || 0) * (parseFloat(li.rate) || 0))}
                </Text>
              </View>
            </Card>
          ))}

          <Button title="Add another item" icon="add" variant="secondary" onPress={addLine} full style={{ marginTop: 4 }} />

          {/* Notes */}
          <SectionLabel label="Notes" />
          <Card>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder="Add any notes / terms (optional)"
              placeholderTextColor={colors.textLight}
              multiline
              style={styles.notes}
            />
          </Card>

          {/* Totals preview */}
          <SectionLabel label="Summary" />
          <Card>
            <Row label="Subtotal" value={formatMoney(totals.subtotal)} />
            <Row label="GST Total" value={formatMoney(totals.gstTotal)} />
            {totals.freight > 0 ? <Row label="Freight" value={formatMoney(totals.freight)} /> : null}
            <View style={styles.divider} />
            <Row label="Grand Total" value={formatMoney(totals.grand)} bold />
          </Card>
        </ScrollView>

        {/* Sticky CTA */}
        <View style={styles.cta}>
          <Button
            title={submitting ? "Saving..." : `Save Bill • ${formatMoney(totals.grand)}`}
            icon="checkmark"
            loading={submitting}
            onPress={onSubmit}
            full
          />
        </View>
      </KeyboardAvoidingView>

      {/* Customer picker modal */}
      <Modal visible={showCustomerPicker} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowCustomerPicker(false)}>
        <Screen>
          <Header
            title="Choose Customer"
            right={
              <Pressable onPress={() => setShowCustomerPicker(false)} hitSlop={12}>
                <Ionicons name="close" size={24} color={colors.textMain} />
              </Pressable>
            }
          />
          <ScrollView contentContainerStyle={{ padding: 20, gap: 8 }}>
            <Button
              title="Add new customer"
              icon="add"
              variant="secondary"
              full
              onPress={() => {
                setShowCustomerPicker(false);
                router.push("/customers/new");
              }}
            />
            {customers.length === 0 ? (
              <Text style={styles.emptyText}>No customers yet — add one above.</Text>
            ) : (
              customers.map((c) => (
                <Card
                  key={c.customer_id}
                  onPress={() => {
                    setCustomerId(c.customer_id);
                    setShowCustomerPicker(false);
                  }}
                >
                  <Text style={styles.pickerName}>{c.name}</Text>
                  {c.phone ? <Text style={styles.pickerMeta}>{c.phone}</Text> : null}
                  {c.gstin ? <Text style={styles.pickerMeta}>GSTIN: {c.gstin}</Text> : null}
                </Card>
              ))
            )}
          </ScrollView>
        </Screen>
      </Modal>

      {/* Item picker modal */}
      <Modal visible={itemPickerIdx !== null} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setItemPickerIdx(null)}>
        <Screen>
          <Header
            title="Choose Item"
            right={
              <Pressable onPress={() => setItemPickerIdx(null)} hitSlop={12}>
                <Ionicons name="close" size={24} color={colors.textMain} />
              </Pressable>
            }
          />
          <ScrollView contentContainerStyle={{ padding: 20, gap: 8 }}>
            {items.length === 0 ? (
              <Text style={styles.emptyText}>No saved items yet.</Text>
            ) : (
              items.map((it) => (
                <Card
                  key={it.item_id}
                  onPress={() => itemPickerIdx !== null && applyItem(itemPickerIdx, it)}
                >
                  <Text style={styles.pickerName}>{it.description}</Text>
                  <Text style={styles.pickerMeta}>
                    {it.default_rate != null ? formatMoney(it.default_rate) : "-"}
                    {it.gst_percent != null ? ` • GST ${it.gst_percent}%` : ""}
                    {it.hsn_code ? ` • HSN ${it.hsn_code}` : ""}
                    {it.unit ? ` • ${it.unit}` : ""}
                  </Text>
                </Card>
              ))
            )}
          </ScrollView>
        </Screen>
      </Modal>
    </Screen>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <View style={styles.rowLine}>
      <Text style={[styles.rowLabel, bold && styles.rowLabelBold]}>{label}</Text>
      <Text style={[styles.rowValue, bold && styles.rowValueBold]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  picker: { flexDirection: "row", alignItems: "center" },
  pickerName: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.textMain },
  pickerMeta: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted, marginTop: 2 },
  pickerPlaceholder: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.textLight },
  row2: { flexDirection: "row", gap: 10 },
  col: { flex: 1 },
  lineHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
  lineHeadText: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.textMuted, letterSpacing: 1.5, textTransform: "uppercase" },
  fromCatalog: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.primary },
  addBtn: {
    fontFamily: fonts.bodyBold, fontSize: 12,
    paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.surfaceAlt, color: colors.textMain,
    overflow: "hidden",
  },
  lineTotalRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 4 },
  lineTotalLabel: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
  lineTotalValue: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.textMain },
  notes: {
    minHeight: 80,
    fontFamily: fonts.body, fontSize: 14, color: colors.textMain,
    textAlignVertical: "top",
  },
  rowLine: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 6 },
  rowLabel: { fontFamily: fonts.body, fontSize: 14, color: colors.textMuted },
  rowValue: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.textMain },
  rowLabelBold: { fontFamily: fonts.headingBlack, color: colors.textMain, fontSize: 15 },
  rowValueBold: { fontFamily: fonts.headingBlack, fontSize: 18, color: colors.textMain },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 6 },
  cta: {
    position: "absolute", left: 0, right: 0, bottom: 0,
    paddingHorizontal: 20, paddingTop: 12, paddingBottom: Platform.OS === "ios" ? 28 : 16,
    backgroundColor: colors.background,
    borderTopWidth: 1, borderTopColor: colors.border,
  },
  emptyText: { fontFamily: fonts.body, fontSize: 14, color: colors.textMuted, textAlign: "center", marginTop: 24 },
});
