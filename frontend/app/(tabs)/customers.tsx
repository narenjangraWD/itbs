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

export default function CustomersList() {
  const [customers, setCustomers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await api<{ customers: any[] }>("/customers");
      setCustomers(data.customers || []);
    } catch (e) {
      console.warn(e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const filtered = customers.filter((c) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      (c.name || "").toLowerCase().includes(q) ||
      (c.phone || "").toLowerCase().includes(q) ||
      (c.email || "").toLowerCase().includes(q)
    );
  });

  return (
    <Screen>
      <Header title="Customers" subtitle={`${customers.length} customer${customers.length === 1 ? "" : "s"}`} />

      <View style={styles.searchWrap}>
        <Ionicons name="search" size={16} color={colors.textLight} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search by name, phone, email"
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
          keyExtractor={(c) => c.customer_id}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120, gap: 10 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.textMain} />}
          ListEmptyComponent={
            <Card>
              <EmptyState
                icon="people-outline"
                title={query ? "No matches" : "No customers yet"}
                description={query ? "Try a different search." : "Add your first customer to start billing."}
                actionLabel={query ? undefined : "Add Customer"}
                onAction={query ? undefined : () => router.push("/customers/new")}
              />
            </Card>
          }
          renderItem={({ item: c }) => (
            <Card onPress={() => router.push(`/customers/${c.customer_id}`)}>
              <View style={styles.row}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{(c.name || "?").charAt(0).toUpperCase()}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{c.name}</Text>
                  {c.phone ? <Text style={styles.meta}>{c.phone}</Text> : null}
                  {c.address ? <Text style={styles.meta} numberOfLines={1}>{c.address}</Text> : null}
                  {c.gstin ? <Text style={styles.gst}>GSTIN: {c.gstin}</Text> : null}
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textLight} />
              </View>
            </Card>
          )}
        />
      )}

      <FAB label="Add" icon="person-add-outline" onPress={() => router.push("/customers/new")} />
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
  avatar: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surfaceAlt,
    alignItems: "center", justifyContent: "center", marginRight: 12,
  },
  avatarText: { fontFamily: fonts.headingBlack, fontSize: 18, color: colors.textMain },
  name: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.textMain },
  meta: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted, marginTop: 2 },
  gst: { fontFamily: fonts.bodySemi, fontSize: 11, color: colors.primary, marginTop: 4, letterSpacing: 0.5 },
});
