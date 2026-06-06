import React, { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors, fonts, spacing } from "@/src/theme";

export function SectionLabel({ label, right }: { label: string; right?: ReactNode }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: spacing.lg, marginBottom: spacing.sm, paddingHorizontal: 20 },
  label: { fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 2, textTransform: "uppercase", color: colors.textMuted },
});
