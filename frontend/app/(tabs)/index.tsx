import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  FlatList,
  TouchableOpacity,
  ScrollView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { useRouter, useFocusEffect } from "expo-router";
import { api, Plug, pingPresence, logAction } from "../../lib/api";
import { Colors, darkMapStyle } from "../../lib/colors";
import PlugCard, { CATEGORY_ICONS, CATEGORY_NAMES } from "../../components/PlugCard";
import { useCompare } from "../../lib/CompareContext";
import { MapView, Marker, PROVIDER_DEFAULT } from "../../components/MapViewWrapper";

const DEFAULT_REGION = {
  latitude: 48.8566,
  longitude: 2.3522,
  latitudeDelta: 0.08,
  longitudeDelta: 0.08,
};

const CATEGORIES = [
  { id: "Tous", name: "Tous", icon: "apps" },
  { id: "streetwear", name: "Streetwear", icon: "shirt" },
  { id: "barber", name: "Barbier", icon: "cut" },
  { id: "food", name: "Resto", icon: "fast-food" },
  { id: "tech", name: "Tech", icon: "phone-portrait" },
  { id: "auto", name: "Auto", icon: "car" },
  { id: "beauty", name: "Beauté", icon: "sparkles" },
];

export default function HomeScreen() {
  const router = useRouter();
  const { ids: compareIds, clear } = useCompare();
  const [plugs, setPlugs] = useState<Plug[]>([]);
  const [loading, setLoading] = useState(true);
  const [region, setRegion] = useState(DEFAULT_REGION);
  const [userCoords, setUserCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [category, setCategory] = useState("Tous");

  const fetchPlugs = useCallback(
    async (lat?: number, lng?: number, cat?: string) => {
      setLoading(true);
      try {
        const params: any = { sort: "nearby" };
        if (lat != null) params.lat = lat;
        if (lng != null) params.lng = lng;
        if (cat && cat !== "Tous") params.categorie = cat;
        const { data } = await api.get<Plug[]>("/plugs", { params });
        setPlugs(data);
      } catch (e) {
        console.log("Error fetching plugs", e);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    (async () => {
      try {
        if (Platform.OS !== "web") {
          const { status } = await Location.requestForegroundPermissionsAsync();
          if (status === "granted") {
            const loc = await Location.getCurrentPositionAsync({});
            const coords = { latitude: loc.coords.latitude, longitude: loc.coords.longitude };
            setUserCoords(coords);
            setRegion({ ...coords, latitudeDelta: 0.05, longitudeDelta: 0.05 });
            await fetchPlugs(coords.latitude, coords.longitude, category);
            return;
          }
        }
        await fetchPlugs(DEFAULT_REGION.latitude, DEFAULT_REGION.longitude, category);
      } catch {
        await fetchPlugs(DEFAULT_REGION.latitude, DEFAULT_REGION.longitude, category);
      }
    })();
  }, []);

  useFocusEffect(
    useCallback(() => {
      const lat = userCoords?.latitude ?? DEFAULT_REGION.latitude;
      const lng = userCoords?.longitude ?? DEFAULT_REGION.longitude;
      fetchPlugs(lat, lng, category);
      pingPresence(lat, lng);
    }, [category, userCoords])
  );

  // Auto-ping presence every 60s while screen mounted
  useEffect(() => {
    const i = setInterval(() => {
      const lat = userCoords?.latitude ?? DEFAULT_REGION.latitude;
      const lng = userCoords?.longitude ?? DEFAULT_REGION.longitude;
      pingPresence(lat, lng);
    }, 60000);
    return () => clearInterval(i);
  }, [userCoords]);

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Bonjour 👋</Text>
          <Text style={styles.title}>Plugs autour de toi</Text>
        </View>
        <TouchableOpacity testID="add-plug-btn" style={styles.iconBtn} onPress={() => router.push("/add-plug" as any)}>
          <Ionicons name="add" size={22} color={Colors.text} />
        </TouchableOpacity>
      </View>

      <View style={styles.mapContainer}>
        {Platform.OS !== "web" && MapView ? (
          <MapView
            testID="home-map"
            provider={PROVIDER_DEFAULT}
            style={styles.map}
            region={region}
            customMapStyle={darkMapStyle}
            showsUserLocation
            showsMyLocationButton={false}
          >
            {plugs.map((p) => (
              <Marker
                key={p.id}
                coordinate={{ latitude: p.latitude, longitude: p.longitude }}
                onPress={() => router.push(`/plug/${p.id}` as any)}
              >
                <View style={styles.marker}>
                  <Ionicons name="location" size={26} color={Colors.accent} />
                </View>
              </Marker>
            ))}
          </MapView>
        ) : (
          <View style={[styles.map, styles.webMapFallback]}>
            <Ionicons name="map" size={48} color={Colors.accent} />
            <Text style={styles.webMapText}>Carte disponible sur mobile</Text>
            <Text style={styles.webMapSub}>{plugs.length} plugs trouvés</Text>
          </View>
        )}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.catRow}
      >
        {CATEGORIES.map((c) => {
          const active = category === c.id;
          return (
            <TouchableOpacity
              key={c.id}
              testID={`category-${c.id}`}
              style={[styles.catChip, active && styles.catChipActive]}
              onPress={() => setCategory(c.id)}
            >
              <Ionicons name={c.icon as any} size={14} color={active ? Colors.bg : Colors.textMuted} />
              <Text style={[styles.catChipText, active && styles.catChipTextActive]}>{c.name}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <View style={styles.listHeader}>
        <Text style={styles.sectionTitle}>À proximité</Text>
        <Text style={styles.sectionCount}>{plugs.length}</Text>
      </View>

      {loading ? (
        <ActivityIndicator color={Colors.accent} style={{ marginTop: 24 }} />
      ) : (
        <FlatList
          data={plugs}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          renderItem={({ item }) => <PlugCard plug={item} />}
          ListEmptyComponent={() => (
            <Text style={styles.empty}>Aucun plug pour cette catégorie</Text>
          )}
        />
      )}

      {compareIds.length >= 2 && (
        <View style={styles.compareBar}>
          <TouchableOpacity onPress={clear} style={styles.compareClearBtn}>
            <Ionicons name="close" size={18} color={Colors.text} />
          </TouchableOpacity>
          <Text style={styles.compareBarText}>
            {compareIds.length} plug{compareIds.length > 1 ? "s" : ""} sélectionné{compareIds.length > 1 ? "s" : ""}
          </Text>
          <TouchableOpacity
            testID="open-compare-btn"
            style={styles.compareGoBtn}
            onPress={() => router.push("/compare" as any)}
          >
            <Text style={styles.compareGoText}>Comparer</Text>
            <Ionicons name="arrow-forward" size={14} color={Colors.bg} />
          </TouchableOpacity>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  greeting: { color: Colors.textMuted, fontSize: 13 },
  title: { color: Colors.text, fontSize: 22, fontWeight: "800" },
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
  mapContainer: {
    height: 200,
    marginHorizontal: 20,
    borderRadius: 20,
    overflow: "hidden",
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  map: { flex: 1 },
  marker: { alignItems: "center", justifyContent: "center" },
  webMapFallback: { alignItems: "center", justifyContent: "center", gap: 8 },
  webMapText: { color: Colors.text, fontWeight: "600" },
  webMapSub: { color: Colors.textMuted, fontSize: 12 },
  catRow: { paddingHorizontal: 20, paddingVertical: 16, gap: 8 },
  catChip: {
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
  catChipActive: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  catChipText: { color: Colors.textMuted, fontWeight: "600", fontSize: 13 },
  catChipTextActive: { color: Colors.bg, fontWeight: "700" },
  listHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    marginBottom: 8,
  },
  sectionTitle: { color: Colors.text, fontWeight: "700", fontSize: 16 },
  sectionCount: { color: Colors.textDim, fontSize: 13 },
  listContent: { paddingHorizontal: 20, paddingBottom: 120 },
  empty: { color: Colors.textDim, textAlign: "center", marginTop: 32 },
  compareBar: {
    position: "absolute",
    bottom: 100,
    left: 20,
    right: 20,
    backgroundColor: Colors.surface,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 1,
    borderColor: Colors.accent,
  },
  compareClearBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: Colors.surface2,
    alignItems: "center",
    justifyContent: "center",
  },
  compareBarText: { color: Colors.text, fontWeight: "600", flex: 1 },
  compareGoBtn: {
    backgroundColor: Colors.accent,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  compareGoText: { color: Colors.bg, fontWeight: "800" },
});
