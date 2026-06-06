import React, { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";

import { Screen } from "@/src/components/ui/Screen";
import { Header } from "@/src/components/ui/Header";
import { Card } from "@/src/components/ui/Card";
import { Badge } from "@/src/components/ui/Badge";
import { EmptyState } from "@/src/components/ui/EmptyState";
import { FAB } from "@/src/components/ui/FAB";
import { useAuth } from "@/src/context/AuthContext";
import { api } from "@/src/api/client";
import { colors, fonts } from "@/src/theme";
import { formatMoney, formatDate } from "@/src/utils/format";

type Stats = {
  total_revenue: number;
  total_billed: number;
  pending_amount: number;
  this_month_revenue: number;
  total_bills: number;
  paid_count: number;
  pending_count: number;
  customer_count: number;
  recent_bills: any[];
};

export default function DashboardScreen() {
  const { user } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api<Stats>("/dashboard/stats");
      setStats(data);
    } catch (e) {
      console.warn("dashboard load failed", e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const onRefresh = () => { setRefreshing(true); load(); };

  if (loading) {
    return (
      <Screen>
        <View style={[styles.center, { flex: 1 }]}><ActivityIndicator color={colors.textMain} /></View>
      </Screen>
    );
  }

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 17) return "Good afternoon";
    return "Good evening";
  })();

  return (
    <Screen>
      <FlatList
        data={stats?.recent_bills || []}
        keyExtractor={(b: any) => b.bill_id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.textMain} />}
        contentContainerStyle={{ paddingBottom: 120 }}
        ListHeaderComponent={
          <View>
            <View style={styles.greetWrap}>
              <View style={{ flex: 1 }}>
                <Text style={styles.greet}>{greeting},</Text>
                <Text style={styles.name} numberOfLines={1}>{user?.name?.split(" ")[0] || "there"}</Text>
              </View>
              <Pressable onPress={() => router.push("/(tabs)/more")} hitSlop={10}>
                <View style={styles.avatar}><Text style={styles.avatarTxt}>{(user?.name?.[0] || "N").toUpperCase()}</Text></View>
              </Pressable>
            </View>

            <View style={styles.heroCard}>
              <Text style={styles.heroLabel}>Total Revenue Collected</Text>
              <Text style={styles.heroAmount}>{formatMoney(stats?.total_revenue || 0)}</Text>
              <View style={styles.heroFoot}>
                <View style={styles.heroPill}>
                  <Ionicons name="trending-up" size={12} color="#A7F3D0" />
                  <Text style={styles.heroPillTxt}>{formatMoney(stats?.this_month_revenue || 0)} this month</Text>
                </View>
              </View>
            </View>

            <View style={styles.row2}>
              <StatTile color="#FEF3C7" iconBg="#F59E0B" icon="time-outline" label="Pending" value={formatMoney(stats?.pending_amount || 0)} sub={`${stats?.pending_count || 0} bills`} />
              <StatTile color="#DBEAFE" iconBg="#0F62FE" icon="document-text-outline" label="Total Billed" value={formatMoney(stats?.total_billed || 0)} sub={`${stats?.total_bills || 0} bills`} />
            </View>
            <View style={styles.row2}>
              <StatTile color="#DEFBE6" iconBg="#198038" icon="checkmark-circle-outline" label="Paid Bills" value={String(stats?.paid_count || 0)} sub="completed" />
              <StatTile color="#F3E8FF" iconBg="#7C3AED" icon="people-outline" label="Customers" value={String(stats?.customer_count || 0)} sub="in book" />
            </View>

            <View style={styles.actionsWrap}>
              <ActionTile icon="add-circle" label="New Bill" onPress={() => router.push("/bills/new")} primary />
              <ActionTile icon="person-add" label="Add Customer" onPress={() => router.push("/customers/new")} />
              <ActionTile icon="cube" label="Add Item" onPress={() => router.push("/items/new")} />
            </View>

            <View style={styles.sectionRow}>
              <Text style={styles.sectionLabel}>Recent Bills</Text>
              <Pressable onPress={() => router.push("/(tabs)/bills")} hitSlop={10}>
                <Text style={styles.viewAll}>View all →</Text>
              </Pressable>
            </View>
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            icon="document-text-outline"
            title="No bills yet"
            description="Create your first transport bill to get started."
            actionLabel="Create Bill"
            onAction={() => router.push("/bills/new")}
          />
        }
        renderItem={({ item }) => (
          <Card style={styles.billRow} onPress={() => router.push(`/bills/${item.bill_id}`)}>
            <View style={{ flex: 1 }}>
              <View style={styles.billTopRow}>
                <Text style={styles.billNo}>{item.bill_number}</Text>
                <Badge label={item.status} variant={item.status as any} />
              </View>
              <Text style={styles.billCustomer} numberOfLines={1}>{item.customer_snapshot?.name || "-"}</Text>
              <Text style={styles.billDate}>{formatDate(item.bill_date)}</Text>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={styles.billAmt}>{formatMoney(item.grand_total)}</Text>
              {item.transport?.lr_no ? <Text style={styles.billLr}>LR: {item.transport.lr_no}</Text> : null}
            </View>
          </Card>
        )}
      />
      <FAB icon="add" label="New Bill" onPress={() => router.push("/bills/new")} />
    </Screen>
  );
}

