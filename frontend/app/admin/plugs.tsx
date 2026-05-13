import React, { useState, useCallback } from "react";
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, Alert,
  TextInput, Modal, ScrollView, KeyboardAvoidingView, Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter, useFocusEffect } from "expo-router";
import { api, Plug } from "../../lib/api";
import { Colors } from "../../lib/colors";
import { CATEGORY_NAMES } from "../../components/PlugCard";

const CATS = ["streetwear", "barber", "food", "tech", "auto", "beauty", "services", "other"];

export default function AdminPlugs() {
  const router = useRouter();
  const [plugs, setPlugs] = useState<Plug[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");

  const [editPlug, setEditPlug] = useState<Plug | null>(null);
  const [eNom, setENom] = useState("");
  const [eDesc, setEDesc] = useState("");
  const [eAdr, setEAdr] = useState("");
  const [eCat, setECat] = useState("");

  const fetchPlugs = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<Plug[]>("/admin/plugs", { params: q ? { q } : {} });
      setPlugs(data);
    } finally { setLoading(false); }
  }, [q]);

  useFocusEffect(useCallback(() => { fetchPlugs(); }, [fetchPlugs]));

  const openEdit = (p: Plug) => {
    setEditPlug(p); setENom(p.nom); setEDesc(p.description); setEAdr(p.adresse); setECat(p.categorie);
  };

  const saveEdit = async () => {
    if (!editPlug) return;
    try {
      await api.put(`/admin/plugs/${editPlug.id}`, {
        nom: eNom, description: eDesc, adresse: eAdr, categorie: eCat,
      });
      setEditPlug(null);
      await fetchPlugs();
    } catch (e: any) {
      Alert.alert("Erreur", e?.response?.data?.detail || "Échec");
    }
  };

  const onDelete = (id: string, nom: string) => {
    Alert.alert("Supprimer ce plug ?", `"${nom}" et tous ses avis seront supprimés.`, [
      { text: "Annuler", style: "cancel" },
      {
        text: "Supprimer", style: "destructive",
        onPress: async () => {
          try { await api.delete(`/admin/plugs/${id}`); await fetchPlugs(); } catch {}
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
        <Text style={styles.title}>Plugs ({plugs.length})</Text>
        <View style={styles.iconBtn} />
      </View>

      <View style={styles.searchBox}>
        <Ionicons name="search" size={16} color={Colors.textDim} />
        <TextInput
          testID="plugs-search"
          style={styles.searchInput}
          placeholder="Nom ou adresse..."
          placeholderTextColor={Colors.textDim}
          value={q}
          onChangeText={setQ}
        />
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
              <TouchableOpacity testID={`view-${item.id}`} style={styles.btn} onPress={() => router.push(`/plug/${item.id}` as any)}>
                <Ionicons name="eye" size={16} color={Colors.text} />
              </TouchableOpacity>
              <TouchableOpacity testID={`edit-plug-${item.id}`} style={styles.btn} onPress={() => openEdit(item)}>
                <Ionicons name="create" size={16} color={Colors.accent} />
              </TouchableOpacity>
              <TouchableOpacity testID={`del-plug-${item.id}`} style={[styles.btn, styles.btnDanger]} onPress={() => onDelete(item.id, item.nom)}>
                <Ionicons name="trash" size={16} color={Colors.error} />
              </TouchableOpacity>
            </View>
          )}
          ListEmptyComponent={() => <Text style={styles.empty}>Aucun plug</Text>}
        />
      )}

      <Modal visible={editPlug !== null} transparent animationType="slide" onRequestClose={() => setEditPlug(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.modalBg}>
          <ScrollView contentContainerStyle={styles.modalCard} keyboardShouldPersistTaps="handled">
            <Text style={styles.modalTitle}>Modifier le plug</Text>
            <Text style={styles.label}>NOM</Text>
            <TextInput style={styles.input} value={eNom} onChangeText={setENom} placeholderTextColor={Colors.textDim} />
            <Text style={styles.label}>ADRESSE</Text>
            <TextInput style={styles.input} value={eAdr} onChangeText={setEAdr} placeholderTextColor={Colors.textDim} />
            <Text style={styles.label}>DESCRIPTION</Text>
            <TextInput
              style={[styles.input, { minHeight: 80, textAlignVertical: "top" }]}
              value={eDesc}
              onChangeText={setEDesc}
              multiline
              placeholderTextColor={Colors.textDim}
            />
            <Text style={styles.label}>CATÉGORIE</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {CATS.map((c) => (
                <TouchableOpacity key={c} style={[styles.catChip, eCat === c && styles.catChipActive]} onPress={() => setECat(c)}>
                  <Text style={[styles.catChipText, eCat === c && { color: Colors.bg }]}>{CATEGORY_NAMES[c] || c}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <View style={{ flexDirection: "row", gap: 10, marginTop: 18 }}>
              <TouchableOpacity style={[styles.modalBtn, styles.modalCancel]} onPress={() => setEditPlug(null)}>
                <Text style={styles.modalCancelText}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity testID="save-plug-edit" style={[styles.modalBtn, styles.modalSave]} onPress={saveEdit}>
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
  card: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: Colors.surface, borderRadius: 14, padding: 12, borderWidth: 1, borderColor: Colors.border },
  name: { color: Colors.text, fontWeight: "700", fontSize: 14 },
  meta: { color: Colors.textMuted, fontSize: 11, marginTop: 4 },
  addr: { color: Colors.textDim, fontSize: 11, marginTop: 2 },
  btn: { width: 36, height: 36, borderRadius: 10, backgroundColor: Colors.surface2, alignItems: "center", justifyContent: "center" },
  btnDanger: { backgroundColor: `${Colors.error}22` },
  empty: { color: Colors.textDim, textAlign: "center", marginTop: 32 },
  modalBg: { flex: 1, backgroundColor: "rgba(0,0,0,0.7)", justifyContent: "flex-end" },
  modalCard: { backgroundColor: Colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 36 },
  modalTitle: { color: Colors.text, fontSize: 18, fontWeight: "800", marginBottom: 12 },
  label: { color: Colors.textDim, fontSize: 11, letterSpacing: 1.2, fontWeight: "600", marginBottom: 6, marginTop: 10 },
  input: { backgroundColor: Colors.surface2, color: Colors.text, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 12, fontSize: 14 },
  catChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 100, backgroundColor: Colors.surface2 },
  catChipActive: { backgroundColor: Colors.accent },
  catChipText: { color: Colors.text, fontSize: 12, fontWeight: "600" },
  modalBtn: { flex: 1, paddingVertical: 14, borderRadius: 12, alignItems: "center" },
  modalCancel: { backgroundColor: Colors.surface2 },
  modalCancelText: { color: Colors.text, fontWeight: "700" },
  modalSave: { backgroundColor: Colors.accent },
  modalSaveText: { color: Colors.bg, fontWeight: "800" },
});
