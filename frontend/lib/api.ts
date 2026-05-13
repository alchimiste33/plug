import axios from "axios";
import AsyncStorage from "@react-native-async-storage/async-storage";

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

export type User = {
  id: string;
  pseudo: string;
  email: string;
  photo: string | null;
  reputation: number;
  created_at: string;
  is_admin?: boolean;
  banned?: boolean;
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
