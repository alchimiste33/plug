import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { api, Plug, Review } from "../../lib/api";
import { Colors } from "../../lib/colors";
import { useAuth } from "../../lib/auth";
import PlugCard from "../../components/PlugCard";

export default function ProfileScreen() {
  const { user, signOut, refresh } = useAuth();
  const router = useRouter();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [favs, setFavs] = useState<Plug[]>([]);
  const [tab, setTab] = useState<"reviews" | "favs">("reviews");
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [r, f] = await Promise.all([
        api.get<Review[]>("/reviews", { params: { user_id: user.id } }),
        api.get<Plug[]>("/favorites"),
      ]);
      setReviews(r.data);
      setFavs(f.data);
      await refresh();
    } catch (e) {
      console.log(e);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(useCallback(() => {
    fetchData();
  }, [fetchData]));

  const onLogout = () => {
    Alert.alert("Déconnexion", "Tu veux te déconnecter ?", [
      { text: "Annuler", style: "cancel" },
      {
        text: "Se déconnecter",
        style: "destructive",
        onPress: async () => {
          await signOut();
          router.replace("/(auth)/login");
        },
      },
    ]);
  };

  if (!user) return null;

  const initials = user.pseudo.slice(0, 2).toUpperCase();

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView contentContainerStyle={{ paddingBottom: 120 }}>
        <View style={styles.headerRow}>
          <Text style={styles.title}>Profil</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <TouchableOpacity
              testID="messages-btn"
              onPress={() => router.push("/messages" as any)}
              style={styles.iconBtn}
            >
              <Ionicons name="mail" size={20} color={Colors.text} />
            </TouchableOpacity>
            {user.is_admin && (
              <TouchableOpacity
                testID="admin-panel-btn"
                onPress={() => router.push("/admin" as any)}
                style={[styles.iconBtn, { backgroundColor: Colors.accent, borderColor: Colors.accent }]}
              >
                <Ionicons name="shield-checkmark" size={20} color={Colors.bg} />
              </TouchableOpacity>
            )}
            <TouchableOpacity testID="logout-btn" onPress={onLogout} style={styles.iconBtn}>
              <Ionicons name="log-out-outline" size={20} color={Colors.text} />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <Text style={styles.pseudo} testID="profile-pseudo">{user.pseudo}</Text>
          <Text style={styles.email}>{user.email}</Text>

          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statNum}>{reviews.length}</Text>
              <Text style={styles.statLabel}>Avis</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Text style={styles.statNum}>{favs.length}</Text>
              <Text style={styles.statLabel}>Favoris</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Text style={[styles.statNum, { color: Colors.accent }]}>{user.reputation}</Text>
              <Text style={styles.statLabel}>Réputation</Text>
            </View>
          </View>
        </View>

        <View style={styles.tabsRow}>
          <TouchableOpacity
            testID="profile-tab-reviews"
            style={[styles.tabBtn, tab === "reviews" && styles.tabBtnActive]}
            onPress={() => setTab("reviews")}
          >
            <Text style={[styles.tabText, tab === "reviews" && styles.tabTextActive]}>
              Mes avis
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            testID="profile-tab-favs"
            style={[styles.tabBtn, tab === "favs" && styles.tabBtnActive]}
            onPress={() => setTab("favs")}
          >
            <Text style={[styles.tabText, tab === "favs" && styles.tabTextActive]}>Favoris</Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <ActivityIndicator color={Colors.accent} style={{ marginTop: 32 }} />
        ) : tab === "reviews" ? (
          reviews.length === 0 ? (
            <Text style={styles.empty}>Tu n'as pas encore laissé d'avis</Text>
          ) : (
            <View style={{ paddingHorizontal: 20, gap: 10 }}>
              {reviews.map((r) => (
                <View key={r.id} style={styles.reviewItem}>
                  <View style={styles.reviewHeader}>
                    <View style={styles.starsRow}>
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Ionicons
                          key={s}
                          name={s <= r.note ? "star" : "star-outline"}
                          size={14}
                          color={Colors.star}
                        />
                      ))}
                    </View>
                    <Text style={styles.reviewDate}>
                      {new Date(r.date).toLocaleDateString("fr-FR")}
                    </Text>
                  </View>
                  <Text style={styles.reviewText}>{r.commentaire}</Text>
                </View>
              ))}
            </View>
          )
        ) : favs.length === 0 ? (
          <Text style={styles.empty}>Aucun favori pour le moment</Text>
        ) : (
          <View style={{ paddingHorizontal: 20, gap: 10 }}>
            {favs.map((p) => (
              <PlugCard key={p.id} plug={p} />
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 8,
  },
  title: { color: Colors.text, fontSize: 24, fontWeight: "800" },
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
  profileCard: {
    margin: 20,
    backgroundColor: Colors.surface,
    borderRadius: 20,
    padding: 20,
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.border,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Colors.accent,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  avatarText: { color: Colors.bg, fontWeight: "800", fontSize: 24 },
  pseudo: { color: Colors.text, fontSize: 20, fontWeight: "800" },
  email: { color: Colors.textMuted, fontSize: 13, marginTop: 4 },
  statsRow: {
    flexDirection: "row",
    width: "100%",
    marginTop: 18,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  statBox: { flex: 1, alignItems: "center" },
  statNum: { color: Colors.text, fontWeight: "800", fontSize: 20 },
  statLabel: { color: Colors.textDim, fontSize: 11, marginTop: 2, textTransform: "uppercase", letterSpacing: 0.5 },
  statDivider: { width: 1, backgroundColor: Colors.border },
  tabsRow: { flexDirection: "row", paddingHorizontal: 20, gap: 10, marginBottom: 16 },
  tabBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: "center",
  },
  tabBtnActive: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  tabText: { color: Colors.textMuted, fontWeight: "700" },
  tabTextActive: { color: Colors.bg },
  empty: { color: Colors.textDim, textAlign: "center", marginTop: 32 },
  reviewItem: {
    backgroundColor: Colors.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  reviewHeader: { flexDirection: "row", justifyContent: "space-between", marginBottom: 8 },
  starsRow: { flexDirection: "row", gap: 2 },
  reviewDate: { color: Colors.textDim, fontSize: 11 },
  reviewText: { color: Colors.textMuted, fontSize: 13 },
});
