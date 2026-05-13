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

export default function Login() {
  const { signIn } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmit = async () => {
    if (!email || !password) {
      Alert.alert("Erreur", "Veuillez remplir tous les champs");
      return;
    }
    setLoading(true);
    try {
      await signIn(email.trim(), password);
      router.replace("/(tabs)");
    } catch (err: any) {
      Alert.alert("Connexion échouée", err?.response?.data?.detail || "Erreur de connexion");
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
            <Text style={styles.brandTitle}>Plugs Locaux</Text>
            <Text style={styles.brandSub}>Trouve les meilleurs plugs autour de toi</Text>
          </View>

          <View style={styles.form}>
            <Text style={styles.h1}>Bon retour 👋</Text>
            <Text style={styles.muted}>Connecte-toi pour continuer</Text>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>EMAIL</Text>
              <View style={styles.inputBox}>
                <Ionicons name="mail-outline" size={18} color={Colors.textDim} />
                <TextInput
                  testID="login-email-input"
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
                  testID="login-password-input"
                  style={styles.input}
                  placeholder="••••••••"
                  placeholderTextColor={Colors.textDim}
                  secureTextEntry
                  value={password}
                  onChangeText={setPassword}
                />
              </View>
            </View>

            <TouchableOpacity
              testID="login-submit-btn"
              style={[styles.primaryBtn, loading && styles.disabled]}
              onPress={onSubmit}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color={Colors.bg} />
              ) : (
                <Text style={styles.primaryBtnText}>Se connecter</Text>
              )}
            </TouchableOpacity>

            <View style={styles.footer}>
              <Text style={styles.muted}>Pas encore de compte ?</Text>
              <Link href="/(auth)/register" asChild>
                <TouchableOpacity testID="goto-register-btn">
                  <Text style={styles.link}> Créer un compte</Text>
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
  brand: { alignItems: "center", marginBottom: 40 },
  logoBox: {
    width: 72,
    height: 72,
    borderRadius: 20,
    backgroundColor: Colors.accent,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  brandTitle: { color: Colors.text, fontSize: 28, fontWeight: "800", letterSpacing: -0.5 },
  brandSub: { color: Colors.textMuted, fontSize: 14, marginTop: 6 },
  form: {},
  h1: { color: Colors.text, fontSize: 24, fontWeight: "700" },
  muted: { color: Colors.textMuted, fontSize: 14, marginTop: 4 },
  inputGroup: { marginTop: 20 },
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
