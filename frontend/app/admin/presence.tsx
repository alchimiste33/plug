import React, { useState, useEffect, useCallback } from "react";
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter, useFocusEffect } from "expo-router";
import { api } from "../../lib/api";
import { Colors } from "../../lib/colors";

type Presence = {
  user_id: string;
  user_pseudo: string;
  last_seen_at: string;
  last_lat: number | null;
  last_lng: number | null;
  last_ip: string | null;
  is_admin: boolean;
};

export default function AdminPresence() {
  const router = useRouter();
  const [list, setList] = useState<Presence[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchPresence = useCallback(async () => {
    try {
      const { data } = await api.get<Presence[]>("/admin/presence");
      setList(data);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { fetchPresence(); }, [fetchPresence]));

  // auto-refresh every 15s
  useEffect(() => {
    const i = setInterval(fetchPresence, 15000);
    return () => clearInterval(i);
  }, [fetchPresence]);

  const ageSeconds = (iso: string) => {
    const diff = (Date.now() - new Date(iso).getTime()) / 1000;
    return Math.max(0, Math.floor(diff));
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="chevron-back" size={22} color={Colors.text} />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.title}>Présence en direct</Text>
          <Text style={styles.sub}>{list.length} utilisateur{list.length > 1 ? "s" : ""} actifs · maj 15s</Text>
        </View>
        <View style={[styles.pulse]} />
      </View>

      {loading ? (
        <ActivityIndicator color={Colors.accent} style={{ marginTop: 24 }} />
      ) : (
        <FlatList
          data={list}
          keyExtractor={(it) => it.user_id}
          contentContainerStyle={{ padding: 20, paddingBottom: 60 }}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          refreshControl={<RefreshControl tintColor={Colors.accent} refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchPresence(); }} />}
          renderItem={({ item }) => (
            <TouchableOpacity
              testID={`presence-${item.user_id}`}
              style={styles.card}
              onPress={() => router.push(`/admin/user/${item.user_id}` as any)}
            >
              <View style={styles.dot} />
              <View style={{ flex: 1 }}>
                <View style={styles.rowTop}>
                  <Text style={styles.pseudo}>{item.user_pseudo}</Text>
                  {item.is_admin && (
                    <View style={styles.adminPill}>
                      <Text style={styles.adminPillText}>ADMIN</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.meta}>il y a {ageSeconds(item.last_seen_at)}s</Text>
                <Text style={styles.metaLine}>IP: {item.last_ip || "—"}</Text>
                {item.last_lat !== null && item.last_lng !== null && (
                  <Text style={styles.metaLine}>📍 {item.last_lat?.toFixed(4)}, {item.last_lng?.toFixed(4)}</Text>
                )}
              </View>
              <Ionicons name="chevron-forward" size={18} color={Colors.textDim} />
            </TouchableOpacity>
          )}
          ListEmptyComponent={() => <Text style={styles.empty}>Aucun utilisateur en ligne actuellement</Text>}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 12 },
  title: { color: Colors.text, fontSize: 18, fontWeight: "800" },
  sub: { color: Colors.textMuted, fontSize: 11 },
  iconBtn: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border,
    alignItems: "center", justifyContent: "center",
  },
  pulse: { width: 10, height: 10, borderRadius: 5, backgroundColor: Colors.accent },
  card: {
    flexDirection: "row", alignItems: "center", gap: 12,
    backgroundColor: Colors.surface, borderRadius: 14, padding: 12,
    borderWidth: 1, borderColor: Colors.border,
  },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: Colors.accent },
  rowTop: { flexDirection: "row", alignItems: "center", gap: 6 },
  pseudo: { color: Colors.text, fontWeight: "700", fontSize: 14 },
  adminPill: { backgroundColor: Colors.accent, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  adminPillText: { color: Colors.bg, fontSize: 9, fontWeight: "800" },
  meta: { color: Colors.accent, fontSize: 11, marginTop: 2 },
  metaLine: { color: Colors.textMuted, fontSize: 11, marginTop: 1 },
  empty: { color: Colors.textDim, textAlign: "center", marginTop: 32 },
});
