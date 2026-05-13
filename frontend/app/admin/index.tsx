import React, { useState, useCallback } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter, useFocusEffect } from "expo-router";
import { api } from "../../lib/api";
import { Colors } from "../../lib/colors";
import { useAuth } from "../../lib/auth";

type Stats = {
  users: number; plugs: number; reviews: number; reports: number;
  reported_reviews: number; banned_users: number; consenting_users?: number; online_now?: number;
};
type Extended = {
  by_category: { category: string; count: number; avg_rating: number }[];
  top_contributors: { user_id: string; pseudo: string; count: number }[];
  new_users_week: number; new_reviews_week: number; new_plugs_week: number;
  admins_count: number; avg_global_rating: number;
};

const SECTIONS = [
  { id: "presence", title: "Présence en direct", desc: "Voir qui est connecté maintenant", icon: "radio", color: "#22D3EE" },
  { id: "reports", title: "Signalements", desc: "Modérer les avis signalés", icon: "flag", color: "#EF4444" },
  { id: "reviews", title: "Avis", desc: "Gérer & modifier tous les avis", icon: "chatbubbles", color: "#3B82F6" },
  { id: "plugs", title: "Plugs", desc: "Modifier & supprimer les plugs", icon: "storefront", color: "#F59E0B" },
  { id: "users", title: "Utilisateurs", desc: "Bannir, force-logout, éditer", icon: "people", color: "#10B981" },
  { id: "banned-words", title: "Mots interdits", desc: "Filtre auto des avis & plugs", icon: "ban", color: "#F97316" },
  { id: "audit", title: "Journal d'audit", desc: "Historique des actions admin", icon: "document-text", color: "#A78BFA" },
  { id: "export", title: "Export", desc: "Télécharger toutes les données (JSON)", icon: "download", color: "#06B6D4" },
];

