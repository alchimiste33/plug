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

type DeviceInfo = {
  last_login_at: string | null;
  last_login_ip: string | null;
  last_os: string | null;
  last_os_version: string | null;
  last_device_model: string | null;
  last_app_version: string | null;
  created_ip: string | null;
  token_version: number;
};

type LoginEntry = {
  id: string; user_id: string; event: string; ip: string;
  os: string | null; os_version: string | null; device_model: string | null;
  app_version: string | null; date: string;
};

type ActionEntry = {
  id: string; user_id: string; action_type: string; target_id?: string | null;
  detail?: string | null; ip?: string; date: string;
};

type UserMsg = {
  id: string; title: string; body: string; severity: string; date: string; read: boolean;
};

type Presence = {
  user_id: string; user_pseudo: string; last_seen_at: string;
  last_lat: number | null; last_lng: number | null; last_ip: string | null;
};

type UserDetail = {
  user: User & { is_admin: boolean; banned: boolean };
  device_info: DeviceInfo;
  reviews: Review[];
  plugs_created: Plug[];
  favorites: Plug[];
  login_history: LoginEntry[];
  action_log: ActionEntry[];
  messages: UserMsg[];
  presence: Presence | null;
  stats: { total_reviews: number; total_plugs_created: number; total_favorites: number; reported_reviews: number; total_logins: number; total_actions: number };
};

type Tab = "info" | "device" | "logins" | "actions" | "content";

