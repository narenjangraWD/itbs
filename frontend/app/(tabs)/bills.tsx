import React, { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";

import { Screen } from "@/src/components/ui/Screen";
import { Header } from "@/src/components/ui/Header";
import { Card } from "@/src/components/ui/Card";
import { Badge } from "@/src/components/ui/Badge";
import { EmptyState } from "@/src/components/ui/EmptyState";
import { FAB } from "@/src/components/ui/FAB";
import { api } from "@/src/api/client";
import { colors, fonts } from "@/src/theme";
import { formatMoney, formatDate } from "@/src/utils/format";

const FILTERS = [
  { key: "all", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "partial", label: "Partial" },
  { key: "paid", label: "Paid" },
] as const;

export default function BillsScreen() {
  const [bills, setBills] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<typeof FILTERS[number]["key"]>("all");
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await api<{ bills: any[] }>(`/bills?status=${filter}`);
      setBills(data.bills || []);
    } catch (e) {
      console.warn("bills load failed", e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filter]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return bills;
    return bills.filter((b) =>
      (b.bill_number || "").toLowerCase().includes(q) ||
      (b.customer_snapshot?.name || "").toLowerCase().includes(q) ||
      (b.transport?.lr_no || "").toLowerCase().includes(q) ||
      (b.transport?.vehicle_no || "").toLowerCase().includes(q)
    );
  }, [bills, query]);

  return (
    <Screen>
      <Header title="Bills" subtitle={`${filtered.length} ${filtered.length === 1 ? "bill" : "bills"}`} />

      <View style={styles.search}>
        <Ionicons name="search" size={18} color={colors.textLight} />
        <TextInput
          placeholder="Search bill no, customer, LR, vehicle…"
          placeholderTextColor={colors.textLight}
          value={query}
          onChangeText={setQuery}
          style={styles.searchInput}
          returnKeyType="search"
        />
        {query ? (
          <Pressable onPress={() => setQuery("")} hitSlop={10}>
            <Ionicons name="close-circle" size={18} color={colors.textLight} />
          </Pressable>
        ) : null}
      </View>

      <View style={styles.chipsRow}>
        {FILTERS.map((f) => {
          const active = filter === f.key;
          return (
            <Pressable key={f.key} onPress={() => setFilter(f.key)} style={[styles.chip, active && styles.chipActive]}>
              <Text style={[styles.chipTxt, active && styles.chipTxtActive]}>{f.label}</Text>
            </Pressable>
          );
        })}
      </View>

      {loading ? (
        <View style={[styles.center, { flex: 1 }]}><ActivityIndicator color={colors.textMain} /></View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(b) => b.bill_id}
          contentContainerStyle={{ paddingBottom: 120, paddingTop: 4 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.textMain} />}
          ListEmptyComponent={
            <EmptyState
              icon="document-text-outline"
              title="No bills here"
              description={query ? "Try a different search." : "Tap below to create your first transport bill."}
              actionLabel="Create Bill"
              onAction={() => router.push("/bills/new")}
            />
          }
          renderItem={({ item }) => (
            <Card style={styles.billRow} onPress={() => router.push(`/bills/${item.bill_id}`)}>
              <View style={{ flex: 1 }}>
                <View style={styles.topRow}>
                  <Text style={styles.billNo}>{item.bill_number}</Text>
                  <Badge label={item.status} variant={item.status as any} />
                </View>
                <Text style={styles.customer} numberOfLines={1}>{item.customer_snapshot?.name || "-"}</Text>
                <View style={styles.metaRow}>
                  <Text style={styles.metaTxt}>{formatDate(item.bill_date)}</Text>
                  {item.transport?.lr_no ? <Text style={styles.metaTxt}> • LR {item.transport.lr_no}</Text> : null}
                  {item.transport?.vehicle_no ? <Text style={styles.metaTxt}> • {item.transport.vehicle_no}</Text> : null}
                </View>
                {(item.transport?.from_location || item.transport?.to_location) ? (
                  <View style={styles.routeRow}>
                    <Ionicons name="navigate-outline" size={11} color={colors.textMuted} />
                    <Text style={styles.routeTxt} numberOfLines={1}>
                      {item.transport?.from_location || "-"} → {item.transport?.to_location || "-"}
                    </Text>
                  </View>
                ) : null}
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={styles.amt}>{formatMoney(item.grand_total)}</Text>
                {(item.paid_amount || 0) > 0 && (item.paid_amount || 0) < (item.grand_total || 0) ? (
                  <Text style={styles.due}>Due {formatMoney((item.grand_total || 0) - (item.paid_amount || 0))}</Text>
                ) : null}
              </View>
            </Card>
          )}
        />
      )}
      <FAB icon="add" label="New Bill" onPress={() => router.push("/bills/new")} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: "center", justifyContent: "center" },
  search: {
    flexDirection: "row", alignItems: "center", marginHorizontal: 20, marginBottom: 12,
    backgroundColor: colors.surface, borderRadius: 14, paddingHorizontal: 14,
    borderWidth: 1, borderColor: colors.border, gap: 10, height: 46,
  },
  searchInput: { flex: 1, fontFamily: fonts.body, fontSize: 14, color: colors.textMain, padding: 0 },
  chipsRow: { flexDirection: "row", paddingHorizontal: 20, gap: 8, marginBottom: 14 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border },
  chipActive: { backgroundColor: colors.textMain, borderColor: colors.textMain },
  chipTxt: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.textMuted, letterSpacing: 0.3 },
  chipTxtActive: { color: "#fff" },

  billRow: { flexDirection: "row", marginHorizontal: 20, marginBottom: 10 },
  topRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  billNo: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.textMain },
  customer: { fontFamily: fonts.bodySemi, fontSize: 15, color: colors.textMain, marginTop: 4 },
  metaRow: { flexDirection: "row", marginTop: 4, flexWrap: "wrap" },
  metaTxt: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
  routeRow: { flexDirection: "row", alignItems: "center", marginTop: 4, gap: 4 },
  routeTxt: { fontFamily: fonts.bodySemi, fontSize: 12, color: colors.textMuted, flex: 1 },
  amt: { fontFamily: fonts.headingBlack, fontSize: 17, color: colors.textMain, letterSpacing: -0.5 },
  due: { fontFamily: fonts.bodySemi, fontSize: 11, color: colors.warning, marginTop: 4 },
});