export default function AdminDashboard() {
  const router = useRouter();
  const { user } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [extended, setExtended] = useState<Extended | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [s, e] = await Promise.all([
        api.get<Stats>("/admin/stats"),
        api.get<Extended>("/admin/stats/extended"),
      ]);
      setStats(s.data);
      setExtended(e.data);
    } catch (err: any) {
      console.log(err?.response?.status);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { fetchAll(); }, [fetchAll]));

  if (!user?.is_admin) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.denied}>
          <Ionicons name="lock-closed" size={48} color={Colors.error} />
          <Text style={styles.deniedText}>Accès refusé</Text>
          <Text style={styles.deniedSub}>Seuls les administrateurs peuvent accéder à ce panneau</Text>
          <TouchableOpacity style={styles.denyBtn} onPress={() => router.back()}>
            <Text style={styles.denyBtnText}>Retour</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="chevron-back" size={22} color={Colors.text} />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.title}>Centre de contrôle</Text>
          <Text style={styles.sub}>Modération & supervision</Text>
        </View>
        <View style={styles.adminBadge}>
          <Ionicons name="shield-checkmark" size={14} color={Colors.bg} />
          <Text style={styles.adminBadgeText}>ADMIN</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 60 }}>
        {loading ? (
          <ActivityIndicator color={Colors.accent} style={{ marginTop: 24 }} />
        ) : (
          <>
            <View style={styles.statGrid}>
              <View style={styles.statCard}>
                <Ionicons name="people" size={18} color={Colors.accent} />
                <Text style={styles.statNum}>{stats?.users ?? 0}</Text>
                <Text style={styles.statLabel}>Utilisateurs</Text>
              </View>
              <View style={styles.statCard}>
                <Ionicons name="storefront" size={18} color={Colors.accent} />
                <Text style={styles.statNum}>{stats?.plugs ?? 0}</Text>
                <Text style={styles.statLabel}>Plugs</Text>
              </View>
              <View style={styles.statCard}>
                <Ionicons name="chatbubbles" size={18} color={Colors.accent} />
                <Text style={styles.statNum}>{stats?.reviews ?? 0}</Text>
                <Text style={styles.statLabel}>Avis</Text>
              </View>
              <View style={[styles.statCard, (stats?.reported_reviews ?? 0) > 0 && styles.alertCard]}>
                <Ionicons name="flag" size={18} color={(stats?.reported_reviews ?? 0) > 0 ? Colors.error : Colors.accent} />
                <Text style={[styles.statNum, (stats?.reported_reviews ?? 0) > 0 && { color: Colors.error }]}>
                  {stats?.reported_reviews ?? 0}
                </Text>
                <Text style={styles.statLabel}>Signalés</Text>
              </View>
              <View style={styles.statCard}>
                <Ionicons name="ban" size={18} color={Colors.accent} />
                <Text style={styles.statNum}>{stats?.banned_users ?? 0}</Text>
                <Text style={styles.statLabel}>Bannis</Text>
              </View>
              <View style={styles.statCard}>
                <Ionicons name="shield" size={18} color={Colors.accent} />
                <Text style={styles.statNum}>{extended?.admins_count ?? 0}</Text>
                <Text style={styles.statLabel}>Admins</Text>
              </View>
              <View style={styles.statCard}>
                <Ionicons name="radio" size={18} color="#22D3EE" />
                <Text style={[styles.statNum, { color: "#22D3EE" }]}>{stats?.online_now ?? 0}</Text>
                <Text style={styles.statLabel}>En ligne</Text>
              </View>
              <View style={styles.statCard}>
                <Ionicons name="checkmark-done" size={18} color={Colors.accent} />
                <Text style={styles.statNum}>{stats?.consenting_users ?? 0}</Text>
                <Text style={styles.statLabel}>Consentements</Text>
              </View>
            </View>

            <View style={styles.weekCard}>
              <Text style={styles.weekTitle}>Cette semaine</Text>
              <View style={styles.weekRow}>
                <View style={styles.weekItem}>
                  <Text style={styles.weekNum}>+{extended?.new_users_week ?? 0}</Text>
                  <Text style={styles.weekLabel}>nouveaux users</Text>
                </View>
                <View style={styles.weekItem}>
                  <Text style={styles.weekNum}>+{extended?.new_plugs_week ?? 0}</Text>
                  <Text style={styles.weekLabel}>plugs ajoutés</Text>
                </View>
                <View style={styles.weekItem}>
                  <Text style={styles.weekNum}>+{extended?.new_reviews_week ?? 0}</Text>
                  <Text style={styles.weekLabel}>avis postés</Text>
                </View>
              </View>
              <View style={styles.avgRow}>
                <Ionicons name="star" size={14} color={Colors.star} />
                <Text style={styles.avgText}>Note moyenne globale : {extended?.avg_global_rating ?? 0}</Text>
              </View>
            </View>

            {extended?.by_category && extended.by_category.length > 0 && (
              <View style={styles.block}>
                <Text style={styles.blockTitle}>Par catégorie</Text>
                {extended.by_category.map((c) => (
                  <View key={c.category} style={styles.catRow}>
                    <Text style={styles.catName}>{c.category}</Text>
                    <View style={styles.catBar}>
                      <View style={[styles.catBarFill, { width: `${Math.min(100, c.count * 10)}%` }]} />
                    </View>
                    <Text style={styles.catCount}>{c.count}</Text>
                  </View>
                ))}
              </View>
            )}

            {extended?.top_contributors && extended.top_contributors.length > 0 && (
              <View style={styles.block}>
                <Text style={styles.blockTitle}>Top contributeurs</Text>
                {extended.top_contributors.slice(0, 5).map((c, i) => (
                  <TouchableOpacity
                    key={c.user_id}
                    style={styles.topRow}
                    onPress={() => router.push(`/admin/user/${c.user_id}` as any)}
                  >
                    <Text style={styles.topRank}>#{i + 1}</Text>
                    <Text style={styles.topName}>{c.pseudo}</Text>
                    <Text style={styles.topCount}>{c.count} avis</Text>
                    <Ionicons name="chevron-forward" size={14} color={Colors.textDim} />
                  </TouchableOpacity>
                ))}
              </View>
            )}

            <Text style={styles.sectionTitle}>Sections</Text>

            {SECTIONS.map((s) => (
              <TouchableOpacity
                key={s.id}
                testID={`admin-section-${s.id}`}
                style={styles.sectionCard}
                onPress={() => router.push(`/admin/${s.id}` as any)}
              >
                <View style={[styles.iconCircle, { backgroundColor: `${s.color}22` }]}>
                  <Ionicons name={s.icon as any} size={22} color={s.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sectionName}>{s.title}</Text>
                  <Text style={styles.sectionDesc}>{s.desc}</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={Colors.textDim} />
              </TouchableOpacity>
            ))}

            <View style={styles.infoBox}>
              <Ionicons name="information-circle" size={18} color={Colors.accent} />
              <Text style={styles.infoText}>
                Connecté en tant que <Text style={{ fontWeight: "700", color: Colors.text }}>{user.pseudo}</Text> · Toutes tes actions sont enregistrées
              </Text>
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 12 },
  title: { color: Colors.text, fontSize: 22, fontWeight: "800" },
  sub: { color: Colors.textMuted, fontSize: 12 },
  iconBtn: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border,
    alignItems: "center", justifyContent: "center",
  },
  adminBadge: {
    flexDirection: "row", alignItems: "center", gap: 4,
    backgroundColor: Colors.accent, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8,
  },
  adminBadgeText: { color: Colors.bg, fontWeight: "800", fontSize: 10, letterSpacing: 0.5 },
  statGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 16 },
  statCard: {
    width: "31.5%",
    backgroundColor: Colors.surface,
    borderWidth: 1, borderColor: Colors.border,
    borderRadius: 12, padding: 10,
  },
  alertCard: { borderColor: Colors.error },
  statNum: { color: Colors.text, fontSize: 20, fontWeight: "800", marginTop: 4 },
  statLabel: { color: Colors.textDim, fontSize: 10, marginTop: 2, textTransform: "uppercase", letterSpacing: 0.5 },
  weekCard: {
    backgroundColor: Colors.surface, borderRadius: 14, padding: 14,
    borderWidth: 1, borderColor: Colors.border, marginBottom: 14,
  },
  weekTitle: { color: Colors.text, fontWeight: "700", fontSize: 13, marginBottom: 10, textTransform: "uppercase", letterSpacing: 0.5 },
  weekRow: { flexDirection: "row", justifyContent: "space-between" },
  weekItem: { alignItems: "center", flex: 1 },
  weekNum: { color: Colors.accent, fontSize: 22, fontWeight: "800" },
  weekLabel: { color: Colors.textDim, fontSize: 10 },
  avgRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: Colors.border },
  avgText: { color: Colors.textMuted, fontSize: 12 },
  block: { backgroundColor: Colors.surface, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: Colors.border, marginBottom: 14 },
  blockTitle: { color: Colors.text, fontWeight: "700", fontSize: 13, marginBottom: 10, textTransform: "uppercase", letterSpacing: 0.5 },
  catRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
  catName: { color: Colors.text, fontSize: 12, width: 80, textTransform: "capitalize" },
  catBar: { flex: 1, height: 8, backgroundColor: Colors.surface2, borderRadius: 4, overflow: "hidden" },
  catBarFill: { height: "100%", backgroundColor: Colors.accent },
  catCount: { color: Colors.textMuted, fontSize: 12, width: 30, textAlign: "right" },
  topRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8 },
  topRank: { color: Colors.accent, fontWeight: "800", width: 28, fontSize: 13 },
  topName: { color: Colors.text, fontWeight: "600", flex: 1, fontSize: 13 },
  topCount: { color: Colors.textMuted, fontSize: 11 },
  sectionTitle: { color: Colors.text, fontSize: 16, fontWeight: "800", marginBottom: 12, marginTop: 8 },
  sectionCard: {
    flexDirection: "row", alignItems: "center", gap: 12,
    backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border,
    borderRadius: 14, padding: 14, marginBottom: 10,
  },
  iconCircle: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  sectionName: { color: Colors.text, fontWeight: "700", fontSize: 15 },
  sectionDesc: { color: Colors.textMuted, fontSize: 12, marginTop: 2 },
  infoBox: {
    flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: Colors.surface, borderRadius: 12, padding: 12, marginTop: 16,
    borderWidth: 1, borderColor: Colors.border,
  },
  infoText: { color: Colors.textMuted, fontSize: 12, flex: 1 },
  denied: { flex: 1, alignItems: "center", justifyContent: "center", padding: 20, gap: 12 },
  deniedText: { color: Colors.text, fontSize: 20, fontWeight: "800" },
  deniedSub: { color: Colors.textMuted, textAlign: "center" },
  denyBtn: { marginTop: 16, backgroundColor: Colors.accent, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12 },
  denyBtnText: { color: Colors.bg, fontWeight: "800" },
});
