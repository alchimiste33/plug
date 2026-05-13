import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  TouchableOpacity,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { api, Plug } from "../../lib/api";
import { Colors } from "../../lib/colors";
import PlugCard from "../../components/PlugCard";

const TABS = [
  { id: "top", label: "Mieux notés", icon: "star" },
  { id: "popular", label: "Populaires", icon: "flame" },
  { id: "recent", label: "Récents", icon: "time" },
];

export default function RankingsScreen() {
  const [tab, setTab] = useState("top");
  const [plugs, setPlugs] = useState<Plug[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchRanking = useCallback(async (sort: string) => {
    setLoading(true);
    try {
      const { data } = await api.get<Plug[]>("/plugs", { params: { sort, limit: 50 } });
      setPlugs(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRanking(tab);
  }, [tab]);

  useFocusEffect(
    useCallback(() => {
      fetchRanking(tab);
    }, [tab])
  );

  const renderTop3 = () => {
    const top = plugs.slice(0, 3);
    if (top.length < 3) return null;
    const order = [1, 0, 2]; // 2nd, 1st, 3rd
    const heights = [90, 110, 70];
    const colors = [Colors.surface2, Colors.accent, Colors.surface2];
    return (
      <View style={styles.podium}>
        {order.map((idx, i) => {
          const p = top[idx];
          return (
            <View key={p.id} style={styles.podiumItem}>
              <View style={styles.medalRow}>
                {idx === 0 && <Ionicons name="trophy" size={20} color={Colors.star} />}
                {idx === 1 && <Ionicons name="medal" size={18} color="#C0C0C0" />}
                {idx === 2 && <Ionicons name="medal" size={18} color="#CD7F32" />}
              </View>
              <Text style={styles.podiumName} numberOfLines={1}>
                {p.nom}
              </Text>
              <View style={styles.podiumRating}>
                <Ionicons name="star" size={11} color={Colors.star} />
                <Text style={styles.podiumRatingText}>{p.note_moyenne.toFixed(1)}</Text>
              </View>
              <View
                style={[
                  styles.podiumBar,
                  { height: heights[i], backgroundColor: colors[i] },
                ]}
              >
                <Text style={[styles.podiumPos, idx === 0 && { color: Colors.bg }]}>
                  #{idx + 1}
                </Text>
              </View>
            </View>
          );
        })}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.title}>Classement</Text>
        <Text style={styles.sub}>Le top des plugs locaux</Text>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabRow}>
        {TABS.map((t) => {
          const active = tab === t.id;
          return (
            <TouchableOpacity
              key={t.id}
              testID={`rank-tab-${t.id}`}
              style={[styles.chip, active && styles.chipActive]}
              onPress={() => setTab(t.id)}
            >
              <Ionicons name={t.icon as any} size={14} color={active ? Colors.bg : Colors.textMuted} />
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{t.label}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {loading ? (
        <ActivityIndicator color={Colors.accent} style={{ marginTop: 32 }} />
      ) : (
        <FlatList
          data={plugs.slice(3)}
          keyExtractor={(it) => it.id}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          ListHeaderComponent={renderTop3}
          renderItem={({ item, index }) => (
            <View style={styles.rankRow}>
              <Text style={styles.rankNum}>#{index + 4}</Text>
              <View style={{ flex: 1 }}>
                <PlugCard plug={item} />
              </View>
            </View>
          )}
          ListEmptyComponent={() => <Text style={styles.empty}>Pas encore de classement</Text>}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  header: { paddingHorizontal: 20, paddingBottom: 8 },
  title: { color: Colors.text, fontSize: 24, fontWeight: "800" },
  sub: { color: Colors.textMuted, fontSize: 13, marginTop: 2 },
  tabRow: { paddingHorizontal: 20, gap: 8, paddingVertical: 12 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 100,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  chipActive: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  chipText: { color: Colors.textMuted, fontWeight: "600", fontSize: 12 },
  chipTextActive: { color: Colors.bg, fontWeight: "700" },
  podium: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "center",
    gap: 8,
    marginVertical: 16,
    paddingHorizontal: 20,
  },
  podiumItem: { flex: 1, alignItems: "center", gap: 4 },
  medalRow: { height: 22, alignItems: "center", justifyContent: "center" },
  podiumName: { color: Colors.text, fontSize: 11, fontWeight: "700", maxWidth: 100, textAlign: "center" },
  podiumRating: { flexDirection: "row", alignItems: "center", gap: 2 },
  podiumRatingText: { color: Colors.textMuted, fontSize: 11, fontWeight: "600" },
  podiumBar: {
    width: "100%",
    borderTopLeftRadius: 10,
    borderTopRightRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  podiumPos: { color: Colors.text, fontWeight: "800", fontSize: 16 },
  listContent: { paddingHorizontal: 20, paddingBottom: 120 },
  rankRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  rankNum: { color: Colors.textDim, fontWeight: "700", width: 30, fontSize: 13 },
  empty: { color: Colors.textDim, textAlign: "center", marginTop: 32 },
});
