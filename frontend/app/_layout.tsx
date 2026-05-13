import React from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider, useAuth } from "../lib/auth";
import { CompareProvider } from "../lib/CompareContext";
import { View, ActivityIndicator } from "react-native";
import { Colors } from "../lib/colors";

function RootNav() {
  const { loading } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: Colors.bg, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={Colors.accent} size="large" />
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: Colors.bg } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="consent" options={{ presentation: "modal", gestureEnabled: false }} />
      <Stack.Screen name="messages" options={{ presentation: "card" }} />
      <Stack.Screen name="plug/[id]" options={{ presentation: "card" }} />
      <Stack.Screen name="compare" options={{ presentation: "modal" }} />
      <Stack.Screen name="add-plug" options={{ presentation: "modal" }} />
      <Stack.Screen name="admin" />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: Colors.bg }}>
      <SafeAreaProvider>
        <AuthProvider>
          <CompareProvider>
            <StatusBar style="light" />
            <RootNav />
          </CompareProvider>
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
