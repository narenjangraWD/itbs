import React from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View, ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, fonts, radius, spacing } from "@/src/theme";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

type Props = {
  title: string;
  onPress?: () => void;
  variant?: Variant;
  size?: Size;
  icon?: keyof typeof Ionicons.glyphMap;
  iconRight?: keyof typeof Ionicons.glyphMap;
  loading?: boolean;
  disabled?: boolean;
  full?: boolean;
  style?: ViewStyle;
};

export function Button({
  title,
  onPress,
  variant = "primary",
  size = "md",
  icon,
  iconRight,
  loading,
  disabled,
  full,
  style,
}: Props) {
  const bg =
    variant === "primary"
      ? colors.textMain
      : variant === "danger"
      ? colors.danger
      : variant === "ghost"
      ? "transparent"
      : colors.surfaceAlt;
  const fg =
    variant === "primary" || variant === "danger"
      ? "#FFFFFF"
      : colors.textMain;
  const border = variant === "secondary" ? colors.border : "transparent";
  const padV = size === "sm" ? 8 : size === "lg" ? 16 : 12;
  const padH = size === "sm" ? 12 : size === "lg" ? 24 : 18;
  const fontSize = size === "sm" ? 13 : size === "lg" ? 16 : 14;

  return (
    <Pressable
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: bg,
          borderColor: border,
          paddingVertical: padV,
          paddingHorizontal: padH,
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
          alignSelf: full ? "stretch" : "flex-start",
        },
        style,
      ]}
    >
      <View style={styles.row}>
        {loading ? (
          <ActivityIndicator color={fg} size="small" />
        ) : (
          <>
            {icon ? <Ionicons name={icon} size={fontSize + 4} color={fg} style={{ marginRight: 8 }} /> : null}
            <Text style={[styles.text, { color: fg, fontSize }]} numberOfLines={1}>{title}</Text>
            {iconRight ? <Ionicons name={iconRight} size={fontSize + 4} color={fg} style={{ marginLeft: 8 }} /> : null}
          </>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
  },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "center" },
  text: { fontFamily: fonts.bodyBold, letterSpacing: 0.2 },
});
