import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as Location from "expo-location";
import * as ImagePicker from "expo-image-picker";
import { api } from "../lib/api";
import { Colors } from "../lib/colors";

const CATS = [
  { id: "streetwear", name: "Streetwear", icon: "shirt" },
  { id: "barber", name: "Barbier", icon: "cut" },
  { id: "food", name: "Resto", icon: "fast-food" },
  { id: "tech", name: "Tech", icon: "phone-portrait" },
  { id: "auto", name: "Auto", icon: "car" },
  { id: "beauty", name: "Beauté", icon: "sparkles" },
  { id: "services", name: "Services", icon: "construct" },
  { id: "other", name: "Autre", icon: "ellipsis-horizontal" },
];

export default function AddPlug() {
  const router = useRouter();
  const [nom, setNom] = useState("");
  const [description, setDescription] = useState("");
  const [adresse, setAdresse] = useState("");
  const [categorie, setCategorie] = useState("streetwear");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        if (Platform.OS === "web") {
          setCoords({ lat: 48.8566, lng: 2.3522 });
          return;
        }
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status === "granted") {
          const loc = await Location.getCurrentPositionAsync({});
          setCoords({ lat: loc.coords.latitude, lng: loc.coords.longitude });
        } else {
          setCoords({ lat: 48.8566, lng: 2.3522 });
        }
      } catch {
        setCoords({ lat: 48.8566, lng: 2.3522 });
      }
    })();
  }, []);

  const pickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission requise", "Autorise l'accès à la galerie");
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.6,
        base64: true,
        allowsEditing: true,
        aspect: [4, 3],
      });
      if (!res.canceled && res.assets[0].base64) {
        setPhoto(`data:image/jpeg;base64,${res.assets[0].base64}`);
      }
    } catch (e) {
      console.log(e);
    }
  };

  const submit = async () => {
    if (!nom.trim() || !description.trim()) {
      Alert.alert("Erreur", "Remplis au moins le nom et la description");
      return;
    }
    if (!coords) {
      Alert.alert("Erreur", "Localisation indisponible");
      return;
    }
    setLoading(true);
    try {
      await api.post("/plugs", {
        nom,
        description,
        adresse,
        categorie,
        latitude: coords.lat,
        longitude: coords.lng,
        photo,
      });
      Alert.alert("Bravo !", "Ton plug a été ajouté", [
        { text: "OK", onPress: () => router.replace("/(tabs)") },
      ]);
    } catch (e: any) {
      Alert.alert("Erreur", e?.response?.data?.detail || "Impossible d'ajouter");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
            <Ionicons name="close" size={22} color={Colors.text} />
          </TouchableOpacity>
          <Text style={styles.title}>Nouveau Plug</Text>
          <View style={styles.iconBtn} />
        </View>

        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <TouchableOpacity testID="pick-photo-btn" style={styles.photoBox} onPress={pickImage}>
            {photo ? (
              <Image source={{ uri: photo }} style={styles.photoImg} />
            ) : (
              <>
                <Ionicons name="camera" size={28} color={Colors.accent} />
                <Text style={styles.photoText}>Ajouter une photo</Text>
              </>
            )}
          </TouchableOpacity>

          <Text style={styles.label}>NOM DU PLUG</Text>
          <View style={styles.inputBox}>
            <Ionicons name="storefront-outline" size={16} color={Colors.textDim} />
            <TextInput
              testID="addplug-name"
              style={styles.input}
              placeholder="Ex: Streetwear Vintage Paris"
              placeholderTextColor={Colors.textDim}
              value={nom}
              onChangeText={setNom}
            />
          </View>

          <Text style={styles.label}>ADRESSE</Text>
          <View style={styles.inputBox}>
            <Ionicons name="location-outline" size={16} color={Colors.textDim} />
            <TextInput
              testID="addplug-address"
              style={styles.input}
              placeholder="12 rue de Rivoli, Paris"
              placeholderTextColor={Colors.textDim}
              value={adresse}
              onChangeText={setAdresse}
            />
          </View>

          <Text style={styles.label}>DESCRIPTION</Text>
          <View style={[styles.inputBox, { alignItems: "flex-start", paddingVertical: 12 }]}>
            <TextInput
              testID="addplug-description"
              style={[styles.input, { minHeight: 80, textAlignVertical: "top" }]}
              placeholder="Description, spécialités..."
              placeholderTextColor={Colors.textDim}
              multiline
              value={description}
              onChangeText={setDescription}
            />
          </View>

          <Text style={styles.label}>CATÉGORIE</Text>
          <View style={styles.catGrid}>
            {CATS.map((c) => {
              const active = c.id === categorie;
              return (
                <TouchableOpacity
                  key={c.id}
                  testID={`addplug-cat-${c.id}`}
                  style={[styles.catBtn, active && styles.catBtnActive]}
                  onPress={() => setCategorie(c.id)}
                >
                  <Ionicons name={c.icon as any} size={16} color={active ? Colors.bg : Colors.text} />
                  <Text style={[styles.catBtnText, active && { color: Colors.bg }]}>{c.name}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {coords && (
            <View style={styles.locBox}>
              <Ionicons name="navigate" size={14} color={Colors.accent} />
              <Text style={styles.locText}>
                Position : {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
              </Text>
            </View>
          )}

          <TouchableOpacity
            testID="addplug-submit"
            style={[styles.submit, loading && { opacity: 0.6 }]}
            onPress={submit}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={Colors.bg} />
            ) : (
              <Text style={styles.submitText}>Ajouter le plug</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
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
  scroll: { padding: 20, paddingBottom: 40 },
  photoBox: {
    height: 160,
    backgroundColor: Colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    overflow: "hidden",
    marginBottom: 16,
  },
  photoImg: { width: "100%", height: "100%" },
  photoText: { color: Colors.textMuted, fontWeight: "600" },
  label: { color: Colors.textDim, fontSize: 11, letterSpacing: 1.5, fontWeight: "600", marginBottom: 8, marginTop: 12 },
  inputBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.surface,
    borderRadius: 12,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 8,
  },
  input: { flex: 1, color: Colors.text, paddingVertical: 12, fontSize: 14 },
  catGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  catBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: Colors.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  catBtnActive: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  catBtnText: { color: Colors.text, fontWeight: "600", fontSize: 12 },
  locBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    padding: 12,
    backgroundColor: Colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    marginTop: 16,
  },
  locText: { color: Colors.textMuted, fontSize: 12 },
  submit: {
    marginTop: 24,
    backgroundColor: Colors.accent,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
  },
  submitText: { color: Colors.bg, fontWeight: "800", fontSize: 16 },
});
