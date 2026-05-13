import React, { useState } from "react";
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator, Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { api } from "../../lib/api";
import { Colors } from "../../lib/colors";

const KINDS = [
  { id: "users", name: "Utilisateurs", icon: "people", color: "#10B981" },
  { id: "plugs", name: "Plugs", icon: "storefront", color: "#F59E0B" },
  { id: "reviews", name: "Avis", icon: "chatbubbles", color: "#3B82F6" },
  { id: "reports", name: "Signalements", icon: "flag", color: "#EF4444" },
  { id: "audit", name: "Journal audit", icon: "document-text", color: "#A78BFA" },
];

export default function AdminExport() {
  const router = useRouter();
  const [loadingKind, setLoadingKind] = useState<string | null>(null);
  const [lastExport, setLastExport] = useState<{ kind: string; count: number; data: any[] } | null>(null);

  const doExport = async (kind: string) => {
    setLoadingKind(kind);
    try {
      const { data } = await api.get(`/admin/export/${kind}`);
      setLastExport(data);
      Alert.alert(
        "Export réussi",
        `${data.count} entrées exportées pour "${kind}". Aperçu visible ci-dessous.`
      );
    } catch (e: any) {
      Alert.alert("Erreur", e?.response?.data?.detail || "Échec export");
    } finally {
      setLoadingKind(null);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="chevron-back" size={22} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Exporter les données</Text>
        <View style={styles.iconBtn} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 60 }}>
        <View style={styles.info}>
          <Ionicons name="information-circle" size={18} color={Colors.accent} />
          <Text style={styles.infoText}>
            Génère un snapshot JSON pour archivage légal ou analyse externe. L'export est tracé dans le journal d'audit.
          </Text>
        </View>

        {KINDS.map((k) => (
          <TouchableOpacity
            key={k.id}
            testID={`export-${k.id}`}
            style={styles.row}
            onPress={() => doExport(k.id)}
            disabled={loadingKind !== null}
          >
            <View style={[styles.iconCircle, { backgroundColor: `${k.color}22` }]}>
              <Ionicons name={k.icon as any} size={20} color={k.color} />
            </View>
            <Text style={styles.rowName}>{k.name}</Text>
            {loadingKind === k.id ? (
              <ActivityIndicator color={Colors.accent} />
            ) : (
              <Ionicons name="download" size={18} color={Colors.textDim} />
            )}
          </TouchableOpacity>
        ))}

        {lastExport && (
          <View style={styles.preview}>
            <Text style={styles.previewTitle}>
              Aperçu : {lastExport.kind} ({lastExport.count} entrées)
            </Text>
            <ScrollView style={styles.previewScroll} horizontal>
              <Text style={styles.previewText} selectable>
                {JSON.stringify(lastExport.data.slice(0, 3), null, 2)}
              </Text>
            </ScrollView>
            <Text style={styles.previewHint}>Premières 3 entrées affichées. Total : {lastExport.count}</Text>
          </View>
        )}
      </ScrollView>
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
  info: {
    flexDirection: "row", alignItems: "center", gap: 10,
    backgroundColor: Colors.surface, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: Colors.border,
    marginBottom: 16,
  },
  infoText: { color: Colors.textMuted, fontSize: 12, flex: 1 },
  row: {
    flexDirection: "row", alignItems: "center", gap: 12,
    backgroundColor: Colors.surface, borderRadius: 14, padding: 14,
    borderWidth: 1, borderColor: Colors.border, marginBottom: 10,
  },
  iconCircle: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  rowName: { color: Colors.text, fontWeight: "700", flex: 1 },
  preview: {
    marginTop: 16, backgroundColor: Colors.surface, borderRadius: 14, padding: 14,
    borderWidth: 1, borderColor: Colors.accent,
  },
  previewTitle: { color: Colors.text, fontWeight: "700", marginBottom: 10 },
  previewScroll: { maxHeight: 300, backgroundColor: Colors.bg, borderRadius: 8, padding: 10 },
  previewText: { color: Colors.textMuted, fontSize: 10, fontFamily: "monospace" },
  previewHint: { color: Colors.textDim, fontSize: 11, marginTop: 8 },
});
