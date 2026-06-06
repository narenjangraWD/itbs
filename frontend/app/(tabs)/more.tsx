import React from "react";
import { Alert, Image, Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";

import { Screen } from "@/src/components/ui/Screen";
import { Header } from "@/src/components/ui/Header";
import { Card } from "@/src/components/ui/Card";
import { useAuth } from "@/src/context/AuthContext";
import { colors, fonts } from "@/src/theme";

export default function MoreScreen() {
  const { user, signOut } = useAuth();

  const onLogout = () => {
    Alert.alert("Sign out?", "You will need to sign in again with Google.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out", style: "destructive", onPress: async () => {
          await signOut();
          router.replace("/");
        }
      },
    ]);
  };

  return (
    <Screen>
      <Header title="More" subtitle="Account & settings" />
      <ScrollView contentContainerStyle={{ paddingBottom: 140 }}>
        <Card style={styles.profileCard}>
          {user?.picture ? (
            <Image source={{ uri: user.picture }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.avatarFallback]}>
              <Text style={styles.avatarTxt}>{(user?.name?.[0] || "N").toUpperCase()}</Text>
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.profileName} numberOfLines={1}>{user?.name}</Text>
            <Text style={styles.profileEmail} numberOfLines={1}>{user?.email}</Text>
            <View style={styles.roleRow}>
              <View style={[styles.rolePill, user?.role === "admin" && styles.adminPill]}>
                <Text style={[styles.roleTxt, user?.role === "admin" && { color: "#fff" }]}>
                  {user?.role === "admin" ? "ADMIN" : "MEMBER"}
                </Text>
              </View>
            </View>
          </View>
        </Card>

        <Text style={styles.sectionLabel}>Business</Text>
        <MenuRow icon="business-outline" label="Company Details" hint="Name, address, GSTIN for PDF" onPress={() => router.push("/settings/company")} />
        <MenuRow icon="document-text-outline" label="All Bills" onPress={() => router.push("/(tabs)/bills")} />
        <MenuRow icon="people-outline" label="Customers" onPress={() => router.push("/(tabs)/customers")} />
        <MenuRow icon="cube-outline" label="Items" onPress={() => router.push("/(tabs)/items")} />

        <Text style={styles.sectionLabel}>About</Text>
        <Card style={styles.aboutCard}>
          <View style={styles.logoBox}><Text style={styles.logoMark}>iTBS</Text></View>
          <Text style={styles.aboutTitle}>iTBS · Transport Billing System</Text>
          <Text style={styles.aboutDesc}>Designed & crafted by <Text style={styles.brand}>Nj</Text></Text>
          <Text style={styles.version}>Version 1.0.0</Text>
        </Card>

        <Pressable onPress={onLogout} style={({ pressed }) => [styles.logoutBtn, { opacity: pressed ? 0.85 : 1 }]}>
          <Ionicons name="log-out-outline" size={18} color={colors.danger} />
          <Text style={styles.logoutTxt}>Sign Out</Text>
        </Pressable>
      </ScrollView>
    </Screen>
  );
}

function MenuRow({ icon, label, hint, onPress }: any) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.menuRow, { opacity: pressed ? 0.85 : 1 }]}>
      <View style={styles.menuIcon}><Ionicons name={icon} size={18} color={colors.textMain} /></View>
      <View style={{ flex: 1 }}>
        <Text style={styles.menuLabel}>{label}</Text>
        {hint ? <Text style={styles.menuHint}>{hint}</Text> : null}
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textLight} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  profileCard: { flexDirection: "row", alignItems: "center", marginHorizontal: 20, marginBottom: 12, gap: 14 },
  avatar: { width: 58, height: 58, borderRadius: 29 },
  avatarFallback: { backgroundColor: colors.textMain, alignItems: "center", justifyContent: "center" },
  avatarTxt: { fontFamily: fonts.headingBlack, fontSize: 24, color: "#fff" },
  profileName: { fontFamily: fonts.headingBlack, fontSize: 17, color: colors.textMain, letterSpacing: -0.3 },
  profileEmail: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted, marginTop: 2 },
  roleRow: { flexDirection: "row", marginTop: 8 },
  rolePill: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, backgroundColor: colors.surfaceAlt },
  adminPill: { backgroundColor: colors.primary },
  roleTxt: { fontFamily: fonts.bodyBold, fontSize: 10, color: colors.textMuted, letterSpacing: 1.2 },

  sectionLabel: { fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 2, textTransform: "uppercase", color: colors.textMuted, marginTop: 18, marginBottom: 8, paddingHorizontal: 20 },

  menuRow: { flexDirection: "row", alignItems: "center", marginHorizontal: 20, marginBottom: 6, paddingVertical: 14, paddingHorizontal: 14, backgroundColor: colors.surface, borderRadius: 14, borderWidth: 1, borderColor: colors.border, gap: 14 },
  menuIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.surfaceAlt, alignItems: "center", justifyContent: "center" },
  menuLabel: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.textMain },
  menuHint: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted, marginTop: 2 },

  aboutCard: { alignItems: "center", marginHorizontal: 20, marginBottom: 16, paddingVertical: 22 },
  logoBox: { width: 56, height: 56, borderRadius: 16, backgroundColor: colors.textMain, alignItems: "center", justifyContent: "center" },
  logoMark: { fontFamily: fonts.headingBlack, fontSize: 16, color: "#fff", letterSpacing: -0.5 },
  aboutTitle: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.textMain, marginTop: 12 },
  aboutDesc: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted, marginTop: 4 },
  brand: { fontFamily: fonts.bodyBold, color: colors.primary },
  version: { fontFamily: fonts.body, fontSize: 11, color: colors.textLight, marginTop: 10 },

  logoutBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", marginHorizontal: 20, paddingVertical: 14, backgroundColor: colors.dangerBg, borderRadius: 14, gap: 8, marginTop: 4 },
  logoutTxt: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.danger },
});
