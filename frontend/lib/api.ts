import axios from "axios";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import Constants from "expo-constants";

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;
export const API_URL = `${BACKEND_URL}/api`;

export const TOKEN_KEY = "plugs_auth_token";
export const USER_KEY = "plugs_user";

export const api = axios.create({
  baseURL: API_URL,
  timeout: 20000,
});

api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function getDeviceInfo() {
  return {
    os: Platform.OS,
    os_version: String(Platform.Version),
    device_model: (Constants as any)?.deviceName || null,
    app_version: (Constants?.expoConfig as any)?.version || "1.0.0",
  };
}

export type User = {
  id: string;
  pseudo: string;
  email: string;
  phone?: string | null;
  photo: string | null;
  reputation: number;
  created_at: string;
  is_admin?: boolean;
  banned?: boolean;
  consent_given?: boolean;
  consent_at?: string | null;
  consent_version?: number;
};

export type Plug = {
  id: string;
  nom: string;
  description: string;
  latitude: number;
  longitude: number;
  categorie: string;
  adresse: string;
  photo: string | null;
  note_moyenne: number;
  nb_avis: number;
  rapidite: number;
  qualite: number;
  prix: number;
  fiabilite: number;
  created_by: string | null;
  created_at: string;
  distance_km?: number | null;
};

export type Review = {
  id: string;
  user_id: string;
  user_pseudo: string;
  plug_id: string;
  note: number;
  commentaire: string;
  photos: string[];
  rapidite: number;
  qualite: number;
  prix: number;
  fiabilite: number;
  date: string;
  reported: boolean;
};

export type Category = { id: string; name: string; icon: string };

export type UserMessage = {
  id: string;
  user_id: string;
  from_admin_pseudo: string;
  title: string;
  body: string;
  severity: "info" | "warning" | "critical";
  read: boolean;
  read_at: string | null;
  date: string;
};

// Fire-and-forget action logger
export async function logAction(action_type: string, target_id?: string, detail?: string) {
  try {
    await api.post("/log/action", { action_type, target_id, detail });
  } catch {
    /* silent */
  }
}

// Presence ping (called periodically + on focus)
export async function pingPresence(lat?: number, lng?: number) {
  try {
    await api.post("/presence/ping", { latitude: lat ?? null, longitude: lng ?? null });
  } catch {
    /* silent */
  }
}
