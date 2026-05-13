import React, { useState } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Colors } from "../lib/colors";

const COLLECTED = [
  { icon: "person", label: "Identité", desc: "Pseudo, email, téléphone, photo de profil" },
  { icon: "globe", label: "Adresse IP & historique de connexion", desc: "Dates, heures et adresses IP de chaque connexion" },
  { icon: "phone-portrait", label: "Appareil utilisé", desc: "Modèle, OS, version de l'app" },
  { icon: "search", label: "Actions dans l'app", desc: "Recherches, plugs consultés, favoris ajoutés/retirés" },
  { icon: "location", label: "Position approximative", desc: "Pour afficher les plugs autour de toi (jamais stockée en historique)" },
  { icon: "chatbox", label: "Avis & contenus publiés", desc: "Commentaires, photos, notes" },
];

export default function ConsentScreen() {
  const router = useRouter();
  const { user, refresh, signOut } = useAuth();
  const [loading, setLoading] = useState(false);

  const accept = async () => {
    setLoading(true);
    try {
      await api.post("/auth/consent", { accepted: true });
      await refresh();
      router.replace("/(tabs)");
    } catch (e: any) {
      Alert.alert("Erreur", e?.response?.data?.detail || "Impossible d'enregistrer");
    } finally {
      setLoading(false);
    }
  };

  const refuse = async () => {
    Alert.alert(
      "Refuser le consentement ?",
      "Sans ton accord, tu ne peux pas utiliser l'application. Tu seras déconnecté.",
      [
        { text: "Annuler", style: "cancel" },
        { text: "Refuser & se déconnecter", style: "destructive", onPress: async () => { await signOut(); router.replace("/(auth)/login"); } },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        <View style={styles.iconCircle}>
          <Ionicons name="shield-checkmark" size={32} color={Colors.bg} />
        </View>
        <Text style={styles.title}>Confidentialité & consentement</Text>
        <Text style={styles.intro}>
          Bonjour {user?.pseudo || ""} 👋{"\n\n"}
          Plugs Locaux respecte ta vie privée. Pour fonctionner et garantir la sécurité de la communauté,
          nous collectons certaines données. Lis attentivement, puis accepte pour continuer.
        </Text>

        <Text style={styles.section}>Ce que nous collectons</Text>
        {COLLECTED.map((c) => (
          <View key={c.label} style={styles.row}>
            <View style={styles.rowIcon}>
              <Ionicons name={c.icon as any} size={18} color={Colors.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>{c.label}</Text>
              <Text style={styles.rowDesc}>{c.desc}</Text>
            </View>
          </View>
        ))}

        <Text style={styles.section}>Pourquoi</Text>
        <Text style={styles.body}>
          • Empêcher les faux comptes, le spam et les arnaques{"\n"}
          • Modérer les avis et bannir les contrevenants{"\n"}
          • Améliorer ta proximité aux plugs locaux{"\n"}
          • Te contacter en cas d'incident (avertissements admin)
        </Text>

        <Text style={styles.section}>Tes droits (RGPD)</Text>
        <Text style={styles.body}>
          Tu peux à tout moment demander la suppression de ton compte et de toutes tes données via
          ton profil. Tes données ne sont jamais vendues à des tiers.
        </Text>

        <View style={styles.warnBox}>
          <Ionicons name="information-circle" size={18} color={Colors.accent} />
          <Text style={styles.warnText}>
            En cliquant sur "J'accepte", tu confirmes avoir lu et accepté la collecte ci-dessus.
          </Text>
        </View>

        <TouchableOpacity
          testID="consent-accept-btn"
          style={[styles.primary, loading && { opacity: 0.6 }]}
          onPress={accept}
          disabled={loading}
        >
          {loading ? <ActivityIndicator color={Colors.bg} /> : <Text style={styles.primaryText}>J'accepte et je continue</Text>}
        </TouchableOpacity>

        <TouchableOpacity testID="consent-refuse-btn" style={styles.secondary} onPress={refuse}>
          <Text style={styles.secondaryText}>Refuser et me déconnecter</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  iconCircle: {
    width: 64, height: 64, borderRadius: 20,
    backgroundColor: Colors.accent, alignSelf: "center",
    alignItems: "center", justifyContent: "center", marginBottom: 16,
  },
  title: { color: Colors.text, fontSize: 24, fontWeight: "800", textAlign: "center" },
  intro: { color: Colors.textMuted, fontSize: 14, marginTop: 12, lineHeight: 20, textAlign: "center" },
  section: { color: Colors.text, fontSize: 15, fontWeight: "800", marginTop: 24, marginBottom: 10, letterSpacing: 0.3 },
  row: {
    flexDirection: "row", gap: 10, marginBottom: 10,
    backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border,
    padding: 12, borderRadius: 12,
  },
  rowIcon: {
    width: 32, height: 32, borderRadius: 10,
    backgroundColor: `${Colors.accent}22`,
    alignItems: "center", justifyContent: "center",
  },
  rowTitle: { color: Colors.text, fontWeight: "700", fontSize: 13 },
  rowDesc: { color: Colors.textMuted, fontSize: 11, marginTop: 2 },
  body: { color: Colors.textMuted, fontSize: 13, lineHeight: 20 },
  warnBox: {
    flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: `${Colors.accent}11`, borderRadius: 12, padding: 12, marginTop: 20,
    borderWidth: 1, borderColor: Colors.accent,
  },
  warnText: { color: Colors.textMuted, fontSize: 12, flex: 1 },
  primary: {
    backgroundColor: Colors.accent, borderRadius: 14, paddingVertical: 16,
    alignItems: "center", marginTop: 24,
  },
  primaryText: { color: Colors.bg, fontWeight: "800", fontSize: 16 },
  secondary: { paddingVertical: 14, alignItems: "center", marginTop: 8 },
  secondaryText: { color: Colors.textDim, fontSize: 13 },
});
