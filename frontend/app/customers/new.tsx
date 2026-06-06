import React, { useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { router } from "expo-router";

import { Screen } from "@/src/components/ui/Screen";
import { Header } from "@/src/components/ui/Header";
import { Input } from "@/src/components/ui/Input";
import { Button } from "@/src/components/ui/Button";
import { api } from "@/src/api/client";

export default function NewCustomer() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [gstin, setGstin] = useState("");
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<{ name?: string }>({});

  const save = async () => {
    if (!name.trim()) { setErrors({ name: "Name is required" }); return; }
    setSaving(true);
    try {
      await api("/customers", { method: "POST", body: { name: name.trim(), phone, email, address, gstin } });
      router.back();
    } catch (e: any) {
      Alert.alert("Couldn't save", e?.message || "Try again");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <Header title="New Customer" subtitle="Add a customer to your book" back />
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
          <Input label="Name" required value={name} onChangeText={setName} placeholder="e.g., ABC Logistics" error={errors.name} autoFocus />
          <Input label="Phone" value={phone} onChangeText={setPhone} placeholder="10-digit phone" keyboardType="phone-pad" />
          <Input label="Email" value={email} onChangeText={setEmail} placeholder="contact@example.com" keyboardType="email-address" autoCapitalize="none" />
          <Input label="Address" value={address} onChangeText={setAddress} placeholder="Billing address" multiline numberOfLines={3} style={{ minHeight: 80, textAlignVertical: "top" }} />
          <Input label="GSTIN (optional)" value={gstin} onChangeText={(v) => setGstin(v.toUpperCase())} placeholder="22AAAAA0000A1Z5" autoCapitalize="characters" />

          <View style={{ marginTop: 12, flexDirection: "row", gap: 10 }}>
            <View style={{ flex: 1 }}><Button title="Cancel" variant="secondary" full onPress={() => router.back()} /></View>
            <View style={{ flex: 2 }}><Button title="Save Customer" icon="checkmark" full loading={saving} onPress={save} /></View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}
