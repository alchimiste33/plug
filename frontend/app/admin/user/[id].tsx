import React, { useState, useCallback } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator,
  Alert, TextInput, Modal,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter, useFocusEffect } from "expo-router";
import { api, Plug, Review, User } from "../../../lib/api";
import { Colors } from "../../../lib/colors";

type UserDetail = {
  user: User & { is_admin: boolean; banned: boolean };
  reviews: Review[];
  plugs_created: Plug[];
  favorites: Plug[];
  stats: { total_reviews: number; total_plugs_created: number; total_favorites: number; reported_reviews: number };
};

export default function AdminUserDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [data, setData] = useState<UserDetail | null>(null);
  const [loading, setLoading] = useState(true);

  // edit modal
  const [editOpen, setEditOpen] = useState(false);
  const [editPseudo, setEditPseudo] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editRep, setEditRep] = useState("");

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<UserDetail>(`/admin/users/${id}/detail`);
      setData(data);
      setEditPseudo(data.user.pseudo);
      setEditEmail(data.user.email);
      setEditRep(String(data.user.reputation));
    } catch {} finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(useCallback(() => { fetchData(); }, [fetchData]));

  const onSaveEdit = async () => {
    try {
      await api.put(`/admin/users/${id}`, {
        pseudo: editPseudo,
        email: editEmail,
        reputation: parseInt(editRep) || 0,
      });
      setEditOpen(false);
      await fetchData();
    } catch (e: any) {
      Alert.alert("Erreur", e?.response?.data?.detail || "Échec");
    }
  };

  const onResetPassword = () => {
    Alert.alert("Réinitialiser le mot de passe ?", "Un nouveau mot de passe temporaire sera généré.", [
      { text: "Annuler", style: "cancel" },
      {
        text: "Réinitialiser",
        onPress: async () => {
          try {
            const { data } = await api.post(`/admin/users/${id}/reset-password`);
            Alert.alert("Nouveau mot de passe", `${data.new_password}\n\nCommunique-le à l'utilisateur.`);
          } catch {}
        },
      },
    ]);
  };

  const onBan = () => {
    if (!data) return;
    if (data.user.is_admin) {
      Alert.alert("Impossible", "Un admin ne peut pas être banni");
      return;
    }
    Alert.alert(
      data.user.banned ? "Débannir ?" : "Bannir cet utilisateur ?",
      data.user.pseudo,
      [
        { text: "Annuler", style: "cancel" },
        {
          text: data.user.banned ? "Débannir" : "Bannir",
          style: "destructive",
          onPress: async () => {
            try {
              await api.post(`/admin/users/${id}/ban`);
              await fetchData();
            } catch {}
          },
        },
      ]
    );
  };

  const onPromote = () => {
    if (!data) return;
    Alert.alert(
      data.user.is_admin ? "Rétrograder ?" : "Promouvoir admin ?",
      `${data.user.pseudo} ${data.user.is_admin ? "perdra" : "obtiendra"} les droits admin`,
      [
        { text: "Annuler", style: "cancel" },
        {
          text: data.user.is_admin ? "Rétrograder" : "Promouvoir",
          onPress: async () => {
            try {
              await api.post(`/admin/users/${id}/promote`);
              await fetchData();
            } catch {}
          },
        },
      ]
    );
  };

  const onDelete = () => {
    if (!data) return;
    if (data.user.is_admin) {
      Alert.alert("Impossible", "Un admin ne peut pas être supprimé");
      return;
    }
    Alert.alert("Supprimer définitivement ?", `${data.user.pseudo} et tous ses avis seront effacés.`, [
      { text: "Annuler", style: "cancel" },
      {
        text: "Supprimer", style: "destructive",
        onPress: async () => {
          try {
            await api.delete(`/admin/users/${id}`);
            router.back();
          } catch {}
        },
      },
    ]);
  };

  if (loading || !data) {
    return (
      <View style={{ flex: 1, backgroundColor: Colors.bg, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={Colors.accent} size="large" />
      </View>
    );
  }

  const u = data.user;

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="chevron-back" size={22} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Profil utilisateur</Text>
        <TouchableOpacity onPress={() => setEditOpen(true)} style={styles.iconBtn} testID="edit-user-btn">
          <Ionicons name="create" size={18} color={Colors.text} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 60 }}>
        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{u.pseudo.slice(0, 2).toUpperCase()}</Text>
          </View>
          <View style={styles.tagsRow}>
            {u.is_admin && (
              <View style={styles.tagAdmin}>
                <Ionicons name="shield-checkmark" size={11} color={Colors.bg} />
                <Text style={styles.tagAdminText}>ADMIN</Text>
              </View>
            )}
            {u.banned && (
              <View style={styles.tagBan}>
                <Text style={styles.tagBanText}>BANNI</Text>
              </View>
            )}
          </View>
          <Text style={styles.pseudo}>{u.pseudo}</Text>
          <Text style={styles.email}>{u.email}</Text>
          <Text style={styles.idText}>ID: {u.id.slice(0, 13)}...</Text>
          <Text style={styles.dateText}>Inscrit le {new Date(u.created_at).toLocaleDateString("fr-FR")}</Text>

          <View style={styles.miniStats}>
            <View style={styles.miniStat}>
              <Text style={styles.miniNum}>{data.stats.total_reviews}</Text>
              <Text style={styles.miniLabel}>Avis</Text>
            </View>
            <View style={styles.miniStat}>
              <Text style={styles.miniNum}>{data.stats.total_plugs_created}</Text>
              <Text style={styles.miniLabel}>Plugs créés</Text>
            </View>
            <View style={styles.miniStat}>
              <Text style={styles.miniNum}>{data.stats.total_favorites}</Text>
              <Text style={styles.miniLabel}>Favoris</Text>
            </View>
            <View style={styles.miniStat}>
              <Text style={[styles.miniNum, { color: Colors.accent }]}>{u.reputation}</Text>
              <Text style={styles.miniLabel}>Réputation</Text>
            </View>
          </View>
        </View>

        <View style={styles.actions}>
          <TouchableOpacity testID="action-ban" style={styles.actBtn} onPress={onBan}>
            <Ionicons name={u.banned ? "checkmark-circle" : "ban"} size={16} color={Colors.text} />
            <Text style={styles.actText}>{u.banned ? "Débannir" : "Bannir"}</Text>
          </TouchableOpacity>
          <TouchableOpacity testID="action-promote" style={styles.actBtn} onPress={onPromote}>
            <Ionicons name="shield-checkmark" size={16} color={u.is_admin ? Colors.accent : Colors.text} />
            <Text style={styles.actText}>{u.is_admin ? "Rétrograder" : "Admin"}</Text>
          </TouchableOpacity>
          <TouchableOpacity testID="action-reset" style={styles.actBtn} onPress={onResetPassword}>
            <Ionicons name="key" size={16} color={Colors.text} />
            <Text style={styles.actText}>Mot de passe</Text>
          </TouchableOpacity>
          <TouchableOpacity testID="action-delete" style={[styles.actBtn, styles.actDanger]} onPress={onDelete}>
            <Ionicons name="trash" size={16} color={Colors.error} />
            <Text style={styles.actText}>Supprimer</Text>
          </TouchableOpacity>
        </View>

        {data.stats.reported_reviews > 0 && (
          <View style={styles.warnBox}>
            <Ionicons name="warning" size={16} color={Colors.error} />
            <Text style={styles.warnText}>
              Cet utilisateur a {data.stats.reported_reviews} avis signalé(s)
            </Text>
          </View>
        )}

        <Text style={styles.section}>Avis de l'utilisateur ({data.reviews.length})</Text>
        {data.reviews.length === 0 ? (
          <Text style={styles.empty}>Aucun avis</Text>
        ) : (
          data.reviews.map((r) => (
            <TouchableOpacity
              key={r.id}
              style={[styles.reviewItem, r.reported && styles.reviewReported]}
              onPress={() => router.push(`/plug/${r.plug_id}` as any)}
            >
              <View style={styles.reviewHead}>
                <View style={styles.stars}>
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Ionicons key={s} name={s <= r.note ? "star" : "star-outline"} size={12} color={Colors.star} />
                  ))}
                </View>
                <Text style={styles.reviewDate}>{new Date(r.date).toLocaleDateString("fr-FR")}</Text>
                {r.reported && <Ionicons name="flag" size={12} color={Colors.error} />}
              </View>
              <Text style={styles.reviewComment} numberOfLines={2}>{r.commentaire}</Text>
            </TouchableOpacity>
          ))
        )}

        {data.plugs_created.length > 0 && (
          <>
            <Text style={styles.section}>Plugs créés ({data.plugs_created.length})</Text>
            {data.plugs_created.map((p) => (
              <TouchableOpacity
                key={p.id}
                style={styles.plugItem}
                onPress={() => router.push(`/plug/${p.id}` as any)}
              >
                <Text style={styles.plugName}>{p.nom}</Text>
                <Text style={styles.plugMeta}>{p.categorie} · ⭐ {p.note_moyenne.toFixed(1)} · {p.nb_avis} avis</Text>
              </TouchableOpacity>
            ))}
          </>
        )}
      </ScrollView>

      <Modal visible={editOpen} transparent animationType="slide" onRequestClose={() => setEditOpen(false)}>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Modifier l'utilisateur</Text>
            <Text style={styles.label}>PSEUDO</Text>
            <TextInput
              style={styles.input}
              value={editPseudo}
              onChangeText={setEditPseudo}
              autoCapitalize="none"
              placeholderTextColor={Colors.textDim}
            />
            <Text style={styles.label}>EMAIL</Text>
            <TextInput
              style={styles.input}
              value={editEmail}
              onChangeText={setEditEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholderTextColor={Colors.textDim}
            />
            <Text style={styles.label}>RÉPUTATION</Text>
            <TextInput
              style={styles.input}
              value={editRep}
              onChangeText={setEditRep}
              keyboardType="numeric"
              placeholderTextColor={Colors.textDim}
            />
            <View style={{ flexDirection: "row", gap: 10, marginTop: 16 }}>
              <TouchableOpacity style={[styles.modalBtn, styles.modalCancel]} onPress={() => setEditOpen(false)}>
                <Text style={styles.modalCancelText}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalBtn, styles.modalSave]} onPress={onSaveEdit} testID="save-user-edit">
                <Text style={styles.modalSaveText}>Enregistrer</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
  profileCard: {
    backgroundColor: Colors.surface, borderRadius: 20, padding: 20,
    alignItems: "center", borderWidth: 1, borderColor: Colors.border,
  },
  avatar: { width: 80, height: 80, borderRadius: 40, backgroundColor: Colors.accent, alignItems: "center", justifyContent: "center" },
  avatarText: { color: Colors.bg, fontWeight: "800", fontSize: 28 },
  tagsRow: { flexDirection: "row", gap: 6, marginTop: 10 },
  tagAdmin: { flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: Colors.accent, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  tagAdminText: { color: Colors.bg, fontSize: 9, fontWeight: "800" },
  tagBan: { backgroundColor: Colors.error, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  tagBanText: { color: Colors.text, fontSize: 9, fontWeight: "800" },
  pseudo: { color: Colors.text, fontSize: 22, fontWeight: "800", marginTop: 6 },
  email: { color: Colors.textMuted, fontSize: 13, marginTop: 2 },
  idText: { color: Colors.textDim, fontSize: 10, marginTop: 4 },
  dateText: { color: Colors.textDim, fontSize: 11, marginTop: 4 },
  miniStats: { flexDirection: "row", marginTop: 16, width: "100%", borderTopWidth: 1, borderTopColor: Colors.border, paddingTop: 14 },
  miniStat: { flex: 1, alignItems: "center" },
  miniNum: { color: Colors.text, fontWeight: "800", fontSize: 18 },
  miniLabel: { color: Colors.textDim, fontSize: 10, marginTop: 2 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 14 },
  actBtn: {
    flex: 1, minWidth: "47%",
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
    backgroundColor: Colors.surface, borderRadius: 10, paddingVertical: 12,
    borderWidth: 1, borderColor: Colors.border,
  },
  actDanger: { backgroundColor: `${Colors.error}22`, borderColor: Colors.error },
  actText: { color: Colors.text, fontWeight: "600", fontSize: 12 },
  warnBox: {
    flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: `${Colors.error}22`, borderRadius: 10, padding: 12, marginTop: 14,
    borderWidth: 1, borderColor: Colors.error,
  },
  warnText: { color: Colors.error, fontSize: 12, flex: 1 },
  section: { color: Colors.text, fontSize: 16, fontWeight: "800", marginTop: 24, marginBottom: 10 },
  empty: { color: Colors.textDim },
  reviewItem: {
    backgroundColor: Colors.surface, borderRadius: 12, padding: 12,
    borderWidth: 1, borderColor: Colors.border, marginBottom: 8,
  },
  reviewReported: { borderColor: Colors.error },
  reviewHead: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 4 },
  stars: { flexDirection: "row", gap: 1 },
  reviewDate: { color: Colors.textDim, fontSize: 10, flex: 1 },
  reviewComment: { color: Colors.textMuted, fontSize: 12 },
  plugItem: {
    backgroundColor: Colors.surface, borderRadius: 12, padding: 12,
    borderWidth: 1, borderColor: Colors.border, marginBottom: 8,
  },
  plugName: { color: Colors.text, fontWeight: "700", fontSize: 13 },
  plugMeta: { color: Colors.textMuted, fontSize: 11, marginTop: 2 },
  modalBg: { flex: 1, backgroundColor: "rgba(0,0,0,0.7)", justifyContent: "flex-end" },
  modalCard: {
    backgroundColor: Colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 20, paddingBottom: 36, borderTopWidth: 1, borderColor: Colors.border,
  },
  modalTitle: { color: Colors.text, fontSize: 18, fontWeight: "800", marginBottom: 12 },
  label: { color: Colors.textDim, fontSize: 11, letterSpacing: 1.2, fontWeight: "600", marginBottom: 6, marginTop: 10 },
  input: {
    backgroundColor: Colors.surface2, color: Colors.text,
    borderRadius: 10, paddingHorizontal: 12, paddingVertical: 12, fontSize: 14,
  },
  modalBtn: { flex: 1, paddingVertical: 14, borderRadius: 12, alignItems: "center" },
  modalCancel: { backgroundColor: Colors.surface2 },
  modalCancelText: { color: Colors.text, fontWeight: "700" },
  modalSave: { backgroundColor: Colors.accent },
  modalSaveText: { color: Colors.bg, fontWeight: "800" },
});
