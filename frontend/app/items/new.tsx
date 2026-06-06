import React, { useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { router } from "expo-router";

import { Screen } from "@/src/components/ui/Screen";
import { Header } from "@/src/components/ui/Header";
import { Input } from "@/src/components/ui/Input";
import { Button } from "@/src/components/ui/Button";
import { api } from "@/src/api/client";

export default function NewItem() {
  const [description, setDescription] = useState("");
  const [hsn, setHsn] = useState("");
  const [unit, setUnit] = useState("Nos");
  const [rate, setRate] = useState("");
  const [gst, setGst] = useState(""); // no default - admin/user must set explicitly
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<{ description?: string }>({});

  const save = async () => {
    if (!description.trim()) { setErrors({ description: "Description required" }); return; }
    setSaving(true);
    try {
      await api("/items", {
        method: "POST",
        body: {
          description: description.trim(),
          hsn_code: hsn,
          unit: unit || "Nos",
          default_rate: Number(rate) || 0,
          gst_percent: Number(gst) || 0,
        },
      });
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
        <Header title="New Item" subtitle="Reusable item / service" back />
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
          <Input label="Description" required value={description} onChangeText={setDescription} placeholder="e.g., Cement bags 50kg" error={errors.description} autoFocus />
          <View style={{ flexDirection: "row", gap: 10 }}>
            <View style={{ flex: 1 }}><Input label="HSN Code" value={hsn} onChangeText={setHsn} placeholder="e.g., 2523" /></View>
            <View style={{ flex: 1 }}><Input label="Unit" value={unit} onChangeText={setUnit} placeholder="Nos, Kg, Ton" /></View>
          </View>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <View style={{ flex: 1 }}><Input label="Default Rate (₹)" value={rate} onChangeText={setRate} placeholder="0.00" keyboardType="decimal-pad" /></View>
            <View style={{ flex: 1 }}><Input label="GST %" value={gst} onChangeText={setGst} placeholder="e.g., 5 / 12 / 18" keyboardType="decimal-pad" hint="Leave blank if not taxable" /></View>
          </View>

          <View style={{ marginTop: 12, flexDirection: "row", gap: 10 }}>
            <View style={{ flex: 1 }}><Button title="Cancel" variant="secondary" full onPress={() => router.back()} /></View>
            <View style={{ flex: 2 }}><Button title="Save Item" icon="checkmark" full loading={saving} onPress={save} /></View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}
