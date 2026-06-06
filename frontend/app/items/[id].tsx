import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, ScrollView, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";

import { Screen } from "@/src/components/ui/Screen";
import { Header } from "@/src/components/ui/Header";
import { Input } from "@/src/components/ui/Input";
import { Button } from "@/src/components/ui/Button";
import { api } from "@/src/api/client";
import { colors } from "@/src/theme";

export default function ItemDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [item, setItem] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api<{ items: any[] }>("/items");
      const it = res.items.find((x) => x.item_id === id);
      setItem(it);
    } catch (e) { console.warn(e); } finally { setLoading(false); }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  if (loading || !item) {
    return (
      <Screen>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator color={colors.textMain} />
        </View>
      </Screen>
    );
  }

  const save = async () => {
    if (!item.description?.trim()) { Alert.alert("Validation", "Description required"); return; }
    setSaving(true);
    try {
      await api(`/items/${id}`, {
        method: "PUT",
        body: {
          description: item.description,
          hsn_code: item.hsn_code || "",
          unit: item.unit || "Nos",
          default_rate: Number(item.default_rate) || 0,
          gst_percent: Number(item.gst_percent) || 0,
        },
      });
      Alert.alert("Saved", "Item updated");
    } catch (e: any) {
      Alert.alert("Couldn't save", e?.message);
    } finally { setSaving(false); }
  };

  const remove = () => {
    Alert.alert("Delete item?", "This cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: async () => {
        try { await api(`/items/${id}`, { method: "DELETE" }); router.back(); }
        catch (e: any) { Alert.alert("Error", e?.message); }
      }},
    ]);
  };

  return (
    <Screen>
      <Header title="Item" subtitle={item.description} back />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
        <Input label="Description" required value={item.description || ""} onChangeText={(v) => setItem({ ...item, description: v })} />
        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1 }}><Input label="HSN Code" value={item.hsn_code || ""} onChangeText={(v) => setItem({ ...item, hsn_code: v })} /></View>
          <View style={{ flex: 1 }}><Input label="Unit" value={item.unit || ""} onChangeText={(v) => setItem({ ...item, unit: v })} /></View>
        </View>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1 }}><Input label="Default Rate (₹)" value={String(item.default_rate ?? "")} onChangeText={(v) => setItem({ ...item, default_rate: v })} keyboardType="decimal-pad" /></View>
          <View style={{ flex: 1 }}><Input label="GST %" value={String(item.gst_percent ?? "")} onChangeText={(v) => setItem({ ...item, gst_percent: v })} keyboardType="decimal-pad" /></View>
        </View>

        <View style={{ flexDirection: "row", gap: 10, marginTop: 8 }}>
          <View style={{ flex: 1 }}><Button title="Delete" variant="danger" icon="trash-outline" full onPress={remove} /></View>
          <View style={{ flex: 2 }}><Button title="Save Changes" icon="checkmark" full loading={saving} onPress={save} /></View>
        </View>
      </ScrollView>
    </Screen>
  );
}
