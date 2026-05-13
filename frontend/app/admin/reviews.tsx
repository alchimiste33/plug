import React, { useState, useCallback } from "react";
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter, useFocusEffect } from "expo-router";
import { api, Review } from "../../lib/api";
import { Colors } from "../../lib/colors";

export default function AdminReviews() {
  const router = useRouter();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "reported">("all");

  const fetchReviews = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<Review[]>("/admin/reviews", {
        params: { reported_only: filter === "reported" },
      });
      setReviews(data);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useFocusEffect(useCallback(() => { fetchReviews(); }, [fetchReviews]));

  const onDelete = (rid: string) => {
    Alert.alert("Supprimer l'avis ?", "Cette action est irréversible", [
      { text: "Annuler", style: "cancel" },
      {
        text: "Supprimer", style: "destructive",
        onPress: async () => {
          try {
            await api.delete(`/admin/reviews/${rid}`);
            await fetchReviews();
          } catch {}
        },
      },
    ]);
  };

  const onApprove = async (rid: string) => {
    try {
      await api.post(`/admin/reviews/${rid}/approve`);
      await fetchReviews();
    } catch {}
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="chevron-back" size={22} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Modération avis</Text>
        <View style={styles.iconBtn} />
      </View>

      <View style={styles.tabs}>
        <TouchableOpacity
          testID="filter-all"
          style={[styles.tab, filter === "all" && styles.tabActive]}
          onPress={() => setFilter("all")}
        >
          <Text style={[styles.tabText, filter === "all" && styles.tabTextActive]}>Tous</Text>
        </TouchableOpacity>
        <TouchableOpacity
          testID="filter-reported"
          style={[styles.tab, filter === "reported" && styles.tabActive]}
          onPress={() => setFilter("reported")}
        >
          <Ionicons name="flag" size={12} color={filter === "reported" ? Colors.bg : Colors.error} />
          <Text style={[styles.tabText, filter === "reported" && styles.tabTextActive]}>Signalés</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator color={Colors.accent} style={{ marginTop: 24 }} />
      ) : (
        <FlatList
          data={reviews}
          keyExtractor={(it) => it.id}
          contentContainerStyle={{ padding: 20, paddingBottom: 60 }}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          renderItem={({ item }) => (
            <View style={[styles.card, item.reported && styles.cardReported]}>
              <View style={styles.cardTop}>
                <Text style={styles.user}>{item.user_pseudo}</Text>
                <View style={styles.stars}>
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Ionicons
                      key={s}
                      name={s <= item.note ? "star" : "star-outline"}
                      size={11}
                      color={Colors.star}
                    />
                  ))}
                </View>
                {item.reported && (
                  <View style={styles.reportTag}>
                    <Ionicons name="flag" size={10} color={Colors.error} />
                    <Text style={styles.reportTagText}>Signalé</Text>
                  </View>
                )}
              </View>
              <Text style={styles.comment}>{item.commentaire}</Text>
              <Text style={styles.date}>{new Date(item.date).toLocaleString("fr-FR")}</Text>

              <View style={styles.actions}>
                <TouchableOpacity
                  testID={`view-plug-${item.id}`}
                  style={styles.btn}
                  onPress={() => router.push(`/plug/${item.plug_id}` as any)}
                >
                  <Ionicons name="eye" size={14} color={Colors.text} />
                  <Text style={styles.btnText}>Voir plug</Text>
                </TouchableOpacity>
                {item.reported && (
                  <TouchableOpacity
                    testID={`approve-${item.id}`}
                    style={[styles.btn, styles.btnApprove]}
                    onPress={() => onApprove(item.id)}
                  >
                    <Ionicons name="checkmark" size={14} color={Colors.bg} />
                    <Text style={[styles.btnText, { color: Colors.bg }]}>Valider</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  testID={`delete-${item.id}`}
                  style={[styles.btn, styles.btnDanger]}
                  onPress={() => onDelete(item.id)}
                >
                  <Ionicons name="trash" size={14} color={Colors.text} />
                  <Text style={styles.btnText}>Supprimer</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
          ListEmptyComponent={() => <Text style={styles.empty}>Aucun avis</Text>}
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
  tabs: { flexDirection: "row", paddingHorizontal: 20, gap: 8, marginBottom: 6 },
  tab: {
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 100,
    backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border,
  },
  tabActive: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  tabText: { color: Colors.textMuted, fontWeight: "600", fontSize: 12 },
  tabTextActive: { color: Colors.bg, fontWeight: "700" },
  card: { backgroundColor: Colors.surface, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: Colors.border },
  cardReported: { borderColor: Colors.error },
  cardTop: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 6 },
  user: { color: Colors.text, fontWeight: "700", fontSize: 13 },
  stars: { flexDirection: "row", gap: 1 },
  reportTag: {
    flexDirection: "row", alignItems: "center", gap: 3,
    backgroundColor: `${Colors.error}22`, paddingHorizontal: 6, paddingVertical: 3, borderRadius: 6,
    marginLeft: "auto",
  },
  reportTagText: { color: Colors.error, fontSize: 9, fontWeight: "700" },
  comment: { color: Colors.textMuted, fontSize: 13, lineHeight: 19, marginBottom: 6 },
  date: { color: Colors.textDim, fontSize: 10 },
  actions: { flexDirection: "row", gap: 8, marginTop: 10, flexWrap: "wrap" },
  btn: {
    flexDirection: "row", alignItems: "center", gap: 4,
    paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8,
    backgroundColor: Colors.surface2,
  },
  btnText: { color: Colors.text, fontSize: 11, fontWeight: "600" },
  btnApprove: { backgroundColor: Colors.accent },
  btnDanger: { backgroundColor: `${Colors.error}22` },
  empty: { color: Colors.textDim, textAlign: "center", marginTop: 32 },
});
