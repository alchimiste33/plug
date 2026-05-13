# Plugs Locaux - PRD

## Vision
Application mobile communautaire de notation et comparaison de "plugs" (fournisseurs/vendeurs locaux) inspirée de Tripadvisor & Trustpilot, avec géolocalisation.

## Stack
- **Frontend**: Expo SDK 54, Expo Router, React Native, react-native-maps, expo-location, expo-image-picker, AsyncStorage, axios
- **Backend**: FastAPI, Motor (Mongo async), bcrypt, PyJWT
- **DB**: MongoDB
- **Auth**: Email/Password JWT (token 30 jours)

## Fonctionnalités MVP
1. **Auth** : Inscription/connexion JWT, pseudo unique, profil utilisateur
2. **Carte interactive** : react-native-maps, dark style, markers verts, géoloc utilisateur, fallback web
3. **Recherche & filtres** : par nom, catégorie, tri (récent / mieux notés / populaires)
4. **Fiche Plug** : photo, note moyenne, critères (rapidité, qualité, prix, fiabilité), avis, signalement, favori
5. **Avis** : note 5 étoiles, commentaire, +5 réputation
6. **Comparaison** : 2 à 4 plugs côte-à-côte, trophée sur le gagnant par critère
7. **Classement** : podium top 3 + liste, 3 tris (mieux notés, populaires, récents)
8. **Profil** : avatar initiales, stats (avis, favoris, réputation), historique avis, favoris
9. **Ajout plug** : nom, description, catégorie, adresse, photo (base64), géoloc
10. **Signalement** : faux avis, arnaque

## Panneau Admin
- Dashboard avec stats (utilisateurs, plugs, avis, signalements, bannis)
- Modération avis (filtre signalés, supprimer, valider)
- Gestion plugs (supprimer)
- Gestion utilisateurs (bannir, promouvoir admin, supprimer)
- Gestion signalements (rejeter)
- Accessible via Profil → bouton shield (visible uniquement si `is_admin`)

## Compte admin par défaut (seedé)
- email: admin@plugslocaux.com
- password: Admin2026!

## Catégories
streetwear, barber, food, tech, auto, beauty, services, other

## Design
- Theme : Dark (#09090B bg, #18181B surface)
- Accent : Vert néon #10B981
- Typo : System
- Mobile-first, bottom tabs (Carte / Recherche / + / Classement / Profil)

## Données seed
- 10 plugs Paris au démarrage
- 1 admin seedé
