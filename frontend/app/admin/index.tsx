import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter, useFocusEffect } from "expo-router";
import { api } from "../../lib/api";
import { Colors } from "../../lib/colors";
import { useAuth } from "../../lib/auth";

type Stats = {
  users: number;
  plugs: number;
  reviews: number;
  reports: number;
  reported_reviews: number;
  banned_users: number;
};

const SECTIONS = [
  { id: "reports", title: "Signalements", desc: "Modérer les avis signalés", icon: "flag", color: "#EF4444" },
  { id: "reviews", title: "Avis", desc: "Gérer tous les avis", icon: "chatbubbles", color: "#3B82F6" },
  { id: "plugs", title: "Plugs", desc: "Gérer les plugs", icon: "storefront", color: "#F59E0B" },
  { id: "users", title: "Utilisateurs", desc: "Gérer les comptes & bans", icon: "people", color: "#10B981" },
];

export default function AdminDashboard() {
  const router = useRouter();
  const { user } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchStats = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<Stats>("/admin/stats");
      setStats(data);
    } catch (e: any) {
      console.log("Admin stats error", e?.response?.status);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { fetchStats(); }, [fetchStats]));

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
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn} testID="admin-back">
          <Ionicons name="chevron-back" size={22} color={Colors.text} />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.title}>Admin</Text>
          <Text style={styles.sub}>Panneau de modération</Text>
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
                <Ionicons name="people" size={20} color={Colors.accent} />
                <Text style={styles.statNum}>{stats?.users ?? 0}</Text>
                <Text style={styles.statLabel}>Utilisateurs</Text>
              </View>
              <View style={styles.statCard}>
                <Ionicons name="storefront" size={20} color={Colors.accent} />
                <Text style={styles.statNum}>{stats?.plugs ?? 0}</Text>
                <Text style={styles.statLabel}>Plugs</Text>
              </View>
              <View style={styles.statCard}>
                <Ionicons name="chatbubbles" size={20} color={Colors.accent} />
                <Text style={styles.statNum}>{stats?.reviews ?? 0}</Text>
                <Text style={styles.statLabel}>Avis</Text>
              </View>
              <View style={[styles.statCard, (stats?.reported_reviews ?? 0) > 0 && styles.alertCard]}>
                <Ionicons name="flag" size={20} color={(stats?.reported_reviews ?? 0) > 0 ? Colors.error : Colors.accent} />
                <Text style={[styles.statNum, (stats?.reported_reviews ?? 0) > 0 && { color: Colors.error }]}>
                  {stats?.reported_reviews ?? 0}
                </Text>
                <Text style={styles.statLabel}>Signalements</Text>
              </View>
              <View style={styles.statCard}>
                <Ionicons name="ban" size={20} color={Colors.accent} />
                <Text style={styles.statNum}>{stats?.banned_users ?? 0}</Text>
                <Text style={styles.statLabel}>Bannis</Text>
              </View>
              <View style={styles.statCard}>
                <Ionicons name="document-text" size={20} color={Colors.accent} />
                <Text style={styles.statNum}>{stats?.reports ?? 0}</Text>
                <Text style={styles.statLabel}>Rapports</Text>
              </View>
            </View>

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
                Connecté en tant que <Text style={{ fontWeight: "700", color: Colors.text }}>{user.pseudo}</Text>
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
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  title: { color: Colors.text, fontSize: 22, fontWeight: "800" },
  sub: { color: Colors.textMuted, fontSize: 12 },
  iconBtn: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: Colors.surface,
    borderWidth: 1, borderColor: Colors.border,
    alignItems: "center", justifyContent: "center",
  },
  adminBadge: {
    flexDirection: "row", alignItems: "center", gap: 4,
    backgroundColor: Colors.accent, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8,
  },
  adminBadgeText: { color: Colors.bg, fontWeight: "800", fontSize: 10, letterSpacing: 0.5 },
  statGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 24 },
  statCard: {
    width: "31%",
    backgroundColor: Colors.surface,
    borderWidth: 1, borderColor: Colors.border,
    borderRadius: 14, padding: 12, alignItems: "flex-start",
  },
  alertCard: { borderColor: Colors.error },
  statNum: { color: Colors.text, fontSize: 22, fontWeight: "800", marginTop: 6 },
  statLabel: { color: Colors.textDim, fontSize: 10, marginTop: 2, textTransform: "uppercase", letterSpacing: 0.5 },
  sectionTitle: { color: Colors.text, fontSize: 16, fontWeight: "800", marginBottom: 12, marginTop: 8 },
  sectionCard: {
    flexDirection: "row", alignItems: "center", gap: 12,
    backgroundColor: Colors.surface,
    borderWidth: 1, borderColor: Colors.border,
    borderRadius: 14, padding: 14, marginBottom: 10,
  },
  iconCircle: {
    width: 44, height: 44, borderRadius: 12,
    alignItems: "center", justifyContent: "center",
  },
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
