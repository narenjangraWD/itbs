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
import { formatMoney } from "@/src/utils/format";

export default function ItemsScreen() {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await api<{ items: any[] }>("/items");
      setItems(data.items || []);
    } catch (e) { console.warn(e); } finally {
      setLoading(false); setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((i) =>
      (i.description || "").toLowerCase().includes(q) ||
      (i.hsn_code || "").toLowerCase().includes(q)
    );
  }, [items, query]);

  return (
    <Screen>
      <Header title="Items" subtitle="Reusable services & charges" />
      <View style={styles.search}>
        <Ionicons name="search" size={18} color={colors.textLight} />
        <TextInput
          placeholder="Search item, HSN…"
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
          keyExtractor={(i) => i.item_id}
          contentContainerStyle={{ paddingBottom: 120 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.textMain} />}
          ListEmptyComponent={
            <EmptyState
              icon="cube-outline"
              title="No items yet"
              description="Save commonly-used services (Freight, Loading, etc.) for faster billing."
              actionLabel="Add Item"
              onAction={() => router.push("/items/new")}
            />
          }
          renderItem={({ item }) => (
            <Card style={styles.row} onPress={() => router.push(`/items/${item.item_id}`)}>
              <View style={styles.iconWrap}><Ionicons name="cube" size={18} color={colors.textMain} /></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.name} numberOfLines={1}>{item.description}</Text>
                <View style={styles.metaRow}>
                  {item.hsn_code ? <Text style={styles.metaTxt}>HSN {item.hsn_code}</Text> : null}
                  {item.hsn_code && (item.gst_percent || item.unit) ? <Text style={styles.metaDot}> • </Text> : null}
                  {(item.gst_percent || item.gst_percent === 0) ? <Text style={styles.metaTxt}>GST {item.gst_percent}%</Text> : null}
                  {item.unit ? <Text style={styles.metaTxt}> • {item.unit}</Text> : null}
                </View>
              </View>
              <Text style={styles.rate}>{formatMoney(item.default_rate || 0)}</Text>
            </Card>
          )}
        />
      )}
      <FAB icon="add" label="New Item" onPress={() => router.push("/items/new")} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: "center", justifyContent: "center" },
  search: { flexDirection: "row", alignItems: "center", marginHorizontal: 20, marginBottom: 12, backgroundColor: colors.surface, borderRadius: 14, paddingHorizontal: 14, borderWidth: 1, borderColor: colors.border, gap: 10, height: 46 },
  searchInput: { flex: 1, fontFamily: fonts.body, fontSize: 14, color: colors.textMain, padding: 0 },
  row: { flexDirection: "row", alignItems: "center", marginHorizontal: 20, marginBottom: 10, gap: 14 },
  iconWrap: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.surfaceAlt, alignItems: "center", justifyContent: "center" },
  name: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.textMain },
  metaRow: { flexDirection: "row", marginTop: 3, flexWrap: "wrap" },
  metaTxt: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
  metaDot: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
  rate: { fontFamily: fonts.headingBlack, fontSize: 15, color: colors.textMain, letterSpacing: -0.3 },
});
