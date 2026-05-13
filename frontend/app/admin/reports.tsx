import React, { useState, useCallback } from "react";
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter, useFocusEffect } from "expo-router";
import { api } from "../../lib/api";
import { Colors } from "../../lib/colors";

type Report = {
  id: string;
  review_id: string | null;
  plug_id: string | null;
  raison: string;
  reporter_id: string;
  date: string;
};

export default function AdminReports() {
  const router = useRouter();
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchReports = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<Report[]>("/admin/reports");
      setReports(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { fetchReports(); }, [fetchReports]));

  const onDismiss = (rid: string) => {
    Alert.alert("Rejeter ce signalement ?", "", [
      { text: "Annuler", style: "cancel" },
      {
        text: "Rejeter",
        onPress: async () => {
          try {
            await api.delete(`/admin/reports/${rid}`);
            await fetchReports();
          } catch {}
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="chevron-back" size={22} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Signalements ({reports.length})</Text>
        <View style={styles.iconBtn} />
      </View>

      {loading ? (
        <ActivityIndicator color={Colors.accent} style={{ marginTop: 24 }} />
      ) : (
        <FlatList
          data={reports}
          keyExtractor={(it) => it.id}
          contentContainerStyle={{ padding: 20, paddingBottom: 60 }}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.cardTop}>
                <View style={styles.iconCircle}>
                  <Ionicons name="flag" size={16} color={Colors.error} />
                </View>
                <Text style={styles.reason}>{item.raison}</Text>
                <Text style={styles.date}>{new Date(item.date).toLocaleDateString("fr-FR")}</Text>
              </View>
              <Text style={styles.meta}>ID avis : {item.review_id?.slice(0, 8) || "-"}</Text>
              <View style={styles.actions}>
                <TouchableOpacity
                  testID={`view-review-${item.id}`}
                  style={styles.btn}
                  onPress={() => router.push("/admin/reviews" as any)}
                >
                  <Ionicons name="eye" size={14} color={Colors.text} />
                  <Text style={styles.btnText}>Voir l'avis</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  testID={`dismiss-${item.id}`}
                  style={[styles.btn, styles.btnDanger]}
                  onPress={() => onDismiss(item.id)}
                >
                  <Ionicons name="close-circle" size={14} color={Colors.text} />
                  <Text style={styles.btnText}>Rejeter</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
          ListEmptyComponent={() => (
            <View style={styles.emptyBox}>
              <Ionicons name="checkmark-circle" size={48} color={Colors.accent} />
              <Text style={styles.empty}>Aucun signalement en attente</Text>
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 16, paddingVertical: 12,
  },
  title: { color: Colors.text, fontSize: 18, fontWeight: "800" },
  iconBtn: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border,
    alignItems: "center", justifyContent: "center",
  },
  card: { backgroundColor: Colors.surface, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: Colors.border },
  cardTop: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 8 },
  iconCircle: {
    width: 32, height: 32, borderRadius: 8, backgroundColor: `${Colors.error}22`,
    alignItems: "center", justifyContent: "center",
  },
  reason: { color: Colors.text, fontWeight: "700", flex: 1 },
  date: { color: Colors.textDim, fontSize: 11 },
  meta: { color: Colors.textMuted, fontSize: 12 },
  actions: { flexDirection: "row", gap: 8, marginTop: 12 },
  btn: {
    flexDirection: "row", alignItems: "center", gap: 4,
    paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8,
    backgroundColor: Colors.surface2,
  },
  btnText: { color: Colors.text, fontSize: 11, fontWeight: "600" },
  btnDanger: { backgroundColor: `${Colors.error}22` },
  empty: { color: Colors.textDim, marginTop: 12 },
  emptyBox: { alignItems: "center", marginTop: 60 },
});
