import React, { useEffect } from "react";
import { useRouter } from "expo-router";
import { View, ActivityIndicator } from "react-native";
import { Colors } from "../../lib/colors";

export default function AddTab() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/add-plug" as any);
  }, []);
  return (
    <View style={{ flex: 1, backgroundColor: Colors.bg, alignItems: "center", justifyContent: "center" }}>
      <ActivityIndicator color={Colors.accent} />
    </View>
  );
}
