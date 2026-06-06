import React, { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";

import { Screen } from "@/src/components/ui/Screen";
import { Header } from "@/src/components/ui/Header";
import { Card } from "@/src/components/ui/Card";
import { Badge } from "@/src/components/ui/Badge";
import { EmptyState } from "@/src/components/ui/EmptyState";
import { FAB } from "@/src/components/ui/FAB";
import { api } from "@/src/api/client";
import { colors, fonts, radius } from "@/src/theme";
import { formatMoney, formatDate } from "@/src/utils/format";

type Bill = any;
const TABS = [
  { id: "all", label: "All" },
  { id: "pending", label: "Pending" },
  { id: "partial", label: "Partial" },
  { id: "paid", label: "Paid" },
];

export default function BillsList() {
  const [bills, setBills] = useState<Bill[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<string>("all");
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await api<{ bills: Bill[] }>(`/bills${filter !== "all" ? `?status=${filter}` : ""}`);
      setBills(data.bills || []);
    } catch (e) {
      console.warn(e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filter]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const filtered = bills.filter((b) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      (b.bill_number || "").toLowerCase().includes(q) ||
      (b.customer_snapshot?.name || "").toLowerCase().includes(q) ||
      (b.transport?.vehicle_no || "").toLowerCase().includes(q) ||
      (b.transport?.lr_no || "").toLowerCase().includes(q)
    );
  });

  return (
    <Screen>
      <Header title="Bills" subtitle={`${bills.length} bill${bills.length === 1 ? "" : "s"} in your records`} />

      {/* Search */}
      <View style={styles.searchWrap}>
        <Ionicons name="search" size={16} color={colors.textLight} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search by bill #, customer, vehicle, LR"
          placeholderTextColor={colors.textLight}
          style={styles.searchInput}
        />
      </View>

      {/* Tabs */}
      <View style={styles.tabs}>
        {TABS.map((t) => (
          <Text
            key={t.id}
            onPress={() => setFilter(t.id)}
            style={[styles.tab, filter === t.id && styles.tabActive]}
          >
            {t.label}
          </Text>
        ))}
      </View>

      {loading ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator color={colors.textMain} />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(b) => b.bill_id}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120, gap: 10 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.textMain} />}
          ListEmptyComponent={
            <Card>
              <EmptyState
                icon="document-text-outline"
                title={query ? "No matching bills" : "No bills here yet"}
                description={query ? "Try a different search term." : "Tap the + button to create your first bill."}
              />
            </Card>
          }
          renderItem={({ item: b }) => (
            <Card onPress={() => router.push(`/bills/${b.bill_id}`)}>
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <View style={styles.topRow}>
                    <Text style={styles.billNum}>{b.bill_number}</Text>
                    <Badge label={b.status} variant={b.status} />
                  </View>
                  <Text style={styles.cust} numberOfLines={1}>{b.customer_snapshot?.name || "-"}</Text>
                  <View style={styles.metaRow}>
                    {b.transport?.vehicle_no ? (
                      <Text style={styles.meta}><Ionicons name="car-outline" size={11} /> {b.transport.vehicle_no}</Text>
                    ) : null}
                    {b.transport?.lr_no ? (
                      <Text style={styles.meta}>• LR {b.transport.lr_no}</Text>
                    ) : null}
                  </View>
                  <Text style={styles.date}>{formatDate(b.bill_date)}</Text>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={styles.amount}>{formatMoney(b.grand_total)}</Text>
                  {b.paid_amount > 0 && b.paid_amount < b.grand_total ? (
                    <Text style={styles.balance}>Bal {formatMoney(b.grand_total - b.paid_amount)}</Text>
                  ) : null}
                </View>
              </View>
            </Card>
          )}
        />
      )}

      <FAB label="New Bill" icon="add" onPress={() => router.push("/bills/new")} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  searchWrap: {
    marginHorizontal: 20, marginBottom: 12,
    flexDirection: "row", alignItems: "center",
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    borderRadius: radius.md, paddingHorizontal: 14, height: 44,
  },
  searchInput: { flex: 1, marginLeft: 10, fontFamily: fonts.body, fontSize: 14, color: colors.textMain },
  tabs: { flexDirection: "row", paddingHorizontal: 20, marginBottom: 12, gap: 8, flexWrap: "wrap" },
  tab: {
    fontFamily: fonts.bodyBold, fontSize: 12, letterSpacing: 0.5,
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999,
    backgroundColor: colors.surfaceAlt, color: colors.textMuted,
    overflow: "hidden",
  },
  tabActive: { backgroundColor: colors.textMain, color: "#fff" },
  row: { flexDirection: "row" },
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  billNum: { fontFamily: fonts.headingBlack, fontSize: 16, color: colors.textMain, letterSpacing: 0.5 },
  cust: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.textMain, marginTop: 4 },
  metaRow: { flexDirection: "row", marginTop: 4, gap: 6 },
  meta: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
  date: { fontFamily: fonts.body, fontSize: 11, color: colors.textLight, marginTop: 4 },
  amount: { fontFamily: fonts.headingBlack, fontSize: 18, color: colors.textMain, marginLeft: 12 },
  balance: { fontFamily: fonts.bodySemi, fontSize: 11, color: colors.warning, marginTop: 4 },
});
