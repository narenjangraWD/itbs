import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors, fonts } from "@/src/theme";

type Variant = "paid" | "pending" | "partial" | "neutral" | "info";

const MAP: Record<Variant, { bg: string; fg: string }> = {
  paid: { bg: colors.successBg, fg: colors.success },
  pending: { bg: colors.warningBg, fg: colors.warning },
  partial: { bg: "#FFE7C2", fg: "#9A3412" },
  neutral: { bg: colors.surfaceAlt, fg: colors.textMuted },
  info: { bg: "#DDEBFF", fg: colors.primary },
};

export function Badge({ label, variant = "neutral" }: { label: string; variant?: Variant }) {
  const c = MAP[variant];
  return (
    <View style={[styles.badge, { backgroundColor: c.bg }]}>
      <Text style={[styles.text, { color: c.fg }]}>{label.toUpperCase()}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    alignSelf: "flex-start",
  },
  text: {
    fontFamily: fonts.bodyBold,
    fontSize: 10,
    letterSpacing: 1,
  },
});
