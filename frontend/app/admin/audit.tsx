import React, { useState, useCallback } from "react";
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter, useFocusEffect } from "expo-router";
import { api } from "../../lib/api";
import { Colors } from "../../lib/colors";

type AuditLog = {
  id: string;
  admin_id: string;
  admin_pseudo: string;
  action: string;
  target_type: string;
  target_id: string;
  details: string;
  date: string;
};

const ACTION_COLORS: Record<string, string> = {
  delete: Colors.error,
  ban: Colors.error,
  unban: Colors.accent,
  promote: Colors.accent,
  demote: "#F59E0B",
  update: "#3B82F6",
  approve: Colors.accent,
  reset_password: "#A78BFA",
  bulk_delete: Colors.error,
  export: "#06B6D4",
};

const ACTION_ICONS: Record<string, string> = {
  delete: "trash",
  ban: "ban",
  unban: "checkmark-circle",
  promote: "shield-checkmark",
  demote: "shield-outline",
  update: "create",
  approve: "checkmark",
  reset_password: "key",
  bulk_delete: "trash-bin",
  export: "download",
};

export default function AdminAudit() {
  const router = useRouter();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<AuditLog[]>("/admin/audit");
      setLogs(data);
    } finally { setLoading(false); }
  }, []);

  useFocusEffect(useCallback(() => { fetchLogs(); }, [fetchLogs]));

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="chevron-back" size={22} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Journal d'audit ({logs.length})</Text>
        <TouchableOpacity onPress={fetchLogs} style={styles.iconBtn}>
          <Ionicons name="refresh" size={18} color={Colors.text} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator color={Colors.accent} style={{ marginTop: 24 }} />
      ) : (
        <FlatList
          data={logs}
          keyExtractor={(it) => it.id}
          contentContainerStyle={{ padding: 20, paddingBottom: 60 }}
          ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
          renderItem={({ item }) => {
            const color = ACTION_COLORS[item.action] || Colors.textMuted;
            const icon = ACTION_ICONS[item.action] || "ellipse";
            return (
              <View style={styles.logItem}>
                <View style={[styles.iconCircle, { backgroundColor: `${color}22` }]}>
                  <Ionicons name={icon as any} size={16} color={color} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.row}>
                    <Text style={styles.actionText}>{item.action}</Text>
                    <Text style={styles.targetType}>{item.target_type}</Text>
                  </View>
                  <Text style={styles.adminText}>par {item.admin_pseudo}</Text>
                  {!!item.details && <Text style={styles.details} numberOfLines={2}>{item.details}</Text>}
                  <Text style={styles.date}>{new Date(item.date).toLocaleString("fr-FR")}</Text>
                </View>
              </View>
            );
          }}
          ListEmptyComponent={() => (
            <View style={styles.emptyBox}>
              <Ionicons name="document-text" size={48} color={Colors.textDim} />
              <Text style={styles.empty}>Aucune action admin enregistrée</Text>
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
  logItem: {
    flexDirection: "row", alignItems: "flex-start", gap: 10,
    backgroundColor: Colors.surface, borderRadius: 12, padding: 12,
    borderWidth: 1, borderColor: Colors.border,
  },
  iconCircle: { width: 32, height: 32, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  actionText: { color: Colors.text, fontWeight: "700", fontSize: 13, textTransform: "uppercase" },
  targetType: { color: Colors.textMuted, fontSize: 11, backgroundColor: Colors.surface2, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  adminText: { color: Colors.textMuted, fontSize: 11, marginTop: 2 },
  details: { color: Colors.textDim, fontSize: 11, marginTop: 4 },
  date: { color: Colors.textDim, fontSize: 10, marginTop: 4 },
  emptyBox: { alignItems: "center", marginTop: 60, gap: 8 },
  empty: { color: Colors.textDim },
});
