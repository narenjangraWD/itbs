import React, { ReactNode } from "react";
import { StyleSheet, View, ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { colors } from "@/src/theme";

type Props = {
  children: ReactNode;
  style?: ViewStyle;
  noTop?: boolean;
  bg?: string;
};

export function Screen({ children, style, noTop, bg }: Props) {
  return (
    <SafeAreaView edges={noTop ? ["left", "right", "bottom"] : ["top", "left", "right", "bottom"]} style={[styles.flex, { backgroundColor: bg || colors.background }]}>
      <StatusBar style="dark" />
      <View style={[styles.flex, style]}>{children}</View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({ flex: { flex: 1 } });
