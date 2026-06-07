import React, { useEffect, useMemo, useState } from "react";
import { Alert, Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";

import { Screen } from "@/src/components/ui/Screen";
import { Header } from "@/src/components/ui/Header";
import { Input } from "@/src/components/ui/Input";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { useAuth } from "@/src/context/AuthContext";
import { colors, fonts, radius } from "@/src/theme";

const DEFAULT_PREFIX = "iTBS";

function sanitizePrefix(raw: string): string {
  // Allow letters, digits, dash and underscore — keep up to 8 chars.
  return raw.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 8);
}

function derivedPrefix(name: string): string {
  const token = (name || "").split(/\s+/)[0]?.replace(/[^A-Za-z0-9]/g, "") || "";
  return token ? token.slice(0, 6).toUpperCase() : DEFAULT_PREFIX;
}

export default function CompanySettings() {
  const { user, updateCompany } = useAuth();
  const isAdmin = user?.role === "admin";

  const [name, setName] = useState(user?.company_name || "");
  const [address, setAddress] = useState(user?.company_address || "");
  const [gstin, setGstin] = useState(user?.company_gstin || "");
  const [phone, setPhone] = useState(user?.company_phone || "");
  const [billPrefix, setBillPrefix] = useState(user?.bill_prefix || "");
  const [saving, setSaving] = useState(false);

  // Sync form state when the auth user loads/changes (e.g., first mount before /me resolved).
  useEffect(() => {
    if (!user) return;
    setName((prev) => (prev ? prev : user.company_name || ""));
    setAddress((prev) => (prev ? prev : user.company_address || ""));
    setGstin((prev) => (prev ? prev : user.company_gstin || ""));
    setPhone((prev) => (prev ? prev : user.company_phone || ""));
    setBillPrefix((prev) => (prev ? prev : user.bill_prefix || ""));
  }, [user]);

  // Effective prefix that will actually be used on new bills
  const effectivePrefix = useMemo(() => {
    const explicit = billPrefix.trim();
    if (explicit) return explicit;
    return derivedPrefix(name) || DEFAULT_PREFIX;
  }, [billPrefix, name]);

  const save = async () => {
    setSaving(true);
    try {
      await updateCompany({
        company_name: name.trim(),
        company_address: address,
        company_gstin: gstin.toUpperCase(),
        company_phone: phone,
        // Only admins can change prefix; for non-admins we still send the
        // existing value so the backend never receives a null surprise.
        bill_prefix: isAdmin ? billPrefix.trim() : user?.bill_prefix || "",
      });
      Alert.alert("Saved", "Company details updated. These will appear on your PDFs.");
    } catch (e: any) {
      Alert.alert("Couldn't save", e?.message || "Try again");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <Header title="Company" subtitle="These appear on bills & PDFs" back />
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">

          <Card style={styles.previewCard}>
            <Image source={require("@/assets/logo.png")} style={styles.logo} resizeMode="contain" />
            <Text style={styles.previewName}>{name || "iTBS"}</Text>
            <Text style={styles.previewTag}>Transport Billing System</Text>
            <View style={styles.previewChip}>
              <Text style={styles.previewChipLabel}>NEXT BILL #</Text>
              <Text style={styles.previewChipValue}>{`${effectivePrefix}-0001`}</Text>
            </View>
          </Card>

          <Input label="Company / Brand Name" required value={name} onChangeText={setName} placeholder="e.g., iTBS Transport Co." hint="Appears as title on PDFs" />
          <Input label="Address" value={address} onChangeText={setAddress} placeholder="Office / billing address" multiline style={{ minHeight: 80, textAlignVertical: "top" }} />
          <Input label="GSTIN" value={gstin} onChangeText={(v) => setGstin(v.toUpperCase())} placeholder="22AAAAA0000A1Z5" autoCapitalize="characters" />
          <Input label="Phone" value={phone} onChangeText={setPhone} placeholder="Contact phone" keyboardType="phone-pad" />

          <View style={styles.sectionDivider} />
          <Text style={styles.sectionTitle}>Bill Numbering</Text>
          <Text style={styles.sectionHint}>
            Bills are numbered as <Text style={styles.mono}>PREFIX-0001</Text>, increasing by 1 for every new bill.
          </Text>

          {isAdmin ? (
            <Input
              label="Bill Prefix"
              value={billPrefix}
              onChangeText={(v) => setBillPrefix(sanitizePrefix(v))}
              placeholder={DEFAULT_PREFIX}
              autoCapitalize="characters"
              hint={`Leave blank to auto-use "${derivedPrefix(name)}". Letters, numbers, '-' or '_' only (max 8).`}
            />
          ) : (
            <View style={styles.lockedRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.lockedLabel}>Bill Prefix</Text>
                <Text style={styles.lockedValue}>{effectivePrefix}</Text>
              </View>
              <View style={styles.lockBadge}>
                <Text style={styles.lockBadgeText}>ADMIN ONLY</Text>
              </View>
            </View>
          )}

          <Button title="Save Company Details" icon="checkmark" full loading={saving} onPress={save} style={{ marginTop: 16 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  previewCard: { alignItems: "center", paddingVertical: 24, marginBottom: 20 },
  logo: { width: 64, height: 64, marginBottom: 12 },
  previewName: { fontFamily: fonts.headingBlack, fontSize: 22, color: colors.textMain, letterSpacing: -0.5 },
  previewTag: { fontFamily: fonts.bodySemi, fontSize: 11, color: colors.textMuted, letterSpacing: 2, textTransform: "uppercase", marginTop: 4 },
  previewChip: {
    marginTop: 14, flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: colors.surfaceAlt, borderRadius: 999,
    paddingHorizontal: 12, paddingVertical: 6,
    borderWidth: 1, borderColor: colors.border,
  },
  previewChipLabel: { fontFamily: fonts.bodyBold, fontSize: 10, color: colors.textMuted, letterSpacing: 1.5 },
  previewChipValue: { fontFamily: fonts.headingBlack, fontSize: 13, color: colors.textMain, letterSpacing: 0.3 },

  sectionDivider: { height: 1, backgroundColor: colors.border, marginVertical: 18, opacity: 0.7 },
  sectionTitle: { fontFamily: fonts.headingBlack, fontSize: 13, letterSpacing: 2, color: colors.textMain, textTransform: "uppercase", marginBottom: 4 },
  sectionHint: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted, marginBottom: 12, lineHeight: 18 },
  mono: { fontFamily: fonts.bodyBold, color: colors.textMain },

  lockedRow: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: colors.surfaceAlt, borderRadius: radius.lg,
    borderWidth: 1, borderColor: colors.border, padding: 14,
  },
  lockedLabel: { fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 1.5, color: colors.textMuted, textTransform: "uppercase" },
  lockedValue: { fontFamily: fonts.headingBlack, fontSize: 16, color: colors.textMain, marginTop: 2 },
  lockBadge: { backgroundColor: colors.textMain, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  lockBadgeText: { fontFamily: fonts.bodyBold, fontSize: 9, color: "#fff", letterSpacing: 1 },
});
