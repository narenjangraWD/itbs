import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";

import { Screen } from "@/src/components/ui/Screen";
import { Header } from "@/src/components/ui/Header";
import { Input } from "@/src/components/ui/Input";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Badge } from "@/src/components/ui/Badge";
import { SectionLabel } from "@/src/components/ui/Section";
import { api } from "@/src/api/client";
import { colors, fonts } from "@/src/theme";
import { formatMoney, formatDate } from "@/src/utils/format";

export default function CustomerDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [customer, setCustomer] = useState<any>(null);
  const [bills, setBills] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [custRes, billRes] = await Promise.all([
        api<{ customers: any[] }>("/customers"),
        api<{ bills: any[] }>(`/customers/${id}/bills`),
      ]);
      const c = custRes.customers.find((x) => x.customer_id === id);
      setCustomer(c);
      setBills(billRes.bills || []);
    } catch (e) {
      console.warn(e);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  if (loading || !customer) {
    return (
      <Screen>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator color={colors.textMain} />
        </View>
      </Screen>
    );
  }

  const save = async () => {
    if (!customer.name?.trim()) { Alert.alert("Validation", "Name is required"); return; }
    setSaving(true);
    try {
      await api(`/customers/${id}`, { method: "PUT", body: {
        name: customer.name, phone: customer.phone || "", email: customer.email || "",
        address: customer.address || "", gstin: customer.gstin || "",
      } });
      Alert.alert("Saved", "Customer updated");
    } catch (e: any) {
      Alert.alert("Couldn't save", e?.message || "Try again");
    } finally {
      setSaving(false);
    }
  };

  const remove = () => {
    Alert.alert("Delete customer?", "This cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete", style: "destructive",
        onPress: async () => {
          try { await api(`/customers/${id}`, { method: "DELETE" }); router.back(); }
          catch (e: any) { Alert.alert("Error", e?.message); }
        },
      },
    ]);
  };

  const totalBilled = bills.reduce((s, b) => s + (b.grand_total || 0), 0);
  const totalPaid = bills.reduce((s, b) => s + (b.paid_amount || 0), 0);

  return (
    <Screen>
      <Header title="Customer" subtitle={customer.name} back />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">

        {/* Summary */}
        <View style={styles.summary}>
          <View style={styles.summaryCell}>
            <Text style={styles.sLabel}>Bills</Text>
            <Text style={styles.sValue}>{bills.length}</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.summaryCell}>
            <Text style={styles.sLabel}>Billed</Text>
            <Text style={styles.sValue}>{formatMoney(totalBilled)}</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.summaryCell}>
            <Text style={styles.sLabel}>Paid</Text>
            <Text style={styles.sValue}>{formatMoney(totalPaid)}</Text>
          </View>
        </View>

        <Input label="Name" required value={customer.name || ""} onChangeText={(v) => setCustomer({ ...customer, name: v })} />
        <Input label="Phone" value={customer.phone || ""} onChangeText={(v) => setCustomer({ ...customer, phone: v })} keyboardType="phone-pad" />
        <Input label="Email" value={customer.email || ""} onChangeText={(v) => setCustomer({ ...customer, email: v })} keyboardType="email-address" autoCapitalize="none" />
        <Input label="Address" value={customer.address || ""} onChangeText={(v) => setCustomer({ ...customer, address: v })} multiline style={{ minHeight: 80, textAlignVertical: "top" }} />
        <Input label="GSTIN" value={customer.gstin || ""} onChangeText={(v) => setCustomer({ ...customer, gstin: v.toUpperCase() })} autoCapitalize="characters" />

        <View style={{ flexDirection: "row", gap: 10, marginTop: 8 }}>
          <View style={{ flex: 1 }}><Button title="Delete" variant="danger" icon="trash-outline" full onPress={remove} /></View>
          <View style={{ flex: 2 }}><Button title="Save Changes" icon="checkmark" full loading={saving} onPress={save} /></View>
        </View>

        <SectionLabel label={`Billing History (${bills.length})`} />
        <View style={{ gap: 10 }}>
          {bills.length === 0 ? (
            <Card><Text style={styles.empty}>No bills yet for this customer.</Text></Card>
          ) : bills.map((b) => (
            <Card key={b.bill_id} onPress={() => router.push(`/bills/${b.bill_id}`)}>
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.bNum}>{b.bill_number}</Text>
                  <Text style={styles.bDate}>{formatDate(b.bill_date)}</Text>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={styles.bAmt}>{formatMoney(b.grand_total)}</Text>
                  <View style={{ marginTop: 4 }}><Badge label={b.status} variant={b.status} /></View>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.textLight} style={{ marginLeft: 10 }} />
              </View>
            </Card>
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  summary: { flexDirection: "row", backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 16, marginBottom: 18 },
  summaryCell: { flex: 1, alignItems: "center" },
  divider: { width: 1, backgroundColor: colors.border },
  sLabel: { fontFamily: fonts.bodySemi, fontSize: 10, color: colors.textMuted, letterSpacing: 1.5, textTransform: "uppercase" },
  sValue: { fontFamily: fonts.headingBlack, fontSize: 16, color: colors.textMain, marginTop: 4 },
  bNum: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.textMain, letterSpacing: 0.5 },
  bDate: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted, marginTop: 2 },
  bAmt: { fontFamily: fonts.headingBlack, fontSize: 15, color: colors.textMain },
  empty: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted, textAlign: "center", paddingVertical: 12 },
});
