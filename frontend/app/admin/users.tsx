import React, { useState, useCallback } from "react";
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, Alert, TextInput,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter, useFocusEffect } from "expo-router";
import { api, User } from "../../lib/api";
import { Colors } from "../../lib/colors";

type AdminUser = User & { is_admin: boolean; banned: boolean };

export default function AdminUsers() {
  const router = useRouter();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<AdminUser[]>("/admin/users", { params: q ? { q } : {} });
      setUsers(data);
    } finally {
      setLoading(false);
    }
  }, [q]);

  useFocusEffect(useCallback(() => { fetchUsers(); }, [fetchUsers]));

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="chevron-back" size={22} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Utilisateurs ({users.length})</Text>
        <View style={styles.iconBtn} />
      </View>

      <View style={styles.searchBox}>
        <Ionicons name="search" size={16} color={Colors.textDim} />
        <TextInput
          testID="users-search"
          style={styles.searchInput}
          placeholder="Pseudo ou email..."
          placeholderTextColor={Colors.textDim}
          value={q}
          onChangeText={setQ}
          autoCapitalize="none"
        />
      </View>

      {loading ? (
        <ActivityIndicator color={Colors.accent} style={{ marginTop: 24 }} />
      ) : (
        <FlatList
          data={users}
          keyExtractor={(it) => it.id}
          contentContainerStyle={{ padding: 20, paddingBottom: 60 }}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          renderItem={({ item }) => (
            <TouchableOpacity
              testID={`user-${item.id}`}
              style={[styles.card, item.banned && styles.cardBanned]}
              onPress={() => router.push(`/admin/user/${item.id}` as any)}
            >
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{item.pseudo.slice(0, 2).toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <View style={styles.nameRow}>
                  <Text style={styles.pseudo}>{item.pseudo}</Text>
                  {item.is_admin && (
                    <View style={styles.adminPill}>
                      <Text style={styles.adminPillText}>ADMIN</Text>
                    </View>
                  )}
                  {item.banned && (
                    <View style={styles.banPill}>
                      <Text style={styles.banPillText}>BANNI</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.email}>{item.email}</Text>
                <Text style={styles.rep}>Réputation: {item.reputation}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={Colors.textDim} />
            </TouchableOpacity>
          )}
          ListEmptyComponent={() => <Text style={styles.empty}>Aucun utilisateur</Text>}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 16, paddingVertical: 12,
  },
  title: { color: Colors.text, fontSize: 18, fontWeight: "800" },
  iconBtn: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border,
    alignItems: "center", justifyContent: "center",
  },
  searchBox: {
    marginHorizontal: 20, marginBottom: 6,
    flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: Colors.surface, borderRadius: 12, paddingHorizontal: 12,
    borderWidth: 1, borderColor: Colors.border,
  },
  searchInput: { flex: 1, color: Colors.text, paddingVertical: 10, fontSize: 14 },
  card: {
    flexDirection: "row", alignItems: "center", gap: 12,
    backgroundColor: Colors.surface, borderRadius: 14, padding: 12,
    borderWidth: 1, borderColor: Colors.border,
  },
  cardBanned: { opacity: 0.6, borderColor: Colors.error },
  avatar: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: Colors.accent,
    alignItems: "center", justifyContent: "center",
  },
  avatarText: { color: Colors.bg, fontWeight: "800" },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
  pseudo: { color: Colors.text, fontWeight: "700", fontSize: 14 },
  adminPill: { backgroundColor: Colors.accent, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  adminPillText: { color: Colors.bg, fontSize: 9, fontWeight: "800" },
  banPill: { backgroundColor: Colors.error, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  banPillText: { color: Colors.text, fontSize: 9, fontWeight: "800" },
  email: { color: Colors.textMuted, fontSize: 11, marginTop: 2 },
  rep: { color: Colors.textDim, fontSize: 10, marginTop: 2 },
  empty: { color: Colors.textDim, textAlign: "center", marginTop: 32 },
});

  useFocusEffect(useCallback(() => { fetchUsers(); }, [fetchUsers]));

  const onBan = (u: AdminUser) => {
    if (u.is_admin) {
      Alert.alert("Impossible", "On ne peut pas bannir un admin");
      return;
    }
    Alert.alert(
      u.banned ? "Débannir ?" : "Bannir cet utilisateur ?",
      u.pseudo,
      [
        { text: "Annuler", style: "cancel" },
        {
          text: u.banned ? "Débannir" : "Bannir",
          style: "destructive",
          onPress: async () => {
            try {
              await api.post(`/admin/users/${u.id}/ban`);
              await fetchUsers();
            } catch {}
          },
        },
      ]
    );
  };

  const onPromote = (u: AdminUser) => {
    Alert.alert(
      u.is_admin ? "Rétrograder ?" : "Promouvoir admin ?",
      `${u.pseudo} ${u.is_admin ? "perdra" : "obtiendra"} les droits admin`,
      [
        { text: "Annuler", style: "cancel" },
        {
          text: u.is_admin ? "Rétrograder" : "Promouvoir",
          onPress: async () => {
            try {
              await api.post(`/admin/users/${u.id}/promote`);
              await fetchUsers();
            } catch {}
          },
        },
      ]
    );
  };

  const onDelete = (u: AdminUser) => {
    if (u.is_admin) {
      Alert.alert("Impossible", "On ne peut pas supprimer un admin");
      return;
    }
    Alert.alert(
      "Supprimer cet utilisateur ?",
      `${u.pseudo} et tous ses avis seront supprimés.`,
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Supprimer", style: "destructive",
          onPress: async () => {
            try {
              await api.delete(`/admin/users/${u.id}`);
              await fetchUsers();
            } catch {}
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="chevron-back" size={22} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Utilisateurs ({users.length})</Text>
        <View style={styles.iconBtn} />
      </View>

      {loading ? (
        <ActivityIndicator color={Colors.accent} style={{ marginTop: 24 }} />
      ) : (
        <FlatList
          data={users}
          keyExtractor={(it) => it.id}
          contentContainerStyle={{ padding: 20, paddingBottom: 60 }}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          renderItem={({ item }) => (
            <View style={[styles.card, item.banned && styles.cardBanned]}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{item.pseudo.slice(0, 2).toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <View style={styles.nameRow}>
                  <Text style={styles.pseudo}>{item.pseudo}</Text>
                  {item.is_admin && (
                    <View style={styles.adminPill}>
                      <Text style={styles.adminPillText}>ADMIN</Text>
                    </View>
                  )}
                  {item.banned && (
                    <View style={styles.banPill}>
                      <Text style={styles.banPillText}>BANNI</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.email}>{item.email}</Text>
                <Text style={styles.rep}>Réputation: {item.reputation}</Text>
              </View>
              <View style={styles.actionsCol}>
                <TouchableOpacity
                  testID={`ban-${item.id}`}
                  style={[styles.smallBtn, item.banned && styles.smallBtnDanger]}
                  onPress={() => onBan(item)}
                >
                  <Ionicons name={item.banned ? "checkmark-circle" : "ban"} size={14} color={Colors.text} />
                </TouchableOpacity>
                <TouchableOpacity
                  testID={`promote-${item.id}`}
                  style={styles.smallBtn}
                  onPress={() => onPromote(item)}
                >
                  <Ionicons name="shield-checkmark" size={14} color={item.is_admin ? Colors.accent : Colors.text} />
                </TouchableOpacity>
                <TouchableOpacity
                  testID={`del-user-${item.id}`}
                  style={[styles.smallBtn, styles.smallBtnDanger]}
                  onPress={() => onDelete(item)}
                >
                  <Ionicons name="trash" size={14} color={Colors.error} />
                </TouchableOpacity>
              </View>
            </View>
          )}
          ListEmptyComponent={() => <Text style={styles.empty}>Aucun utilisateur</Text>}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 16, paddingVertical: 12,
  },
  title: { color: Colors.text, fontSize: 18, fontWeight: "800" },
  iconBtn: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border,
    alignItems: "center", justifyContent: "center",
  },
  card: {
    flexDirection: "row", alignItems: "center", gap: 12,
    backgroundColor: Colors.surface, borderRadius: 14, padding: 12,
    borderWidth: 1, borderColor: Colors.border,
  },
  cardBanned: { opacity: 0.6, borderColor: Colors.error },
  avatar: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: Colors.accent,
    alignItems: "center", justifyContent: "center",
  },
  avatarText: { color: Colors.bg, fontWeight: "800" },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
  pseudo: { color: Colors.text, fontWeight: "700", fontSize: 14 },
  adminPill: { backgroundColor: Colors.accent, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  adminPillText: { color: Colors.bg, fontSize: 9, fontWeight: "800" },
  banPill: { backgroundColor: Colors.error, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  banPillText: { color: Colors.text, fontSize: 9, fontWeight: "800" },
  email: { color: Colors.textMuted, fontSize: 11, marginTop: 2 },
  rep: { color: Colors.textDim, fontSize: 10, marginTop: 2 },
  actionsCol: { gap: 6 },
  smallBtn: {
    width: 32, height: 32, borderRadius: 8,
    backgroundColor: Colors.surface2, alignItems: "center", justifyContent: "center",
  },
  smallBtnDanger: { backgroundColor: `${Colors.error}22` },
  empty: { color: Colors.textDim, textAlign: "center", marginTop: 32 },
});