export default function AdminUserDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [data, setData] = useState<UserDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>("info");

  // edit modal
  const [editOpen, setEditOpen] = useState(false);
  const [editPseudo, setEditPseudo] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editRep, setEditRep] = useState("");

  // message modal
  const [msgOpen, setMsgOpen] = useState(false);
  const [msgTitle, setMsgTitle] = useState("");
  const [msgBody, setMsgBody] = useState("");
  const [msgSeverity, setMsgSeverity] = useState<"info" | "warning" | "critical">("warning");

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<UserDetail>(`/admin/users/${id}/detail`);
      setData(data);
      setEditPseudo(data.user.pseudo);
      setEditEmail(data.user.email);
      setEditPhone(data.user.phone || "");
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
        phone: editPhone,
        reputation: parseInt(editRep) || 0,
      });
      setEditOpen(false);
      await fetchData();
    } catch (e: any) {
      Alert.alert("Erreur", e?.response?.data?.detail || "Échec");
    }
  };

  const onSendMsg = async () => {
    if (!msgTitle.trim() || !msgBody.trim()) {
      Alert.alert("Erreur", "Titre et message obligatoires");
      return;
    }
    try {
      await api.post(`/admin/users/${id}/message`, {
        title: msgTitle.trim(),
        body: msgBody.trim(),
        severity: msgSeverity,
      });
      setMsgOpen(false);
      setMsgTitle("");
      setMsgBody("");
      Alert.alert("Envoyé", "Le message a été envoyé à l'utilisateur");
      await fetchData();
    } catch (e: any) {
      Alert.alert("Erreur", e?.response?.data?.detail || "Échec");
    }
  };

  const onResetPassword = () => {
    Alert.alert("Réinitialiser le mot de passe ?", "Un nouveau mot de passe temporaire sera généré et toutes les sessions seront invalidées.", [
      { text: "Annuler", style: "cancel" },
      {
        text: "Réinitialiser",
        onPress: async () => {
          try {
            const { data } = await api.post(`/admin/users/${id}/reset-password`);
            Alert.alert("Nouveau mot de passe", `${data.new_password}\n\nCommunique-le à l'utilisateur.`);
            await fetchData();
          } catch {}
        },
      },
    ]);
  };

  const onForceLogout = () => {
    Alert.alert("Forcer la déconnexion ?", "L'utilisateur devra se reconnecter sur tous ses appareils.", [
      { text: "Annuler", style: "cancel" },
      {
        text: "Forcer", style: "destructive",
        onPress: async () => {
          try {
            await api.post(`/admin/users/${id}/force-logout`);
            Alert.alert("OK", "Sessions actives révoquées");
            await fetchData();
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

  const onDelete = () => {
    if (!data) return;
    if (data.user.is_admin) {
      Alert.alert("Impossible", "Un admin ne peut pas être supprimé");
      return;
    }
    Alert.alert("Supprimer définitivement ?", `${data.user.pseudo} et toutes ses données seront effacées (RGPD).`, [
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
  const dev = data.device_info;
  const online = !!data.presence && (Date.now() - new Date(data.presence.last_seen_at).getTime() < 5 * 60 * 1000);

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

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60 }}>
        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{u.pseudo.slice(0, 2).toUpperCase()}</Text>
            {online && <View style={styles.onlineBadge} />}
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
            {online && (
              <View style={styles.tagOnline}>
                <Text style={styles.tagOnlineText}>EN LIGNE</Text>
              </View>
            )}
            {!u.consent_given && (
              <View style={styles.tagNoConsent}>
                <Text style={styles.tagNoConsentText}>SANS CONSENT.</Text>
              </View>
            )}
          </View>
          <Text style={styles.pseudo}>{u.pseudo}</Text>
          <Text style={styles.email}>{u.email}</Text>
          {u.phone && <Text style={styles.email}>📞 {u.phone}</Text>}
          <Text style={styles.idText}>ID: {u.id.slice(0, 13)}...</Text>
          <Text style={styles.dateText}>Inscrit le {new Date(u.created_at).toLocaleDateString("fr-FR")}</Text>
        </View>

        {/* Actions row */}
        <View style={styles.actions}>
          <TouchableOpacity testID="action-ban" style={styles.actBtn} onPress={onBan}>
            <Ionicons name={u.banned ? "checkmark-circle" : "ban"} size={16} color={Colors.text} />
            <Text style={styles.actText}>{u.banned ? "Débannir" : "Bannir"}</Text>
          </TouchableOpacity>
          <TouchableOpacity testID="action-message" style={styles.actBtn} onPress={() => setMsgOpen(true)}>
            <Ionicons name="mail" size={16} color={Colors.text} />
            <Text style={styles.actText}>Message</Text>
          </TouchableOpacity>
          <TouchableOpacity testID="action-force-logout" style={styles.actBtn} onPress={onForceLogout}>
            <Ionicons name="log-out" size={16} color={Colors.text} />
            <Text style={styles.actText}>Déconnecter</Text>
          </TouchableOpacity>
          <TouchableOpacity testID="action-reset" style={styles.actBtn} onPress={onResetPassword}>
            <Ionicons name="key" size={16} color={Colors.text} />
            <Text style={styles.actText}>Reset MDP</Text>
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
              {data.stats.reported_reviews} avis signalé(s)
            </Text>
          </View>
        )}

        {/* Tabs */}
        <View style={styles.tabBar}>
          {([
            { id: "info", label: "Vue", icon: "stats-chart" },
            { id: "device", label: "Appareil", icon: "phone-portrait" },
            { id: "logins", label: "Connexions", icon: "globe" },
            { id: "actions", label: "Activité", icon: "pulse" },
            { id: "content", label: "Contenus", icon: "documents" },
          ] as { id: Tab; label: string; icon: string }[]).map((t) => (
            <TouchableOpacity
              key={t.id}
              testID={`tab-${t.id}`}
              style={[styles.tab, tab === t.id && styles.tabActive]}
              onPress={() => setTab(t.id)}
            >
              <Ionicons name={t.icon as any} size={14} color={tab === t.id ? Colors.bg : Colors.text} />
              <Text style={[styles.tabText, tab === t.id && styles.tabTextActive]}>{t.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Tab content */}
        {tab === "info" && (
          <View style={styles.block}>
            <Row label="Réputation" value={String(u.reputation)} />
            <Row label="Avis postés" value={String(data.stats.total_reviews)} />
            <Row label="Plugs créés" value={String(data.stats.total_plugs_created)} />
            <Row label="Favoris" value={String(data.stats.total_favorites)} />
            <Row label="Connexions enregistrées" value={String(data.stats.total_logins)} />
            <Row label="Actions enregistrées" value={String(data.stats.total_actions)} />
            <Row label="Consentement RGPD" value={u.consent_given ? `✓ v${u.consent_version} (${u.consent_at ? new Date(u.consent_at).toLocaleDateString("fr-FR") : "?"})` : "✗ Non donné"} />
            <Row label="Statut" value={u.banned ? "🚫 Banni" : "✓ Actif"} />
          </View>
        )}

        {tab === "device" && (
          <View style={styles.block}>
            <Row label="Dernière connexion" value={dev.last_login_at ? new Date(dev.last_login_at).toLocaleString("fr-FR") : "—"} />
            <Row label="IP de connexion" value={dev.last_login_ip || "—"} />
            <Row label="OS" value={`${dev.last_os || "—"} ${dev.last_os_version || ""}`} />
            <Row label="Appareil" value={dev.last_device_model || "—"} />
            <Row label="Version app" value={dev.last_app_version || "—"} />
            <Row label="IP d'inscription" value={dev.created_ip || "—"} />
            <Row label="Token version" value={String(dev.token_version)} />
            {data.presence && (
              <>
                <Row label="Position dernière vue" value={data.presence.last_lat !== null ? `${data.presence.last_lat?.toFixed(4)}, ${data.presence.last_lng?.toFixed(4)}` : "—"} />
                <Row label="Vu il y a" value={`${Math.floor((Date.now() - new Date(data.presence.last_seen_at).getTime()) / 1000)}s`} />
              </>
            )}
          </View>
        )}

        {tab === "logins" && (
          <View style={styles.block}>
            {data.login_history.length === 0 ? (
              <Text style={styles.empty}>Aucune connexion enregistrée</Text>
            ) : (
              data.login_history.map((l) => (
                <View key={l.id} style={styles.histRow}>
                  <View style={[styles.eventPill, l.event === "register" ? { backgroundColor: `${Colors.accent}22` } : { backgroundColor: Colors.surface2 }]}>
                    <Text style={styles.eventText}>{l.event.toUpperCase()}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.histDate}>{new Date(l.date).toLocaleString("fr-FR")}</Text>
                    <Text style={styles.histMeta}>IP {l.ip} · {l.os || "?"} {l.os_version || ""} · v{l.app_version || "?"}</Text>
                    {l.device_model && <Text style={styles.histMeta}>{l.device_model}</Text>}
                  </View>
                </View>
              ))
            )}
          </View>
        )}

        {tab === "actions" && (
          <View style={styles.block}>
            {data.action_log.length === 0 ? (
              <Text style={styles.empty}>Aucune action enregistrée</Text>
            ) : (
              data.action_log.map((a) => (
                <View key={a.id} style={styles.histRow}>
                  <View style={styles.eventPill}>
                    <Text style={styles.eventText}>{a.action_type}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.histDate}>{new Date(a.date).toLocaleString("fr-FR")}</Text>
                    {a.detail && <Text style={styles.histMeta}>{a.detail}</Text>}
                    {a.target_id && <Text style={styles.histMeta}>cible: {a.target_id.slice(0, 16)}...</Text>}
                  </View>
                </View>
              ))
            )}
          </View>
        )}

        {tab === "content" && (
          <>
            <Text style={styles.section}>Avis ({data.reviews.length})</Text>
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

            {data.messages.length > 0 && (
              <>
                <Text style={styles.section}>Messages reçus ({data.messages.length})</Text>
                {data.messages.map((m) => (
                  <View key={m.id} style={styles.plugItem}>
                    <Text style={styles.plugName}>{m.title}</Text>
                    <Text style={styles.plugMeta}>{m.severity} · {new Date(m.date).toLocaleString("fr-FR")} · {m.read ? "lu" : "non lu"}</Text>
                    <Text style={[styles.reviewComment, { marginTop: 4 }]}>{m.body}</Text>
                  </View>
                ))}
              </>
            )}
          </>
        )}
      </ScrollView>

      {/* Edit modal */}
      <Modal visible={editOpen} transparent animationType="slide" onRequestClose={() => setEditOpen(false)}>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Modifier l'utilisateur</Text>
            <Text style={styles.label}>PSEUDO</Text>
            <TextInput style={styles.input} value={editPseudo} onChangeText={setEditPseudo} autoCapitalize="none" />
            <Text style={styles.label}>EMAIL</Text>
            <TextInput style={styles.input} value={editEmail} onChangeText={setEditEmail} autoCapitalize="none" keyboardType="email-address" />
            <Text style={styles.label}>TÉLÉPHONE</Text>
            <TextInput style={styles.input} value={editPhone} onChangeText={setEditPhone} keyboardType="phone-pad" />
            <Text style={styles.label}>RÉPUTATION</Text>
            <TextInput style={styles.input} value={editRep} onChangeText={setEditRep} keyboardType="numeric" />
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

      {/* Send message modal */}
      <Modal visible={msgOpen} transparent animationType="slide" onRequestClose={() => setMsgOpen(false)}>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Envoyer un message</Text>
            <Text style={styles.label}>SÉVÉRITÉ</Text>
            <View style={styles.sevRow}>
              {(["info", "warning", "critical"] as const).map((s) => (
                <TouchableOpacity
                  key={s}
                  testID={`sev-${s}`}
                  style={[styles.sevChip, msgSeverity === s && styles.sevChipActive]}
                  onPress={() => setMsgSeverity(s)}
                >
                  <Text style={[styles.sevChipText, msgSeverity === s && { color: Colors.bg }]}>{s.toUpperCase()}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.label}>TITRE</Text>
            <TextInput style={styles.input} value={msgTitle} onChangeText={setMsgTitle} placeholder="Ex: Avertissement" placeholderTextColor={Colors.textDim} />
            <Text style={styles.label}>MESSAGE</Text>
            <TextInput
              style={[styles.input, { height: 100, textAlignVertical: "top" }]}
              value={msgBody}
              onChangeText={setMsgBody}
              multiline
              placeholder="Explique la raison..."
              placeholderTextColor={Colors.textDim}
            />
            <View style={{ flexDirection: "row", gap: 10, marginTop: 16 }}>
              <TouchableOpacity style={[styles.modalBtn, styles.modalCancel]} onPress={() => setMsgOpen(false)}>
                <Text style={styles.modalCancelText}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalBtn, styles.modalSave]} onPress={onSendMsg} testID="send-message-btn">
                <Text style={styles.modalSaveText}>Envoyer</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.kv}>
      <Text style={styles.kvLabel}>{label}</Text>
      <Text style={styles.kvValue}>{value}</Text>
    </View>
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
  avatar: { width: 76, height: 76, borderRadius: 38, backgroundColor: Colors.accent, alignItems: "center", justifyContent: "center" },
  avatarText: { color: Colors.bg, fontWeight: "800", fontSize: 26 },
  onlineBadge: {
    position: "absolute", bottom: 0, right: 0,
    width: 20, height: 20, borderRadius: 10,
    backgroundColor: "#22D3EE", borderWidth: 3, borderColor: Colors.surface,
  },
  tagsRow: { flexDirection: "row", gap: 6, marginTop: 10, flexWrap: "wrap", justifyContent: "center" },
  tagAdmin: { flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: Colors.accent, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  tagAdminText: { color: Colors.bg, fontSize: 9, fontWeight: "800" },
  tagBan: { backgroundColor: Colors.error, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  tagBanText: { color: Colors.text, fontSize: 9, fontWeight: "800" },
  tagOnline: { backgroundColor: "#22D3EE", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  tagOnlineText: { color: Colors.bg, fontSize: 9, fontWeight: "800" },
  tagNoConsent: { backgroundColor: "#F59E0B", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  tagNoConsentText: { color: Colors.bg, fontSize: 9, fontWeight: "800" },
  pseudo: { color: Colors.text, fontSize: 20, fontWeight: "800", marginTop: 8 },
  email: { color: Colors.textMuted, fontSize: 12, marginTop: 2 },
  idText: { color: Colors.textDim, fontSize: 10, marginTop: 4 },
  dateText: { color: Colors.textDim, fontSize: 11, marginTop: 4 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 14 },
  actBtn: {
    flex: 1, minWidth: "30%",
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4,
    backgroundColor: Colors.surface, borderRadius: 10, paddingVertical: 10,
    borderWidth: 1, borderColor: Colors.border,
  },
  actDanger: { backgroundColor: `${Colors.error}22`, borderColor: Colors.error },
  actText: { color: Colors.text, fontWeight: "600", fontSize: 11 },
  warnBox: {
    flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: `${Colors.error}22`, borderRadius: 10, padding: 10, marginTop: 14,
    borderWidth: 1, borderColor: Colors.error,
  },
  warnText: { color: Colors.error, fontSize: 12, flex: 1 },
  tabBar: { flexDirection: "row", marginTop: 18, gap: 6, flexWrap: "wrap" },
  tab: {
    flexDirection: "row", alignItems: "center", gap: 4,
    backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border,
    paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10,
  },
  tabActive: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  tabText: { color: Colors.text, fontSize: 11, fontWeight: "700" },
  tabTextActive: { color: Colors.bg },
  block: {
    backgroundColor: Colors.surface, borderRadius: 14, padding: 14,
    borderWidth: 1, borderColor: Colors.border, marginTop: 12,
  },
  kv: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: Colors.border },
  kvLabel: { color: Colors.textDim, fontSize: 12, flex: 1 },
  kvValue: { color: Colors.text, fontSize: 12, fontWeight: "600", textAlign: "right", maxWidth: "60%" },
  histRow: { flexDirection: "row", gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: Colors.border, alignItems: "flex-start" },
  eventPill: {
    backgroundColor: Colors.surface2, paddingHorizontal: 6, paddingVertical: 3, borderRadius: 6,
    minWidth: 60, alignItems: "center",
  },
  eventText: { color: Colors.text, fontSize: 9, fontWeight: "800" },
  histDate: { color: Colors.text, fontSize: 12, fontWeight: "600" },
  histMeta: { color: Colors.textMuted, fontSize: 11, marginTop: 2 },
  section: { color: Colors.text, fontSize: 15, fontWeight: "800", marginTop: 20, marginBottom: 10 },
  empty: { color: Colors.textDim, fontSize: 12, textAlign: "center", paddingVertical: 12 },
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
  sevRow: { flexDirection: "row", gap: 6 },
  sevChip: {
    paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8,
    backgroundColor: Colors.surface2,
  },
  sevChipActive: { backgroundColor: Colors.accent },
  sevChipText: { color: Colors.text, fontSize: 10, fontWeight: "800" },
  modalBtn: { flex: 1, paddingVertical: 14, borderRadius: 12, alignItems: "center" },
  modalCancel: { backgroundColor: Colors.surface2 },
  modalCancelText: { color: Colors.text, fontWeight: "700" },
  modalSave: { backgroundColor: Colors.accent },
  modalSaveText: { color: Colors.bg, fontWeight: "800" },
});