function StatTile({ color, iconBg, icon, label, value, sub }: any) {
  return (
    <View style={[styles.statTile, { backgroundColor: color }]}>
      <View style={[styles.statIcon, { backgroundColor: iconBg }]}>
        <Ionicons name={icon} size={16} color="#fff" />
      </View>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={styles.statSub}>{sub}</Text>
    </View>
  );
}

function ActionTile({ icon, label, onPress, primary }: any) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.actionTile, primary && styles.actionPrimary, { opacity: pressed ? 0.85 : 1 }]}>
      <Ionicons name={icon} size={20} color={primary ? "#fff" : colors.textMain} />
      <Text style={[styles.actionTxt, primary && { color: "#fff" }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: "center", justifyContent: "center" },
  greetWrap: { flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingTop: 8, paddingBottom: 16 },
  greet: { fontFamily: fonts.body, fontSize: 14, color: colors.textMuted },
  name: { fontFamily: fonts.headingBlack, fontSize: 28, color: colors.textMain, letterSpacing: -1, marginTop: 2 },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.textMain, alignItems: "center", justifyContent: "center" },
  avatarTxt: { fontFamily: fonts.headingBlack, color: "#fff", fontSize: 18 },

  heroCard: { marginHorizontal: 20, backgroundColor: colors.textMain, borderRadius: 24, padding: 24, marginBottom: 12 },
  heroLabel: { fontFamily: fonts.bodySemi, color: "#94A3B8", fontSize: 11, letterSpacing: 2, textTransform: "uppercase" },
  heroAmount: { fontFamily: fonts.headingBlack, color: "#fff", fontSize: 38, letterSpacing: -1.5, marginTop: 8 },
  heroFoot: { marginTop: 12, flexDirection: "row" },
  heroPill: { flexDirection: "row", alignItems: "center", backgroundColor: "rgba(167,243,208,0.12)", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  heroPillTxt: { fontFamily: fonts.bodyBold, fontSize: 12, color: "#A7F3D0", marginLeft: 6 },

  row2: { flexDirection: "row", paddingHorizontal: 20, gap: 12, marginBottom: 12 },
  statTile: { flex: 1, borderRadius: 18, padding: 14 },
  statIcon: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  statLabel: { fontFamily: fonts.bodySemi, fontSize: 10, letterSpacing: 1.5, textTransform: "uppercase", color: colors.textMuted, marginTop: 10 },
  statValue: { fontFamily: fonts.headingBlack, fontSize: 20, color: colors.textMain, marginTop: 4, letterSpacing: -0.5 },
  statSub: { fontFamily: fonts.body, fontSize: 11, color: colors.textMuted, marginTop: 2 },

  actionsWrap: { flexDirection: "row", paddingHorizontal: 20, gap: 10, marginTop: 8 },
  actionTile: { flex: 1, backgroundColor: colors.surface, borderRadius: 16, paddingVertical: 16, paddingHorizontal: 8, alignItems: "center", borderWidth: 1, borderColor: colors.border },
  actionPrimary: { backgroundColor: colors.textMain, borderColor: colors.textMain },
  actionTxt: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.textMain, marginTop: 6, textAlign: "center" },

  sectionRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20, marginTop: 24, marginBottom: 8 },
  sectionLabel: { fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 2, textTransform: "uppercase", color: colors.textMuted },
  viewAll: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.primary },

  billRow: { flexDirection: "row", marginHorizontal: 20, marginBottom: 10 },
  billTopRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  billNo: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.textMain },
  billCustomer: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.textMain, marginTop: 4 },
  billDate: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted, marginTop: 2 },
  billAmt: { fontFamily: fonts.headingBlack, fontSize: 16, color: colors.textMain, letterSpacing: -0.5 },
  billLr: { fontFamily: fonts.body, fontSize: 11, color: colors.textMuted, marginTop: 4 },
});
