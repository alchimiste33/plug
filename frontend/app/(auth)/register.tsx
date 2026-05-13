import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
  ActivityIndicator,
} from "react-native";
import { Link, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { Colors } from "../../lib/colors";
import { useAuth } from "../../lib/auth";

export default function Register() {
  const { signUp } = useAuth();
  const router = useRouter();
  const [pseudo, setPseudo] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmit = async () => {
    if (!pseudo || !email || !password) {
      Alert.alert("Erreur", "Veuillez remplir tous les champs");
      return;
    }
    if (password.length < 6) {
      Alert.alert("Erreur", "Le mot de passe doit contenir au moins 6 caractères");
      return;
    }
    setLoading(true);
    try {
      await signUp(email.trim(), password, pseudo.trim());
      router.replace("/(tabs)");
    } catch (err: any) {
      Alert.alert("Inscription échouée", err?.response?.data?.detail || "Erreur d'inscription");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.brand}>
            <View style={styles.logoBox}>
              <Ionicons name="location" size={36} color={Colors.bg} />
            </View>
            <Text style={styles.brandTitle}>Rejoins la commu</Text>
            <Text style={styles.brandSub}>Partage tes meilleurs plugs locaux</Text>
          </View>

          <View>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>PSEUDO</Text>
              <View style={styles.inputBox}>
                <Ionicons name="person-outline" size={18} color={Colors.textDim} />
                <TextInput
                  testID="register-pseudo-input"
                  style={styles.input}
                  placeholder="ton_pseudo"
                  placeholderTextColor={Colors.textDim}
                  autoCapitalize="none"
                  value={pseudo}
                  onChangeText={setPseudo}
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>EMAIL</Text>
              <View style={styles.inputBox}>
                <Ionicons name="mail-outline" size={18} color={Colors.textDim} />
                <TextInput
                  testID="register-email-input"
                  style={styles.input}
                  placeholder="ton@email.com"
                  placeholderTextColor={Colors.textDim}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  value={email}
                  onChangeText={setEmail}
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>MOT DE PASSE</Text>
              <View style={styles.inputBox}>
                <Ionicons name="lock-closed-outline" size={18} color={Colors.textDim} />
                <TextInput
                  testID="register-password-input"
                  style={styles.input}
                  placeholder="6 caractères minimum"
                  placeholderTextColor={Colors.textDim}
                  secureTextEntry
                  value={password}
                  onChangeText={setPassword}
                />
              </View>
            </View>

            <TouchableOpacity
              testID="register-submit-btn"
              style={[styles.primaryBtn, loading && styles.disabled]}
              onPress={onSubmit}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color={Colors.bg} />
              ) : (
                <Text style={styles.primaryBtnText}>Créer mon compte</Text>
              )}
            </TouchableOpacity>

            <View style={styles.footer}>
              <Text style={styles.muted}>Déjà inscrit ?</Text>
              <Link href="/(auth)/login" asChild>
                <TouchableOpacity testID="goto-login-btn">
                  <Text style={styles.link}> Se connecter</Text>
                </TouchableOpacity>
              </Link>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  scroll: { flexGrow: 1, padding: 24, justifyContent: "center" },
  brand: { alignItems: "center", marginBottom: 32 },
  logoBox: {
    width: 72,
    height: 72,
    borderRadius: 20,
    backgroundColor: Colors.accent,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  brandTitle: { color: Colors.text, fontSize: 26, fontWeight: "800", letterSpacing: -0.5 },
  brandSub: { color: Colors.textMuted, fontSize: 14, marginTop: 6 },
  muted: { color: Colors.textMuted, fontSize: 14 },
  inputGroup: { marginTop: 18 },
  label: { color: Colors.textDim, fontSize: 11, letterSpacing: 1.5, fontWeight: "600", marginBottom: 8 },
  inputBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    gap: 10,
  },
  input: { flex: 1, color: Colors.text, fontSize: 16, paddingVertical: 14 },
  primaryBtn: {
    backgroundColor: Colors.accent,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
    marginTop: 28,
  },
  primaryBtnText: { color: Colors.bg, fontWeight: "800", fontSize: 16 },
  disabled: { opacity: 0.6 },
  footer: { flexDirection: "row", justifyContent: "center", marginTop: 24 },
  link: { color: Colors.accent, fontWeight: "700" },
});
