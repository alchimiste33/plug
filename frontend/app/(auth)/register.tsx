import React, { useState } from "react";
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  KeyboardAvoidingView, Platform, ScrollView, Alert, ActivityIndicator, Image,
} from "react-native";
import { Link, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import { Colors } from "../../lib/colors";
import { useAuth } from "../../lib/auth";

export default function Register() {
  const { signUp } = useAuth();
  const router = useRouter();
  const [pseudo, setPseudo] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const pickPhoto = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permission refusée", "Autorise l'accès à tes photos pour continuer.");
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
      base64: true,
    });
    if (!res.canceled && res.assets[0]?.base64) {
      setPhoto(`data:image/jpeg;base64,${res.assets[0].base64}`);
    }
  };

  const onSubmit = async () => {
    if (!pseudo || !email || !password || !phone) {
      Alert.alert("Erreur", "Tous les champs sont obligatoires");
      return;
    }
    if (!photo) {
      Alert.alert("Photo obligatoire", "Ajoute une photo de profil pour t'inscrire.");
      return;
    }
    if (password.length < 6) {
      Alert.alert("Erreur", "Le mot de passe doit contenir au moins 6 caractères");
      return;
    }
    if (phone.length < 6) {
      Alert.alert("Erreur", "Numéro de téléphone invalide");
      return;
    }
    setLoading(true);
    try {
      await signUp({
        email: email.trim(),
        password,
        pseudo: pseudo.trim(),
        phone: phone.trim(),
        photo,
      });
      router.replace("/");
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

          <TouchableOpacity testID="register-photo-btn" style={styles.photoPicker} onPress={pickPhoto}>
            {photo ? (
              <Image source={{ uri: photo }} style={styles.photo} />
            ) : (
              <View style={styles.photoPlaceholder}>
                <Ionicons name="camera" size={28} color={Colors.accent} />
                <Text style={styles.photoText}>Photo de profil*</Text>
              </View>
            )}
          </TouchableOpacity>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>PSEUDO*</Text>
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
            <Text style={styles.label}>EMAIL*</Text>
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
            <Text style={styles.label}>TÉLÉPHONE*</Text>
            <View style={styles.inputBox}>
              <Ionicons name="call-outline" size={18} color={Colors.textDim} />
              <TextInput
                testID="register-phone-input"
                style={styles.input}
                placeholder="+33 6 12 34 56 78"
                placeholderTextColor={Colors.textDim}
                keyboardType="phone-pad"
                value={phone}
                onChangeText={setPhone}
              />
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>MOT DE PASSE*</Text>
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

          <Text style={styles.privacyHint}>
            Champs obligatoires marqués d'un *. En t'inscrivant, tu acceptes que tes données
            soient traitées selon notre politique de confidentialité (validation à la prochaine étape).
          </Text>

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
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  scroll: { flexGrow: 1, padding: 24, paddingBottom: 60 },
  brand: { alignItems: "center", marginBottom: 24 },
  logoBox: {
    width: 72, height: 72, borderRadius: 20,
    backgroundColor: Colors.accent,
    alignItems: "center", justifyContent: "center", marginBottom: 16,
  },
  brandTitle: { color: Colors.text, fontSize: 26, fontWeight: "800", letterSpacing: -0.5 },
  brandSub: { color: Colors.textMuted, fontSize: 14, marginTop: 6 },
  muted: { color: Colors.textMuted, fontSize: 14 },
  photoPicker: { alignSelf: "center", marginBottom: 8 },
  photo: { width: 100, height: 100, borderRadius: 50, borderWidth: 2, borderColor: Colors.accent },
  photoPlaceholder: {
    width: 100, height: 100, borderRadius: 50,
    borderWidth: 2, borderColor: Colors.border, borderStyle: "dashed",
    alignItems: "center", justifyContent: "center", gap: 4,
    backgroundColor: Colors.surface,
  },
  photoText: { color: Colors.textDim, fontSize: 10 },
  inputGroup: { marginTop: 14 },
  label: { color: Colors.textDim, fontSize: 11, letterSpacing: 1.5, fontWeight: "600", marginBottom: 6 },
  inputBox: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border,
    borderRadius: 14, paddingHorizontal: 14, gap: 10,
  },
  input: { flex: 1, color: Colors.text, fontSize: 16, paddingVertical: 14 },
  privacyHint: { color: Colors.textDim, fontSize: 11, marginTop: 16, lineHeight: 16 },
  primaryBtn: {
    backgroundColor: Colors.accent, borderRadius: 14, paddingVertical: 16,
    alignItems: "center", marginTop: 20,
  },
  primaryBtnText: { color: Colors.bg, fontWeight: "800", fontSize: 16 },
  disabled: { opacity: 0.6 },
  footer: { flexDirection: "row", justifyContent: "center", marginTop: 24 },
  link: { color: Colors.accent, fontWeight: "700" },
});
