import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { api, Plug } from "../lib/api";
import { Colors } from "../lib/colors";
import { useCompare } from "../lib/CompareContext";
import { CATEGORY_NAMES } from "../components/PlugCard";

const CRITERIA = [
  { k: "note_moyenne", label: "Note globale", icon: "star" },
  { k: "nb_avis", label: "Nb d'avis", icon: "chatbubbles" },
  { k: "rapidite", label: "Rapidité", icon: "flash" },
  { k: "qualite", label: "Qualité", icon: "ribbon" },
  { k: "prix", label: "Prix", icon: "pricetag" },
  { k: "fiabilite", label: "Fiabilité", icon: "shield-checkmark" },
];

export default function CompareScreen() {
  const router = useRouter();
  const { ids, toggle, clear } = useCompare();
  const [plugs, setPlugs] = useState<Plug[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      if (ids.length < 2) {
        Alert.alert("Erreur", "Sélectionne au moins 2 plugs", [
          { text: "OK", onPress: () => router.back() },
        ]);
        return;
      }
      try {
        const { data } = await api.post<Plug[]>("/plugs/compare", ids);
        setPlugs(data);
      } catch (e: any) {
        Alert.alert("Erreur", e?.response?.data?.detail || "Impossible de charger");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const winnerIdx = (key: string) => {
    if (plugs.length === 0) return -1;
    let bestIdx = 0;
    let bestVal = (plugs[0] as any)[key];
    plugs.forEach((p, i) => {
      const v = (p as any)[key];
      if (v > bestVal) {
        bestVal = v;
        bestIdx = i;
      }
    });
    return bestIdx;
  };

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: Colors.bg, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={Colors.accent} size="large" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="close" size={22} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Comparaison</Text>
        <TouchableOpacity onPress={() => { clear(); router.back(); }} style={styles.iconBtn}>
          <Ionicons name="trash" size={18} color={Colors.text} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 60 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={{ flexDirection: "row", gap: 12 }}>
            {plugs.map((p) => (
              <View key={p.id} style={styles.plugCol}>
                <View style={styles.thumb}>
                  <Ionicons name="storefront" size={28} color={Colors.accent} />
                </View>
                <Text style={styles.plugName} numberOfLines={2}>{p.nom}</Text>
                <Text style={styles.plugCat}>{CATEGORY_NAMES[p.categorie] || p.categorie}</Text>
                <TouchableOpacity onPress={() => toggle(p.id)} style={styles.removeBtn}>
                  <Ionicons name="remove" size={14} color={Colors.text} />
                  <Text style={styles.removeBtnText}>Retirer</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        </ScrollView>

        <Text style={styles.sectionTitle}>Critères</Text>

        {CRITERIA.map((c) => {
          const winner = winnerIdx(c.k);
          return (
            <View key={c.k} style={styles.criteriaBlock}>
              <View style={styles.critHeader}>
                <Ionicons name={c.icon as any} size={14} color={Colors.accent} />
                <Text style={styles.critLabel}>{c.label}</Text>
              </View>
              <View style={styles.critRow}>
                {plugs.map((p, i) => {
                  const val = (p as any)[c.k];
                  const isWinner = i === winner && val > 0;
                  return (
                    <View key={p.id} style={[styles.critCell, isWinner && styles.critCellWinner]}>
                      <Text style={[styles.critVal, isWinner && { color: Colors.bg }]}>
                        {c.k === "nb_avis" ? val : Number(val).toFixed(1)}
                      </Text>
                      {isWinner && <Ionicons name="trophy" size={11} color={Colors.bg} />}
                    </View>
                  );
                })}
              </View>
            </View>
          );
        })}

        <View style={styles.summary}>
          <Ionicons name="bulb" size={20} color={Colors.accent} />
          <Text style={styles.summaryText}>
            Le trophée 🏆 indique le meilleur sur chaque critère
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
  },
  title: { color: Colors.text, fontSize: 18, fontWeight: "800" },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  plugCol: {
    width: 160,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 16,
    padding: 14,
    alignItems: "center",
    gap: 8,
  },
  thumb: {
    width: 56,
    height: 56,
    borderRadius: 12,
    backgroundColor: Colors.surface2,
    alignItems: "center",
    justifyContent: "center",
  },
  plugName: { color: Colors.text, fontWeight: "700", fontSize: 13, textAlign: "center" },
  plugCat: { color: Colors.textDim, fontSize: 10, textTransform: "uppercase" },
  removeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: Colors.surface2,
    borderRadius: 8,
  },
  removeBtnText: { color: Colors.text, fontSize: 11, fontWeight: "600" },
  sectionTitle: { color: Colors.text, fontWeight: "800", fontSize: 18, marginTop: 24, marginBottom: 12 },
  criteriaBlock: { marginBottom: 14 },
  critHeader: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 8 },
  critLabel: { color: Colors.textMuted, fontSize: 12, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5 },
  critRow: { flexDirection: "row", gap: 10 },
  critCell: {
    flex: 1,
    minWidth: 80,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
    gap: 6,
  },
  critCellWinner: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  critVal: { color: Colors.text, fontWeight: "800", fontSize: 16 },
  summary: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 16,
    backgroundColor: Colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    marginTop: 16,
  },
  summaryText: { color: Colors.textMuted, fontSize: 12, flex: 1 },
});
