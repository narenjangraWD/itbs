import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";

import { Screen } from "@/src/components/ui/Screen";
import { Header } from "@/src/components/ui/Header";
import { Card } from "@/src/components/ui/Card";
import { Button } from "@/src/components/ui/Button";
import { Badge } from "@/src/components/ui/Badge";
import { SectionLabel } from "@/src/components/ui/Section";
import { EmptyState } from "@/src/components/ui/EmptyState";
import { api } from "@/src/api/client";
import { useAuth } from "@/src/context/AuthContext";
import { colors, fonts, radius, spacing } from "@/src/theme";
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

export default function Dashboard() {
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

  useEffect(() => { load(); }, [load]);

  const onRefresh = () => { setRefreshing(true); load(); };

  if (loading) {
    return (
      <Screen>
        <View style={[styles.center, { flex: 1 }]}>
          <ActivityIndicator color={colors.textMain} />
        </View>
      </Screen>
    );
  }

  const firstName = (user?.name || "there").split(" ")[0];

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.textMain} />}
      >
        <Header
          title={`Hi ${firstName}`}
          subtitle={user?.company_name || "Welcome back to iTBS"}
        />

        {/* Hero revenue card */}
        <View style={{ paddingHorizontal: 20 }}>
          <Card style={styles.hero}>
            <Text style={styles.heroLabel}>Total Revenue Collected</Text>
            <Text style={styles.heroValue}>{formatMoney(stats?.total_revenue)}</Text>
            <View style={styles.heroRow}>
              <View style={styles.heroChip}>
                <Ionicons name="trending-up" size={14} color={colors.success} />
                <Text style={[styles.heroChipText, { color: colors.success }]}>
                  {formatMoney(stats?.this_month_revenue)} this month
                </Text>
              </View>
            </View>
          </Card>
        </View>

        {/* Quick stats grid */}
        <View style={styles.statGrid}>
          <StatTile
            icon="time-outline"
            label="Pending"
            value={formatMoney(stats?.pending_amount)}
            sub={`${stats?.pending_count || 0} bills`}
            tint={colors.warning}
            tintBg={colors.warningBg}
          />
          <StatTile
            icon="checkmark-done-outline"
            label="Paid Bills"
            value={String(stats?.paid_count || 0)}
            sub={`of ${stats?.total_bills || 0} total`}
            tint={colors.success}
            tintBg={colors.successBg}
          />
          <StatTile
            icon="people-outline"
            label="Customers"
            value={String(stats?.customer_count || 0)}
            sub="in your book"
            tint={colors.primary}
            tintBg="#DDEBFF"
          />
          <StatTile
            icon="document-text-outline"
            label="Total Billed"
            value={formatMoney(stats?.total_billed)}
            sub="all time"
            tint={colors.textMain}
            tintBg={colors.surfaceAlt}
          />
        </View>

        {/* Quick actions */}
        <View style={{ paddingHorizontal: 20, marginTop: 20, flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Button title="New Bill" icon="add" full onPress={() => router.push("/bills/new")} />
          </View>
          <View style={{ flex: 1 }}>
            <Button title="Add Customer" icon="person-add-outline" variant="secondary" full onPress={() => router.push("/customers/new")} />
          </View>
        </View>

        {/* Recent bills */}
        <SectionLabel
          label="Recent Bills"
          right={
            (stats?.recent_bills?.length || 0) > 0 ? (
              <Text style={styles.viewAll} onPress={() => router.push("/(tabs)/bills")}>View all →</Text>
            ) : null
          }
        />

        <View style={{ paddingHorizontal: 20, gap: 10 }}>
          {(!stats?.recent_bills || stats.recent_bills.length === 0) ? (
            <Card>
              <EmptyState
                icon="document-text-outline"
                title="No bills yet"
                description="Create your first transport bill in seconds."
                actionLabel="Create Bill"
                onAction={() => router.push("/bills/new")}
              />
            </Card>
          ) : (
            stats.recent_bills.map((b: any) => (
              <Card key={b.bill_id} onPress={() => router.push(`/bills/${b.bill_id}`)}>
                <View style={styles.billRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.billNum}>{b.bill_number}</Text>
                    <Text style={styles.billCust}>{b.customer_snapshot?.name || "-"}</Text>
                    <Text style={styles.billDate}>{formatDate(b.bill_date)}</Text>
                  </View>
                  <View style={{ alignItems: "flex-end" }}>
                    <Text style={styles.billAmount}>{formatMoney(b.grand_total)}</Text>
                    <View style={{ marginTop: 6 }}>
                      <Badge label={b.status} variant={b.status as any} />
                    </View>
                  </View>
                </View>
              </Card>
            ))
          )}
        </View>
      </ScrollView>
    </Screen>
  );
}

function StatTile({ icon, label, value, sub, tint, tintBg }: any) {
  return (
    <View style={styles.tile}>
      <View style={[styles.tileIcon, { backgroundColor: tintBg }]}>
        <Ionicons name={icon} size={18} color={tint} />
      </View>
      <Text style={styles.tileLabel}>{label}</Text>
      <Text style={styles.tileValue} numberOfLines={1}>{value}</Text>
      <Text style={styles.tileSub}>{sub}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: "center", justifyContent: "center" },
  hero: {
    backgroundColor: colors.textMain,
    borderColor: colors.textMain,
    paddingVertical: 22,
  },
  heroLabel: { fontFamily: fonts.bodySemi, fontSize: 11, color: "#94A3B8", letterSpacing: 2, textTransform: "uppercase" },
  heroValue: { fontFamily: fonts.headingBlack, fontSize: 34, color: "#fff", marginTop: 8, letterSpacing: -1 },
  heroRow: { flexDirection: "row", marginTop: 10 },
  heroChip: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.08)",
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999,
  },
  heroChipText: { fontFamily: fonts.bodyBold, fontSize: 12, marginLeft: 6 },
  statGrid: {
    paddingHorizontal: 20,
    marginTop: 16,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  tile: {
    flexBasis: "48%",
    flexGrow: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
  },
  tileIcon: {
    width: 36, height: 36, borderRadius: 18,
    alignItems: "center", justifyContent: "center",
    marginBottom: 10,
  },
  tileLabel: { fontFamily: fonts.bodySemi, fontSize: 11, color: colors.textMuted, letterSpacing: 1.4, textTransform: "uppercase" },
  tileValue: { fontFamily: fonts.headingBlack, fontSize: 20, color: colors.textMain, marginTop: 4, letterSpacing: -0.5 },
  tileSub: { fontFamily: fonts.body, fontSize: 12, color: colors.textLight, marginTop: 2 },
  viewAll: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.primary, paddingHorizontal: 20 },
  billRow: { flexDirection: "row", alignItems: "center" },
  billNum: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.textMain, letterSpacing: 0.5 },
  billCust: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted, marginTop: 2 },
  billDate: { fontFamily: fonts.body, fontSize: 11, color: colors.textLight, marginTop: 4 },
  billAmount: { fontFamily: fonts.headingBlack, fontSize: 17, color: colors.textMain },
});
