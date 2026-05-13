import React, { useState, useCallback } from "react";
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter, useFocusEffect } from "expo-router";
import { api, UserMessage } from "../lib/api";
import { Colors } from "../lib/colors";

const SEV_COLORS: Record<string, string> = {
  info: Colors.accent,
  warning: "#F59E0B",
  critical: "#EF4444",
};

const SEV_ICONS: Record<string, string> = {
  info: "information-circle",
  warning: "warning",
  critical: "alert-circle",
};

export default function MessagesScreen() {
  const router = useRouter();
  const [messages, setMessages] = useState<UserMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchMessages = useCallback(async () => {
    try {
      const { data } = await api.get<UserMessage[]>("/messages");
      setMessages(data);
      // mark unread as read
      const unread = data.filter((m) => !m.read);
      await Promise.all(unread.map((m) => api.post(`/messages/${m.id}/read`).catch(() => null)));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { fetchMessages(); }, [fetchMessages]));

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="chevron-back" size={22} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Messages admin</Text>
        <View style={styles.iconBtn} />
      </View>

      {loading ? (
        <ActivityIndicator color={Colors.accent} style={{ marginTop: 24 }} />
      ) : (
        <FlatList
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: 20, paddingBottom: 60 }}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          refreshControl={<RefreshControl tintColor={Colors.accent} refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchMessages(); }} />}
          renderItem={({ item }) => {
            const color = SEV_COLORS[item.severity] || Colors.accent;
            return (
              <View testID={`message-${item.id}`} style={[styles.card, { borderColor: color }]}>
                <View style={styles.cardHead}>
                  <View style={[styles.sevIcon, { backgroundColor: `${color}22` }]}>
                    <Ionicons name={(SEV_ICONS[item.severity] || "mail") as any} size={16} color={color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>{item.title}</Text>
                    <Text style={styles.cardMeta}>De {item.from_admin_pseudo} · {new Date(item.date).toLocaleString("fr-FR")}</Text>
                  </View>
                </View>
                <Text style={styles.cardBody}>{item.body}</Text>
              </View>
            );
          }}
          ListEmptyComponent={() => (
            <View style={styles.empty}>
              <Ionicons name="mail-open-outline" size={42} color={Colors.textDim} />
              <Text style={styles.emptyText}>Aucun message</Text>
              <Text style={styles.emptySub}>Tu seras notifié ici en cas d'avertissement de la modération.</Text>
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 12 },
  title: { color: Colors.text, fontSize: 18, fontWeight: "800" },
  iconBtn: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border,
    alignItems: "center", justifyContent: "center",
  },
  card: {
    backgroundColor: Colors.surface, borderRadius: 14, padding: 14,
    borderWidth: 1,
  },
  cardHead: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 10 },
  sevIcon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  cardTitle: { color: Colors.text, fontWeight: "800", fontSize: 14 },
  cardMeta: { color: Colors.textDim, fontSize: 11, marginTop: 2 },
  cardBody: { color: Colors.textMuted, fontSize: 13, lineHeight: 19 },
  empty: { alignItems: "center", paddingTop: 60, gap: 8 },
  emptyText: { color: Colors.text, fontWeight: "700", fontSize: 15 },
  emptySub: { color: Colors.textDim, fontSize: 12, textAlign: "center", paddingHorizontal: 30 },
});
