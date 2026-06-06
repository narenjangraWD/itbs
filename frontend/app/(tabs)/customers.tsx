import React, { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";

import { Screen } from "@/src/components/ui/Screen";
import { Header } from "@/src/components/ui/Header";
import { Card } from "@/src/components/ui/Card";
import { EmptyState } from "@/src/components/ui/EmptyState";
import { FAB } from "@/src/components/ui/FAB";
import { api } from "@/src/api/client";
import { colors, fonts } from "@/src/theme";

export default function CustomersScreen() {
  const [customers, setCustomers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await api<{ customers: any[] }>("/customers");
      setCustomers(data.customers || []);
    } catch (e) { console.warn(e); } finally {
      setLoading(false); setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((c) =>
      (c.name || "").toLowerCase().includes(q) ||
      (c.phone || "").toLowerCase().includes(q) ||
      (c.gstin || "").toLowerCase().includes(q)
    );
  }, [customers, query]);

  return (
    <Screen>
      <Header title="Customers" subtitle={`${filtered.length} ${filtered.length === 1 ? "customer" : "customers"}`} />
      <View style={styles.search}>
        <Ionicons name="search" size={18} color={colors.textLight} />
        <TextInput
          placeholder="Search name, phone, GSTIN…"
          placeholderTextColor={colors.textLight}
          value={query}
          onChangeText={setQuery}
          style={styles.searchInput}
        />
        {query ? (<Pressable onPress={() => setQuery("")} hitSlop={10}><Ionicons name="close-circle" size={18} color={colors.textLight} /></Pressable>) : null}
      </View>
      {loading ? (
        <View style={[styles.center, { flex: 1 }]}><ActivityIndicator color={colors.textMain} /></View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(c) => c.customer_id}
          contentContainerStyle={{ paddingBottom: 120 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.textMain} />}
          ListEmptyComponent={
            <EmptyState
              icon="people-outline"
              title="No customers yet"
              description="Add your first customer to start creating bills."
              actionLabel="Add Customer"
              onAction={() => router.push("/customers/new")}
            />
          }
          renderItem={({ item }) => (
            <Card style={styles.row} onPress={() => router.push(`/customers/${item.customer_id}`)}>
              <View style={styles.avatar}><Text style={styles.avatarTxt}>{(item.name?.[0] || "?").toUpperCase()}</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.name} numberOfLines={1}>{item.name}</Text>
                <View style={styles.metaRow}>
                  {item.phone ? (<><Ionicons name="call-outline" size={11} color={colors.textMuted} /><Text style={styles.metaTxt}>{item.phone}</Text></>) : null}
                  {item.gstin ? (<Text style={[styles.metaTxt, { marginLeft: item.phone ? 8 : 0 }]}>GSTIN {item.gstin}</Text>) : null}
                </View>
                {item.address ? <Text style={styles.addr} numberOfLines={1}>{item.address}</Text> : null}
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textLight} />
            </Card>
          )}
        />
      )}
      <FAB icon="add" label="New Customer" onPress={() => router.push("/customers/new")} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: "center", justifyContent: "center" },
  search: { flexDirection: "row", alignItems: "center", marginHorizontal: 20, marginBottom: 12, backgroundColor: colors.surface, borderRadius: 14, paddingHorizontal: 14, borderWidth: 1, borderColor: colors.border, gap: 10, height: 46 },
  searchInput: { flex: 1, fontFamily: fonts.body, fontSize: 14, color: colors.textMain, padding: 0 },
  row: { flexDirection: "row", alignItems: "center", marginHorizontal: 20, marginBottom: 10, gap: 14 },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.surfaceAlt, alignItems: "center", justifyContent: "center" },
  avatarTxt: { fontFamily: fonts.headingBlack, fontSize: 18, color: colors.textMain },
  name: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.textMain },
  metaRow: { flexDirection: "row", alignItems: "center", marginTop: 3, gap: 4 },
  metaTxt: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
  addr: { fontFamily: fonts.body, fontSize: 12, color: colors.textLight, marginTop: 2 },
});
