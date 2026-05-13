import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  TouchableOpacity,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api, Plug, logAction } from "../../lib/api";
import { Colors } from "../../lib/colors";
import PlugCard from "../../components/PlugCard";

const SORTS = [
  { id: "recent", label: "Récent", icon: "time" },
  { id: "top", label: "Mieux notés", icon: "star" },
  { id: "popular", label: "Populaires", icon: "flame" },
];

const CATS = [
  { id: "Tous", label: "Toutes" },
  { id: "streetwear", label: "Streetwear" },
  { id: "barber", label: "Barbier" },
  { id: "food", label: "Resto" },
  { id: "tech", label: "Tech" },
  { id: "auto", label: "Auto" },
  { id: "beauty", label: "Beauté" },
];

export default function SearchScreen() {
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("recent");
  const [cat, setCat] = useState("Tous");
  const [plugs, setPlugs] = useState<Plug[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => fetch(), 300);
    return () => clearTimeout(t);
  }, [q, sort, cat]);

  const fetch = async () => {
    setLoading(true);
    try {
      const params: any = { sort };
      if (q) params.q = q;
      if (cat !== "Tous") params.categorie = cat;
      const { data } = await api.get<Plug[]>("/plugs", { params });
      setPlugs(data);
      if (q || cat !== "Tous") {
        logAction("search", undefined, `q=${q || ""} cat=${cat} sort=${sort}`);
      }
    } catch (e) {
      console.log(e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.title}>Recherche</Text>
        <Text style={styles.sub}>Trouve le plug parfait</Text>
      </View>

      <View style={styles.searchBox}>
        <Ionicons name="search" size={18} color={Colors.textDim} />
        <TextInput
          testID="search-input"
          style={styles.searchInput}
          placeholder="Nom du plug..."
          placeholderTextColor={Colors.textDim}
          value={q}
          onChangeText={setQ}
        />
        {q.length > 0 && (
          <TouchableOpacity onPress={() => setQ("")}>
            <Ionicons name="close-circle" size={18} color={Colors.textDim} />
          </TouchableOpacity>
        )}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {SORTS.map((s) => {
          const active = sort === s.id;
          return (
            <TouchableOpacity
              key={s.id}
              testID={`sort-${s.id}`}
              style={[styles.chip, active && styles.chipActive]}
              onPress={() => setSort(s.id)}
            >
              <Ionicons name={s.icon as any} size={13} color={active ? Colors.bg : Colors.textMuted} />
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{s.label}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {CATS.map((c) => {
          const active = cat === c.id;
          return (
            <TouchableOpacity
              key={c.id}
              testID={`filter-cat-${c.id}`}
              style={[styles.chip, active && styles.chipActive]}
              onPress={() => setCat(c.id)}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{c.label}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {loading ? (
        <ActivityIndicator color={Colors.accent} style={{ marginTop: 24 }} />
      ) : (
        <FlatList
          data={plugs}
          keyExtractor={(it) => it.id}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          renderItem={({ item }) => <PlugCard plug={item} />}
          ListEmptyComponent={() => (
            <Text style={styles.empty}>Aucun résultat</Text>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  header: { paddingHorizontal: 20, paddingBottom: 12 },
  title: { color: Colors.text, fontSize: 24, fontWeight: "800" },
  sub: { color: Colors.textMuted, fontSize: 13, marginTop: 2 },
  searchBox: {
    marginHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.surface,
    borderRadius: 14,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 10,
    marginBottom: 12,
  },
  searchInput: { flex: 1, color: Colors.text, fontSize: 15, paddingVertical: 12 },
  row: { paddingHorizontal: 20, gap: 8, paddingVertical: 6 },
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
  listContent: { paddingHorizontal: 20, paddingBottom: 120, paddingTop: 12 },
  empty: { color: Colors.textDim, textAlign: "center", marginTop: 32 },
});
