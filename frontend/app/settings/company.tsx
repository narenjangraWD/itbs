import React, { useState } from "react";
import { Alert, Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";

import { Screen } from "@/src/components/ui/Screen";
import { Header } from "@/src/components/ui/Header";
import { Input } from "@/src/components/ui/Input";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { useAuth } from "@/src/context/AuthContext";
import { colors, fonts } from "@/src/theme";

export default function CompanySettings() {
  const { user, updateCompany } = useAuth();
  const [name, setName] = useState(user?.company_name || "");
  const [address, setAddress] = useState(user?.company_address || "");
  const [gstin, setGstin] = useState(user?.company_gstin || "");
  const [phone, setPhone] = useState(user?.company_phone || "");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      await updateCompany({
        company_name: name.trim(),
        company_address: address,
        company_gstin: gstin.toUpperCase(),
        company_phone: phone,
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
          </Card>

          <Input label="Company / Brand Name" required value={name} onChangeText={setName} placeholder="e.g., iTBS Transport Co." hint="Appears as title on PDFs" />
          <Input label="Address" value={address} onChangeText={setAddress} placeholder="Office / billing address" multiline style={{ minHeight: 80, textAlignVertical: "top" }} />
          <Input label="GSTIN" value={gstin} onChangeText={(v) => setGstin(v.toUpperCase())} placeholder="22AAAAA0000A1Z5" autoCapitalize="characters" />
          <Input label="Phone" value={phone} onChangeText={setPhone} placeholder="Contact phone" keyboardType="phone-pad" />

          <Button title="Save Company Details" icon="checkmark" full loading={saving} onPress={save} style={{ marginTop: 8 }} />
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
});
