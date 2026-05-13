import React, { useState, useCallback } from "react";
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, Alert,
  TextInput, Modal, ScrollView, KeyboardAvoidingView, Platform,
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
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const [editReview, setEditReview] = useState<Review | null>(null);
  const [eNote, setENote] = useState(5);
  const [eComment, setEComment] = useState("");

  const fetchReviews = useCallback(async () => {
    setLoading(true);
    try {
      const params: any = { reported_only: filter === "reported" };
      if (q) params.q = q;
      const { data } = await api.get<Review[]>("/admin/reviews", { params });
      setReviews(data);
    } finally {
      setLoading(false);
    }
  }, [filter, q]);

  useFocusEffect(useCallback(() => { fetchReviews(); }, [fetchReviews]));

  const toggleSelect = (id: string) => {
    const ns = new Set(selected);
    if (ns.has(id)) ns.delete(id); else ns.add(id);
    setSelected(ns);
  };

  const bulkDelete = () => {
    if (selected.size === 0) return;
    Alert.alert("Supprimer", `${selected.size} avis seront supprimés.`, [
      { text: "Annuler", style: "cancel" },
      {
        text: "Supprimer", style: "destructive",
        onPress: async () => {
          try {
            await api.post("/admin/reviews/bulk-delete", Array.from(selected));
            setSelected(new Set());
            await fetchReviews();
          } catch {}
        },
      },
    ]);
  };

  const openEdit = (r: Review) => {
    setEditReview(r); setENote(r.note); setEComment(r.commentaire);
  };

  const saveEdit = async () => {
    if (!editReview) return;
    try {
      await api.put(`/admin/reviews/${editReview.id}`, { note: eNote, commentaire: eComment });
      setEditReview(null);
      await fetchReviews();
    } catch (e: any) {
      Alert.alert("Erreur", e?.response?.data?.detail || "Échec");
    }
  };

  const onDelete = (rid: string) => {
    Alert.alert("Supprimer l'avis ?", "Action irréversible", [
      { text: "Annuler", style: "cancel" },
      {
        text: "Supprimer", style: "destructive",
        onPress: async () => {
          try { await api.delete(`/admin/reviews/${rid}`); await fetchReviews(); } catch {}
        },
      },
    ]);
  };

  const onApprove = async (rid: string) => {
    try { await api.post(`/admin/reviews/${rid}/approve`); await fetchReviews(); } catch {}
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="chevron-back" size={22} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Modération avis</Text>
        {selected.size > 0 ? (
          <TouchableOpacity testID="bulk-delete-btn" onPress={bulkDelete} style={[styles.iconBtn, { backgroundColor: Colors.error, borderColor: Colors.error }]}>
            <Ionicons name="trash" size={16} color={Colors.text} />
          </TouchableOpacity>
        ) : <View style={styles.iconBtn} />}
      </View>

      <View style={styles.searchBox}>
        <Ionicons name="search" size={16} color={Colors.textDim} />
        <TextInput
          testID="reviews-search"
          style={styles.searchInput}
          placeholder="Commentaire ou pseudo..."
          placeholderTextColor={Colors.textDim}
          value={q}
          onChangeText={setQ}
        />
      </View>

      <View style={styles.tabs}>
        <TouchableOpacity testID="filter-all" style={[styles.tab, filter === "all" && styles.tabActive]} onPress={() => setFilter("all")}>
          <Text style={[styles.tabText, filter === "all" && styles.tabTextActive]}>Tous</Text>
        </TouchableOpacity>
        <TouchableOpacity testID="filter-reported" style={[styles.tab, filter === "reported" && styles.tabActive]} onPress={() => setFilter("reported")}>
          <Ionicons name="flag" size={12} color={filter === "reported" ? Colors.bg : Colors.error} />
          <Text style={[styles.tabText, filter === "reported" && styles.tabTextActive]}>Signalés</Text>
        </TouchableOpacity>
        {selected.size > 0 && (
          <View style={styles.selectedBadge}>
            <Text style={styles.selectedText}>{selected.size} sélectionné{selected.size > 1 ? "s" : ""}</Text>
          </View>
        )}
      </View>

      {loading ? (
        <ActivityIndicator color={Colors.accent} style={{ marginTop: 24 }} />
      ) : (
        <FlatList
          data={reviews}
          keyExtractor={(it) => it.id}
          contentContainerStyle={{ padding: 20, paddingBottom: 60 }}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          renderItem={({ item }) => {
            const isSelected = selected.has(item.id);
            return (
              <View style={[styles.card, item.reported && styles.cardReported, isSelected && styles.cardSelected]}>
                <TouchableOpacity
                  testID={`select-${item.id}`}
                  style={[styles.checkbox, isSelected && styles.checkboxActive]}
                  onPress={() => toggleSelect(item.id)}
                >
                  {isSelected && <Ionicons name="checkmark" size={14} color={Colors.bg} />}
                </TouchableOpacity>
                <View style={{ flex: 1 }}>
                  <View style={styles.cardTop}>
                    <Text style={styles.user}>{item.user_pseudo}</Text>
                    <View style={styles.stars}>
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Ionicons key={s} name={s <= item.note ? "star" : "star-outline"} size={11} color={Colors.star} />
                      ))}
                    </View>
                    {item.reported && (
                      <View style={styles.reportTag}>
                        <Ionicons name="flag" size={10} color={Colors.error} />
                      </View>
                    )}
                  </View>
                  <Text style={styles.comment}>{item.commentaire}</Text>
                  <Text style={styles.date}>{new Date(item.date).toLocaleString("fr-FR")}</Text>

                  <View style={styles.actions}>
                    <TouchableOpacity testID={`view-plug-${item.id}`} style={styles.btn} onPress={() => router.push(`/plug/${item.plug_id}` as any)}>
                      <Ionicons name="eye" size={14} color={Colors.text} />
                    </TouchableOpacity>
                    <TouchableOpacity testID={`edit-${item.id}`} style={styles.btn} onPress={() => openEdit(item)}>
                      <Ionicons name="create" size={14} color={Colors.accent} />
                    </TouchableOpacity>
                    {item.reported && (
                      <TouchableOpacity testID={`approve-${item.id}`} style={[styles.btn, styles.btnApprove]} onPress={() => onApprove(item.id)}>
                        <Ionicons name="checkmark" size={14} color={Colors.bg} />
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity testID={`delete-${item.id}`} style={[styles.btn, styles.btnDanger]} onPress={() => onDelete(item.id)}>
                      <Ionicons name="trash" size={14} color={Colors.error} />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            );
          }}
          ListEmptyComponent={() => <Text style={styles.empty}>Aucun avis</Text>}
        />
      )}

      <Modal visible={editReview !== null} transparent animationType="slide" onRequestClose={() => setEditReview(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.modalBg}>
          <ScrollView contentContainerStyle={styles.modalCard} keyboardShouldPersistTaps="handled">
            <Text style={styles.modalTitle}>Modifier l'avis</Text>
            <Text style={styles.label}>NOTE</Text>
            <View style={{ flexDirection: "row", gap: 6 }}>
              {[1, 2, 3, 4, 5].map((s) => (
                <TouchableOpacity key={s} onPress={() => setENote(s)}>
                  <Ionicons name={s <= eNote ? "star" : "star-outline"} size={28} color={Colors.star} />
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.label}>COMMENTAIRE</Text>
            <TextInput
              style={[styles.input, { minHeight: 100, textAlignVertical: "top" }]}
              value={eComment}
              onChangeText={setEComment}
              multiline
              placeholderTextColor={Colors.textDim}
            />
            <View style={{ flexDirection: "row", gap: 10, marginTop: 18 }}>
              <TouchableOpacity style={[styles.modalBtn, styles.modalCancel]} onPress={() => setEditReview(null)}>
                <Text style={styles.modalCancelText}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity testID="save-review-edit" style={[styles.modalBtn, styles.modalSave]} onPress={saveEdit}>
                <Text style={styles.modalSaveText}>Enregistrer</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 12 },
  title: { color: Colors.text, fontSize: 18, fontWeight: "800" },
  iconBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border, alignItems: "center", justifyContent: "center" },
  searchBox: {
    marginHorizontal: 20, marginBottom: 6,
    flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: Colors.surface, borderRadius: 12, paddingHorizontal: 12,
    borderWidth: 1, borderColor: Colors.border,
  },
  searchInput: { flex: 1, color: Colors.text, paddingVertical: 10, fontSize: 14 },
  tabs: { flexDirection: "row", paddingHorizontal: 20, gap: 8, marginBottom: 6, alignItems: "center" },
  tab: {
    flexDirection: "row", alignItems: "center", gap: 6,
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 100,
    backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border,
  },
  tabActive: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  tabText: { color: Colors.textMuted, fontWeight: "600", fontSize: 12 },
  tabTextActive: { color: Colors.bg, fontWeight: "700" },
  selectedBadge: { backgroundColor: Colors.error, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 100 },
  selectedText: { color: Colors.text, fontSize: 11, fontWeight: "700" },
  card: { flexDirection: "row", gap: 10, backgroundColor: Colors.surface, borderRadius: 14, padding: 12, borderWidth: 1, borderColor: Colors.border },
  cardReported: { borderColor: Colors.error },
  cardSelected: { borderColor: Colors.accent },
  checkbox: { width: 24, height: 24, borderRadius: 6, borderWidth: 1.5, borderColor: Colors.border, alignItems: "center", justifyContent: "center", marginTop: 4 },
  checkboxActive: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  cardTop: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 },
  user: { color: Colors.text, fontWeight: "700", fontSize: 13 },
  stars: { flexDirection: "row", gap: 1 },
  reportTag: { backgroundColor: `${Colors.error}22`, paddingHorizontal: 4, paddingVertical: 2, borderRadius: 4, marginLeft: "auto" },
  comment: { color: Colors.textMuted, fontSize: 13, lineHeight: 18, marginBottom: 4 },
  date: { color: Colors.textDim, fontSize: 10 },
  actions: { flexDirection: "row", gap: 6, marginTop: 8 },
  btn: { width: 32, height: 32, borderRadius: 8, backgroundColor: Colors.surface2, alignItems: "center", justifyContent: "center" },
  btnApprove: { backgroundColor: Colors.accent },
  btnDanger: { backgroundColor: `${Colors.error}22` },
  empty: { color: Colors.textDim, textAlign: "center", marginTop: 32 },
  modalBg: { flex: 1, backgroundColor: "rgba(0,0,0,0.7)", justifyContent: "flex-end" },
  modalCard: { backgroundColor: Colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 36 },
  modalTitle: { color: Colors.text, fontSize: 18, fontWeight: "800", marginBottom: 12 },
  label: { color: Colors.textDim, fontSize: 11, letterSpacing: 1.2, fontWeight: "600", marginBottom: 6, marginTop: 12 },
  input: { backgroundColor: Colors.surface2, color: Colors.text, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 12, fontSize: 14 },
  modalBtn: { flex: 1, paddingVertical: 14, borderRadius: 12, alignItems: "center" },
  modalCancel: { backgroundColor: Colors.surface2 },
  modalCancelText: { color: Colors.text, fontWeight: "700" },
  modalSave: { backgroundColor: Colors.accent },
  modalSaveText: { color: Colors.bg, fontWeight: "800" },
});
