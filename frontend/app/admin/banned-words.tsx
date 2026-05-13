import React, { useState, useCallback } from "react";
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, TextInput, Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter, useFocusEffect } from "expo-router";
import { api } from "../../lib/api";
import { Colors } from "../../lib/colors";

type Word = { id: string; word: string; added_by: string; date: string };

export default function AdminBannedWords() {
  const router = useRouter();
  const [words, setWords] = useState<Word[]>([]);
  const [newWord, setNewWord] = useState("");
  const [loading, setLoading] = useState(true);

  const fetchWords = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<Word[]>("/admin/banned-words");
      setWords(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { fetchWords(); }, [fetchWords]));

  const addWord = async () => {
    const w = newWord.trim();
    if (!w) return;
    try {
      await api.post("/admin/banned-words", { word: w });
      setNewWord("");
      await fetchWords();
    } catch (e: any) {
      Alert.alert("Erreur", e?.response?.data?.detail || "Échec");
    }
  };

  const delWord = (item: Word) => {
    Alert.alert("Supprimer ?", `Retirer "${item.word}" de la liste ?`, [
      { text: "Annuler", style: "cancel" },
      { text: "Supprimer", style: "destructive", onPress: async () => {
        try { await api.delete(`/admin/banned-words/${item.id}`); await fetchWords(); } catch {}
      }},
    ]);
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="chevron-back" size={22} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Mots interdits ({words.length})</Text>
        <View style={styles.iconBtn} />
      </View>

      <View style={styles.info}>
        <Ionicons name="information-circle" size={16} color={Colors.accent} />
        <Text style={styles.infoText}>Les avis et plugs contenant ces mots seront rejetés automatiquement.</Text>
      </View>

      <View style={styles.addRow}>
        <TextInput
          testID="banned-word-input"
          style={styles.input}
          placeholder="ajouter un mot..."
          placeholderTextColor={Colors.textDim}
          value={newWord}
          onChangeText={setNewWord}
          autoCapitalize="none"
          onSubmitEditing={addWord}
        />
        <TouchableOpacity testID="banned-word-add" style={styles.addBtn} onPress={addWord}>
          <Ionicons name="add" size={22} color={Colors.bg} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator color={Colors.accent} style={{ marginTop: 20 }} />
      ) : (
        <FlatList
          data={words}
          keyExtractor={(it) => it.id}
          contentContainerStyle={{ padding: 20, paddingBottom: 60 }}
          ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
          renderItem={({ item }) => (
            <View style={styles.row}>
              <Text style={styles.word}>{item.word}</Text>
              <Text style={styles.meta}>par {item.added_by}</Text>
              <TouchableOpacity testID={`del-word-${item.id}`} style={styles.delBtn} onPress={() => delWord(item)}>
                <Ionicons name="trash" size={16} color={Colors.error} />
              </TouchableOpacity>
            </View>
          )}
          ListEmptyComponent={() => <Text style={styles.empty}>Aucun mot interdit. Ajoute-en un ci-dessus.</Text>}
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
  info: { flexDirection: "row", alignItems: "center", gap: 8, marginHorizontal: 20, marginBottom: 10 },
  infoText: { color: Colors.textMuted, fontSize: 12, flex: 1 },
  addRow: { flexDirection: "row", gap: 8, paddingHorizontal: 20, marginBottom: 4 },
  input: {
    flex: 1, backgroundColor: Colors.surface, color: Colors.text,
    borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14,
    borderWidth: 1, borderColor: Colors.border,
  },
  addBtn: {
    width: 48, height: 48, borderRadius: 12,
    backgroundColor: Colors.accent, alignItems: "center", justifyContent: "center",
  },
  row: {
    flexDirection: "row", alignItems: "center", gap: 10,
    backgroundColor: Colors.surface, borderRadius: 12, padding: 12,
    borderWidth: 1, borderColor: Colors.border,
  },
  word: { color: Colors.text, fontWeight: "700", fontSize: 14, flex: 1 },
  meta: { color: Colors.textDim, fontSize: 11 },
  delBtn: { padding: 6 },
  empty: { color: Colors.textDim, textAlign: "center", marginTop: 24 },
});
