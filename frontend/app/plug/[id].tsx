import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter, useFocusEffect } from "expo-router";
import { api, Plug, Review, logAction } from "../../lib/api";
import { Colors } from "../../lib/colors";
import { CATEGORY_NAMES } from "../../components/PlugCard";
import { useCompare } from "../../lib/CompareContext";
import { useAuth } from "../../lib/auth";

export default function PlugDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { ids: compareIds, toggle } = useCompare();
  const { user } = useAuth();
  const [plug, setPlug] = useState<Plug | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [note, setNote] = useState(5);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [isFav, setIsFav] = useState(false);

  const fetchAll = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const [p, r, favs] = await Promise.all([
        api.get<Plug>(`/plugs/${id}`),
        api.get<Review[]>(`/reviews`, { params: { plug_id: id } }),
        api.get<Plug[]>("/favorites").catch(() => ({ data: [] as Plug[] })),
      ]);
      setPlug(p.data);
      setReviews(r.data);
      setIsFav(favs.data.some((f) => f.id === id));
      logAction("view_plug", id, p.data?.nom);
    } catch (e) {
      console.log(e);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(useCallback(() => { fetchAll(); }, [fetchAll]));

  const submitReview = async () => {
    if (comment.trim().length < 3) {
      Alert.alert("Erreur", "Ton commentaire doit faire au moins 3 caractères");
      return;
    }
    setSubmitting(true);
    try {
      await api.post("/reviews", {
        plug_id: id,
        note,
        commentaire: comment,
        photos: [],
        rapidite: note,
        qualite: note,
        prix: note,
        fiabilite: note,
      });
      setComment("");
      setShowReviewForm(false);
      await fetchAll();
    } catch (err: any) {
      Alert.alert("Erreur", err?.response?.data?.detail || "Impossible d'envoyer l'avis");
    } finally {
      setSubmitting(false);
    }
  };

  const toggleFav = async () => {
    try {
      const { data } = await api.post(`/favorites/${id}`);
      setIsFav(!isFav);
      logAction(data.action === "added" ? "fav_add" : "fav_remove", id);
    } catch (e: any) {
      Alert.alert("Erreur", "Connecte-toi pour ajouter aux favoris");
    }
  };

  const reportReview = async (rid: string) => {
    Alert.alert("Signaler cet avis", "Pourquoi signales-tu cet avis ?", [
      { text: "Annuler", style: "cancel" },
      {
        text: "Faux avis",
        onPress: async () => {
          try {
            await api.post(`/reviews/${rid}/report`, { review_id: rid, raison: "Faux avis" });
            Alert.alert("Merci", "L'avis a été signalé");
          } catch {}
        },
      },
      {
        text: "Arnaque",
        onPress: async () => {
          try {
            await api.post(`/reviews/${rid}/report`, { review_id: rid, raison: "Arnaque" });
            Alert.alert("Merci", "L'avis a été signalé");
          } catch {}
        },
      },
    ]);
  };

  if (loading || !plug) {
    return (
      <View style={{ flex: 1, backgroundColor: Colors.bg, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={Colors.accent} size="large" />
      </View>
    );
  }

  const isInCompare = compareIds.includes(plug.id);

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
          <View style={styles.heroContainer}>
            {plug.photo ? (
              <Image source={{ uri: plug.photo }} style={styles.hero} />
            ) : (
              <View style={[styles.hero, styles.heroPlaceholder]}>
                <Ionicons name="storefront" size={64} color={Colors.accent} />
              </View>
            )}
            <View style={styles.heroOverlay} />
            <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} testID="back-btn">
              <Ionicons name="chevron-back" size={22} color={Colors.text} />
            </TouchableOpacity>
            <TouchableOpacity onPress={toggleFav} style={[styles.favBtn]} testID="fav-toggle">
              <Ionicons name={isFav ? "heart" : "heart-outline"} size={20} color={isFav ? Colors.error : Colors.text} />
            </TouchableOpacity>
          </View>

          <View style={styles.body}>
            <View style={styles.tag}>
              <Text style={styles.tagText}>{CATEGORY_NAMES[plug.categorie] || plug.categorie}</Text>
            </View>
            <Text style={styles.title} testID="plug-detail-name">{plug.nom}</Text>
            <Text style={styles.address}>{plug.adresse}</Text>

            <View style={styles.ratingBox}>
              <View style={styles.ratingMainCol}>
                <Text style={styles.ratingBig}>{plug.note_moyenne.toFixed(1)}</Text>
                <View style={styles.starsRow}>
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Ionicons
                      key={s}
                      name={s <= Math.round(plug.note_moyenne) ? "star" : "star-outline"}
                      size={14}
                      color={Colors.star}
                    />
                  ))}
                </View>
                <Text style={styles.ratingCount}>{plug.nb_avis} avis</Text>
              </View>
              <View style={styles.criteriaCol}>
                {[
                  { k: "rapidite", label: "Rapidité" },
                  { k: "qualite", label: "Qualité" },
                  { k: "prix", label: "Prix" },
                  { k: "fiabilite", label: "Fiabilité" },
                ].map((c) => (
                  <View key={c.k} style={styles.criteriaRow}>
                    <Text style={styles.critLabel}>{c.label}</Text>
                    <View style={styles.barBg}>
                      <View style={[styles.barFill, { width: `${((plug as any)[c.k] / 5) * 100}%` }]} />
                    </View>
                    <Text style={styles.critValue}>{((plug as any)[c.k]).toFixed(1)}</Text>
                  </View>
                ))}
              </View>
            </View>

            <View style={styles.actionsRow}>
              <TouchableOpacity
                testID="detail-compare-btn"
                style={[styles.actionBtn, isInCompare && styles.actionBtnActive]}
                onPress={() => toggle(plug.id)}
              >
                <Ionicons name="git-compare" size={16} color={isInCompare ? Colors.bg : Colors.text} />
                <Text style={[styles.actionBtnText, isInCompare && { color: Colors.bg }]}>
                  {isInCompare ? "Sélectionné" : "Comparer"}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                testID="add-review-btn"
                style={[styles.actionBtn, styles.actionPrimary]}
                onPress={() => setShowReviewForm(!showReviewForm)}
              >
                <Ionicons name="create" size={16} color={Colors.bg} />
                <Text style={[styles.actionBtnText, { color: Colors.bg }]}>Laisser un avis</Text>
              </TouchableOpacity>
            </View>

            {showReviewForm && (
              <View style={styles.reviewForm}>
                <Text style={styles.formTitle}>Ta note</Text>
                <View style={styles.starsInput}>
                  {[1, 2, 3, 4, 5].map((s) => (
                    <TouchableOpacity key={s} onPress={() => setNote(s)} testID={`star-${s}`}>
                      <Ionicons
                        name={s <= note ? "star" : "star-outline"}
                        size={32}
                        color={Colors.star}
                      />
                    </TouchableOpacity>
                  ))}
                </View>
                <TextInput
                  testID="review-comment-input"
                  style={styles.commentInput}
                  placeholder="Ton expérience..."
                  placeholderTextColor={Colors.textDim}
                  multiline
                  value={comment}
                  onChangeText={setComment}
                />
                <TouchableOpacity
                  testID="submit-review-btn"
                  style={[styles.submitBtn, submitting && { opacity: 0.6 }]}
                  onPress={submitReview}
                  disabled={submitting}
                >
                  {submitting ? <ActivityIndicator color={Colors.bg} /> : <Text style={styles.submitText}>Publier</Text>}
                </TouchableOpacity>
              </View>
            )}

            <Text style={styles.section}>Description</Text>
            <Text style={styles.description}>{plug.description}</Text>

            <View style={styles.reviewsHeader}>
              <Text style={styles.section}>Avis ({reviews.length})</Text>
            </View>

            {reviews.length === 0 ? (
              <Text style={styles.empty}>Aucun avis pour l'instant. Sois le premier !</Text>
            ) : (
              reviews.map((r) => (
                <View key={r.id} style={styles.reviewCard}>
                  <View style={styles.reviewTop}>
                    <View style={styles.avatarMini}>
                      <Text style={styles.avatarMiniText}>
                        {r.user_pseudo.slice(0, 2).toUpperCase()}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.reviewUser}>{r.user_pseudo}</Text>
                      <View style={styles.starsRow}>
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Ionicons
                            key={s}
                            name={s <= r.note ? "star" : "star-outline"}
                            size={12}
                            color={Colors.star}
                          />
                        ))}
                        <Text style={styles.reviewDate}>
                          {"  "}{new Date(r.date).toLocaleDateString("fr-FR")}
                        </Text>
                      </View>
                    </View>
                    {user && user.id !== r.user_id && (
                      <TouchableOpacity onPress={() => reportReview(r.id)} testID={`report-${r.id}`}>
                        <Ionicons name="flag-outline" size={16} color={Colors.textDim} />
                      </TouchableOpacity>
                    )}
                  </View>
                  <Text style={styles.reviewComment}>{r.commentaire}</Text>
                </View>
              ))
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  heroContainer: { height: 240, position: "relative" },
  hero: { width: "100%", height: "100%" },
  heroPlaceholder: { backgroundColor: Colors.surface, alignItems: "center", justifyContent: "center" },
  heroOverlay: {
    position: "absolute",
    inset: 0,
    backgroundColor: "rgba(0,0,0,0.2)",
  },
  backBtn: {
    position: "absolute",
    top: 12,
    left: 16,
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "rgba(0,0,0,0.6)",
    alignItems: "center",
    justifyContent: "center",
  },
  favBtn: {
    position: "absolute",
    top: 12,
    right: 16,
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "rgba(0,0,0,0.6)",
    alignItems: "center",
    justifyContent: "center",
  },
  body: { padding: 20 },
  tag: {
    alignSelf: "flex-start",
    backgroundColor: Colors.surface2,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    marginBottom: 8,
  },
  tagText: { color: Colors.accent, fontSize: 11, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5 },
  title: { color: Colors.text, fontSize: 26, fontWeight: "800", letterSpacing: -0.5 },
  address: { color: Colors.textMuted, fontSize: 14, marginTop: 4 },
  ratingBox: {
    flexDirection: "row",
    gap: 16,
    marginTop: 20,
    padding: 16,
    backgroundColor: Colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  ratingMainCol: { alignItems: "center", justifyContent: "center", paddingRight: 16, borderRightWidth: 1, borderRightColor: Colors.border, width: 90 },
  ratingBig: { color: Colors.text, fontSize: 36, fontWeight: "800" },
  starsRow: { flexDirection: "row", gap: 2 },
  ratingCount: { color: Colors.textDim, fontSize: 11, marginTop: 2 },
  criteriaCol: { flex: 1, gap: 6 },
  criteriaRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  critLabel: { color: Colors.textMuted, fontSize: 11, width: 56 },
  barBg: { flex: 1, height: 6, backgroundColor: Colors.surface2, borderRadius: 3, overflow: "hidden" },
  barFill: { height: "100%", backgroundColor: Colors.accent },
  critValue: { color: Colors.text, fontSize: 11, fontWeight: "600", width: 24, textAlign: "right" },
  actionsRow: { flexDirection: "row", gap: 10, marginTop: 16 },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    paddingVertical: 12,
  },
  actionBtnText: { color: Colors.text, fontWeight: "700" },
  actionBtnActive: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  actionPrimary: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  reviewForm: {
    marginTop: 16,
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  formTitle: { color: Colors.text, fontWeight: "700", marginBottom: 8 },
  starsInput: { flexDirection: "row", gap: 6, marginBottom: 12 },
  commentInput: {
    backgroundColor: Colors.surface2,
    borderRadius: 10,
    padding: 12,
    minHeight: 80,
    color: Colors.text,
    textAlignVertical: "top",
  },
  submitBtn: {
    marginTop: 12,
    backgroundColor: Colors.accent,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
  },
  submitText: { color: Colors.bg, fontWeight: "800" },
  section: { color: Colors.text, fontSize: 18, fontWeight: "700", marginTop: 24, marginBottom: 8 },
  description: { color: Colors.textMuted, fontSize: 14, lineHeight: 22 },
  reviewsHeader: { marginTop: 16 },
  empty: { color: Colors.textDim, marginTop: 12 },
  reviewCard: {
    backgroundColor: Colors.surface,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  reviewTop: { flexDirection: "row", gap: 12, alignItems: "center", marginBottom: 8 },
  avatarMini: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.surface2,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarMiniText: { color: Colors.accent, fontWeight: "700", fontSize: 12 },
  reviewUser: { color: Colors.text, fontWeight: "700", fontSize: 14 },
  reviewDate: { color: Colors.textDim, fontSize: 11 },
  reviewComment: { color: Colors.textMuted, fontSize: 13, lineHeight: 19 },
});
