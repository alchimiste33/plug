import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, Image } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Colors } from "../lib/colors";
import { Plug } from "../lib/api";
import { useCompare } from "../lib/CompareContext";

const CATEGORY_ICONS: Record<string, any> = {
  streetwear: "shirt",
  barber: "cut",
  food: "fast-food",
  tech: "phone-portrait",
  auto: "car",
  beauty: "sparkles",
  services: "construct",
  other: "ellipsis-horizontal",
};

const CATEGORY_NAMES: Record<string, string> = {
  streetwear: "Streetwear",
  barber: "Barbier",
  food: "Restauration",
  tech: "Tech",
  auto: "Auto",
  beauty: "Beauté",
  services: "Services",
  other: "Autre",
};

export default function PlugCard({ plug, testID }: { plug: Plug; testID?: string }) {
  const router = useRouter();
  const { ids, toggle } = useCompare();
  const isSelected = ids.includes(plug.id);

  return (
    <TouchableOpacity
      testID={testID || `plug-card-${plug.id}`}
      style={styles.card}
      onPress={() => router.push(`/plug/${plug.id}` as any)}
      activeOpacity={0.85}
    >
      <View style={styles.thumb}>
        {plug.photo ? (
          <Image source={{ uri: plug.photo }} style={styles.thumbImg} />
        ) : (
          <View style={styles.thumbFallback}>
            <Ionicons
              name={CATEGORY_ICONS[plug.categorie] || "storefront"}
              size={28}
              color={Colors.accent}
            />
          </View>
        )}
      </View>

      <View style={styles.body}>
        <View style={styles.row}>
          <Text style={styles.name} numberOfLines={1}>
            {plug.nom}
          </Text>
          {plug.distance_km != null && (
            <View style={styles.distancePill}>
              <Ionicons name="navigate" size={10} color={Colors.accent} />
              <Text style={styles.distanceText}>{plug.distance_km} km</Text>
            </View>
          )}
        </View>

        <View style={styles.metaRow}>
          <View style={styles.tag}>
            <Text style={styles.tagText}>{CATEGORY_NAMES[plug.categorie] || plug.categorie}</Text>
          </View>
          <View style={styles.ratingRow}>
            <Ionicons name="star" size={13} color={Colors.star} />
            <Text style={styles.rating}>{plug.note_moyenne.toFixed(1)}</Text>
            <Text style={styles.reviewsCount}>({plug.nb_avis})</Text>
          </View>
        </View>

        <Text style={styles.desc} numberOfLines={1}>
          {plug.adresse || plug.description}
        </Text>
      </View>

      <TouchableOpacity
        testID={`compare-toggle-${plug.id}`}
        style={[styles.compareBtn, isSelected && styles.compareBtnActive]}
        onPress={(e) => {
          e.stopPropagation();
          toggle(plug.id);
        }}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      >
        <Ionicons
          name={isSelected ? "checkmark" : "git-compare-outline"}
          size={16}
          color={isSelected ? Colors.bg : Colors.text}
        />
      </TouchableOpacity>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 16,
    padding: 12,
    gap: 12,
    alignItems: "center",
  },
  thumb: {
    width: 64,
    height: 64,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: Colors.surface2,
  },
  thumbImg: { width: "100%", height: "100%" },
  thumbFallback: { flex: 1, alignItems: "center", justifyContent: "center" },
  body: { flex: 1, gap: 6 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  name: { color: Colors.text, fontSize: 15, fontWeight: "700", flex: 1, marginRight: 8 },
  distancePill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.surface2,
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 3,
    gap: 3,
  },
  distanceText: { color: Colors.accent, fontSize: 10, fontWeight: "700" },
  metaRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  tag: { backgroundColor: Colors.surface2, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  tagText: { color: Colors.textMuted, fontSize: 10, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5 },
  ratingRow: { flexDirection: "row", alignItems: "center", gap: 3 },
  rating: { color: Colors.text, fontSize: 13, fontWeight: "700" },
  reviewsCount: { color: Colors.textDim, fontSize: 11 },
  desc: { color: Colors.textDim, fontSize: 12 },
  compareBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.surface2,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  compareBtnActive: { backgroundColor: Colors.accent, borderColor: Colors.accent },
});

export { CATEGORY_ICONS, CATEGORY_NAMES };
