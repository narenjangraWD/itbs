import React, { useEffect, useState } from "react";
import { ActivityIndicator, Image, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuth } from "@/src/context/AuthContext";
import { colors, fonts } from "@/src/theme";

export default function Login() {
  const { user, loading, signInWithGoogle } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && user) {
      router.replace("/(tabs)/dashboard");
    }
  }, [user, loading]);

  const handleSignIn = async () => {
    try {
      setError(null);
      setSubmitting(true);
      await signInWithGoogle();
    } catch (e: any) {
      setError(e?.message || "Sign-in failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.flex, styles.center, { backgroundColor: colors.textMain }]}>
        <ActivityIndicator color="#fff" />
      </View>
    );
  }

  return (
    <View style={styles.flex}>
      <LinearGradient colors={["#0F172A", "#1E293B", "#0F172A"]} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={styles.flex}>
        <View style={styles.heroWrap}>
          <View style={styles.logoMark}>
            <Text style={styles.logoText}>iTBS</Text>
          </View>
          <Text style={styles.tagline}>Transport Billing System</Text>
          <Text style={styles.brandLine}>by <Text style={styles.brandAccent}>Nj</Text></Text>
        </View>

        <View style={styles.featureList}>
          {[
            { icon: "document-text-outline" as const, t: "Smart GST Bills", d: "Auto-calc taxes & freight" },
            { icon: "car-outline" as const, t: "Transport Tracking", d: "LR no, vehicle, route & weight" },
            { icon: "print-outline" as const, t: "Print / Share PDF", d: "Professional invoices, instantly" },
          ].map((f) => (
            <View key={f.t} style={styles.featureRow}>
              <View style={styles.featureIcon}>
                <Ionicons name={f.icon} size={18} color="#fff" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.featureTitle}>{f.t}</Text>
                <Text style={styles.featureDesc}>{f.d}</Text>
              </View>
            </View>
          ))}
        </View>

        <View style={styles.bottom}>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Pressable
            disabled={submitting}
            onPress={handleSignIn}
            style={({ pressed }) => [styles.googleBtn, { opacity: pressed || submitting ? 0.85 : 1 }]}
          >
            {submitting ? (
              <ActivityIndicator color={colors.textMain} />
            ) : (
              <>
                <View style={styles.gIcon}>
                  <Text style={styles.gIconText}>G</Text>
                </View>
                <Text style={styles.googleText}>Continue with Google</Text>
              </>
            )}
          </Pressable>
          <Text style={styles.legal}>
            By continuing you agree to use iTBS responsibly for your transport billing needs.
          </Text>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: "center", justifyContent: "center" },
  heroWrap: { alignItems: "center", marginTop: 64, paddingHorizontal: 24 },
  logoMark: {
    width: 96, height: 96, borderRadius: 24,
    backgroundColor: "#fff",
    alignItems: "center", justifyContent: "center",
    shadowColor: "#000", shadowOpacity: 0.3, shadowRadius: 30, shadowOffset: { width: 0, height: 12 },
  },
  logoText: { fontFamily: fonts.headingBlack, fontSize: 28, color: colors.textMain, letterSpacing: -1 },
  tagline: {
    fontFamily: fonts.headingSemi, fontSize: 28, color: "#fff",
    marginTop: 24, letterSpacing: -0.5, textAlign: "center",
  },
  brandLine: { fontFamily: fonts.body, fontSize: 14, color: "#94A3B8", marginTop: 8 },
  brandAccent: { fontFamily: fonts.bodyBold, color: "#60A5FA" },
  featureList: { paddingHorizontal: 32, marginTop: 48, gap: 18 },
  featureRow: { flexDirection: "row", alignItems: "center" },
  featureIcon: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1, borderColor: "rgba(255,255,255,0.1)",
    alignItems: "center", justifyContent: "center", marginRight: 14,
  },
  featureTitle: { fontFamily: fonts.bodyBold, fontSize: 15, color: "#fff" },
  featureDesc: { fontFamily: fonts.body, fontSize: 13, color: "#94A3B8", marginTop: 2 },
  bottom: { marginTop: "auto", paddingHorizontal: 24, paddingBottom: 24 },
  googleBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    backgroundColor: "#fff", paddingVertical: 16, borderRadius: 16,
    shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 20, shadowOffset: { width: 0, height: 6 },
  },
  gIcon: { width: 24, height: 24, borderRadius: 12, backgroundColor: "#4285F4", alignItems: "center", justifyContent: "center", marginRight: 12 },
  gIconText: { fontFamily: fonts.headingBlack, color: "#fff", fontSize: 14 },
  googleText: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.textMain, letterSpacing: 0.2 },
  legal: { fontFamily: fonts.body, fontSize: 11, color: "#64748B", textAlign: "center", marginTop: 16, lineHeight: 16 },
  error: { color: "#FCA5A5", fontFamily: fonts.bodySemi, fontSize: 13, textAlign: "center", marginBottom: 12 },
});
