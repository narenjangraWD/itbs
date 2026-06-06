import React from "react";
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";

import { Screen } from "@/src/components/ui/Screen";
import { Header } from "@/src/components/ui/Header";
import { Card } from "@/src/components/ui/Card";
import { useAuth } from "@/src/context/AuthContext";
import { colors, fonts, radius } from "@/src/theme";

export default function More() {
  const { user, signOut } = useAuth();

  const handleSignOut = () => {
    Alert.alert("Sign out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out", style: "destructive",
        onPress: async () => { await signOut(); router.replace("/"); },
      },
    ]);
  };

  return (
    <Screen>
      <Header title="More" subtitle="Account & settings" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32, gap: 12 }}>
        {/* Profile Card */}
        <Card>
          <View style={styles.profileRow}>
            {user?.picture ? (
              <Image source={{ uri: user.picture }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.avatarFallback]}>
                <Text style={styles.avatarText}>{(user?.name || "?").charAt(0).toUpperCase()}</Text>
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{user?.name}</Text>
              <Text style={styles.email}>{user?.email}</Text>
              <View style={styles.roleChip}>
                <Text style={styles.roleText}>{(user?.role || "user").toUpperCase()}</Text>
              </View>
            </View>
          </View>
        </Card>

        <Row
          icon="business-outline"
          title="Company Details"
          subtitle={user?.company_name || "Set up your company for PDFs"}
          onPress={() => router.push("/settings/company")}
        />
        <Row
          icon="document-text-outline"
          title="All Bills"
          subtitle="Browse your billing history"
          onPress={() => router.push("/(tabs)/bills")}
        />
        <Row
          icon="people-outline"
          title="Customers"
          subtitle="Manage your customer book"
          onPress={() => router.push("/(tabs)/customers")}
        />
        <Row
          icon="cube-outline"
          title="Items / Services"
          subtitle="Reusable items master"
          onPress={() => router.push("/(tabs)/items")}
        />
        <Row
          icon="log-out-outline"
          title="Sign Out"
          subtitle="You'll need to sign in again"
          onPress={handleSignOut}
          danger
        />

        <Text style={styles.footer}>iTBS · Intelligent Transport Billing System</Text>
        <Text style={styles.brand}>by Nj</Text>
      </ScrollView>
    </Screen>
  );
}

function Row({ icon, title, subtitle, onPress, danger }: any) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}>
      <View style={[styles.rowIcon, danger ? { backgroundColor: colors.dangerBg } : null]}>
        <Ionicons name={icon} size={18} color={danger ? colors.danger : colors.textMain} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.rowTitle, danger ? { color: colors.danger } : null]}>{title}</Text>
        <Text style={styles.rowSub} numberOfLines={1}>{subtitle}</Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color={colors.textLight} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  profileRow: { flexDirection: "row", alignItems: "center" },
  avatar: { width: 56, height: 56, borderRadius: 28, marginRight: 14 },
  avatarFallback: { backgroundColor: colors.surfaceAlt, alignItems: "center", justifyContent: "center" },
  avatarText: { fontFamily: fonts.headingBlack, fontSize: 22, color: colors.textMain },
  name: { fontFamily: fonts.headingBlack, fontSize: 18, color: colors.textMain },
  email: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted, marginTop: 2 },
  roleChip: { alignSelf: "flex-start", marginTop: 6, backgroundColor: colors.textMain, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999 },
  roleText: { fontFamily: fonts.bodyBold, fontSize: 10, color: "#fff", letterSpacing: 1 },
  row: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: colors.surface, borderRadius: radius.lg,
    borderWidth: 1, borderColor: colors.border, padding: 14,
  },
  rowIcon: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surfaceAlt,
    alignItems: "center", justifyContent: "center", marginRight: 12,
  },
  rowTitle: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.textMain },
  rowSub: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted, marginTop: 2 },
  footer: { fontFamily: fonts.bodySemi, fontSize: 11, color: colors.textLight, textAlign: "center", marginTop: 24, letterSpacing: 1 },
  brand: { fontFamily: fonts.bodyBold, fontSize: 11, color: colors.primary, textAlign: "center", marginTop: 4 },
});
