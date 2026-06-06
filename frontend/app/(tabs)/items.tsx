import React, { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";

import { Screen } from "@/src/components/ui/Screen";
import { Header } from "@/src/components/ui/Header";
import { Card } from "@/src/components/ui/Card";
import { EmptyState } from "@/src/components/ui/EmptyState";
import { FAB } from "@/src/components/ui/FAB";
import { api } from "@/src/api/client";
import { colors, fonts, radius } from "@/src/theme";
import { formatMoney } from "@/src/utils/format";

export default function ItemsList() {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await api<{ items: any[] }>("/items");
      setItems(data.items || []);
    } catch (e) {
      console.warn(e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const filtered = items.filter((i) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (i.description || "").toLowerCase().includes(q) || (i.hsn_code || "").toLowerCase().includes(q);
  });

  return (
    <Screen>
      <Header title="Items" subtitle={`${items.length} saved item${items.length === 1 ? "" : "s"}`} />

      <View style={styles.searchWrap}>
        <Ionicons name="search" size={16} color={colors.textLight} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search items / HSN"
          placeholderTextColor={colors.textLight}
          style={styles.searchInput}
        />
      </View>

      {loading ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator color={colors.textMain} />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(i) => i.item_id}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120, gap: 10 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.textMain} />}
          ListEmptyComponent={
            <Card>
              <EmptyState
                icon="cube-outline"
                title={query ? "No matches" : "No items yet"}
                description={query ? "Try a different search." : "Save reusable items to speed up billing."}
                actionLabel={query ? undefined : "Add Item"}
                onAction={query ? undefined : () => router.push("/items/new")}
              />
            </Card>
          }
          renderItem={({ item: it }) => (
            <Card onPress={() => router.push(`/items/${it.item_id}`)}>
              <View style={styles.row}>
                <View style={styles.iconWrap}>
                  <Ionicons name="cube" size={18} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{it.description}</Text>
                  <View style={styles.metaRow}>
                    {it.hsn_code ? <Text style={styles.meta}>HSN {it.hsn_code}</Text> : null}
                    {it.unit ? <Text style={styles.meta}>{it.unit}</Text> : null}
                    {it.gst_percent ? <Text style={styles.metaTag}>GST {it.gst_percent}%</Text> : null}
                  </View>
                </View>
                <Text style={styles.rate}>{formatMoney(it.default_rate)}</Text>
              </View>
            </Card>
          )}
        />
      )}

      <FAB label="Add Item" icon="add" onPress={() => router.push("/items/new")} />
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
  row: { flexDirection: "row", alignItems: "center" },
  iconWrap: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: "#DDEBFF",
    alignItems: "center", justifyContent: "center", marginRight: 12,
  },
  name: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.textMain },
  metaRow: { flexDirection: "row", marginTop: 4, gap: 6, flexWrap: "wrap" },
  meta: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
  metaTag: { fontFamily: fonts.bodySemi, fontSize: 11, color: colors.primary, letterSpacing: 0.5 },
  rate: { fontFamily: fonts.headingBlack, fontSize: 16, color: colors.textMain, marginLeft: 12 },
});
