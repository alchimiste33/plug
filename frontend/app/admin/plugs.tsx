import React, { useState, useCallback } from "react";
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter, useFocusEffect } from "expo-router";
import { api, Plug } from "../../lib/api";
import { Colors } from "../../lib/colors";
import { CATEGORY_NAMES } from "../../components/PlugCard";

export default function AdminPlugs() {
  const router = useRouter();
  const [plugs, setPlugs] = useState<Plug[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchPlugs = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<Plug[]>("/admin/plugs");
      setPlugs(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { fetchPlugs(); }, [fetchPlugs]));

  const onDelete = (id: string, nom: string) => {
    Alert.alert(
      "Supprimer ce plug ?",
      `"${nom}" et tous ses avis seront supprimés définitivement.`,
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Supprimer", style: "destructive",
          onPress: async () => {
            try {
              await api.delete(`/admin/plugs/${id}`);
              await fetchPlugs();
            } catch {}
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="chevron-back" size={22} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Gestion plugs ({plugs.length})</Text>
        <View style={styles.iconBtn} />
      </View>

      {loading ? (
        <ActivityIndicator color={Colors.accent} style={{ marginTop: 24 }} />
      ) : (
        <FlatList
          data={plugs}
          keyExtractor={(it) => it.id}
          contentContainerStyle={{ padding: 20, paddingBottom: 60 }}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{item.nom}</Text>
                <Text style={styles.meta}>
                  {CATEGORY_NAMES[item.categorie] || item.categorie} · ⭐ {item.note_moyenne.toFixed(1)} · {item.nb_avis} avis
                </Text>
                <Text style={styles.addr} numberOfLines={1}>{item.adresse}</Text>
              </View>
              <TouchableOpacity
                testID={`view-${item.id}`}
                style={styles.btn}
                onPress={() => router.push(`/plug/${item.id}` as any)}
              >
                <Ionicons name="eye" size={16} color={Colors.text} />
              </TouchableOpacity>
              <TouchableOpacity
                testID={`del-plug-${item.id}`}
                style={[styles.btn, styles.btnDanger]}
                onPress={() => onDelete(item.id, item.nom)}
              >
                <Ionicons name="trash" size={16} color={Colors.error} />
              </TouchableOpacity>
            </View>
          )}
          ListEmptyComponent={() => <Text style={styles.empty}>Aucun plug</Text>}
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
  card: {
    flexDirection: "row", alignItems: "center", gap: 10,
    backgroundColor: Colors.surface, borderRadius: 14, padding: 14,
    borderWidth: 1, borderColor: Colors.border,
  },
  name: { color: Colors.text, fontWeight: "700", fontSize: 14 },
  meta: { color: Colors.textMuted, fontSize: 11, marginTop: 4 },
  addr: { color: Colors.textDim, fontSize: 11, marginTop: 2 },
  btn: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: Colors.surface2, alignItems: "center", justifyContent: "center",
  },
  btnDanger: { backgroundColor: `${Colors.error}22` },
  empty: { color: Colors.textDim, textAlign: "center", marginTop: 32 },
});
