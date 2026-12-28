# Passer Vinyls Addict en application React Native (Android, puis iOS) — Analyse

**Date :** 28/12/2026
**Statut :** document d'aide à la décision — aucun code n'a été modifié.
**Question posée :** est-il difficile de transformer l'app web en app React Native pour Android et éventuellement iOS ?

---

## Réponse courte

**Moyennement difficile — faisable, mais ce n'est pas une « conversion » automatique.**

- Le **backend ne change presque pas** (~90 % réutilisable tel quel) : l'API REST répond déjà au format mobile.
- Le **frontend, lui, se réécrit aux trois quarts** : React Native ne render pas du HTML. Chaque page, chaque composant (modales, grille d'albums, formulaires…) doit être reconstruit avec des composants natifs (`View`, `Text`, `Pressable`, `FlatList`…), même si la logique métier et les types TypeScript sont réutilisables.
- Il y a **deux vrais points durs** : l'authentification (aujourd'hui un cookie web) et le scanner de code-barres (aujourd'hui une librairie web). Aucun des deux n'est bloquant, mais ils demandent un petit travail backend + des modules natifs.
- Ordre de grandeur en solo : **une version mobile utilisable (MVP) en 4 à 8 semaines**, la parité complète avec le web en 8 à 14 semaines, plus les délais de publication sur les stores (1–2 semaines de calendrier, hors temps de développement).

Le reste de ce document détaille : ce qui est réutilisable, ce qui casse, les alternatives moins lourdes, et un plan par phases si on décide d'y aller.

---

## 1. État actuel de Vinyls Addict (rappel factuel)

| Couche | Technologie actuelle |
|---|---|
| Backend | Node 22, Express 5, Prisma 6, PostgreSQL, JWT en cookie httpOnly (`va_token`) |
| Frontend web | React 19 + Vite + TypeScript, Tailwind CSS 4, React Router (URLs du navigateur) |
| PWA | `vite-plugin-pwa` / Workbox : l'app web est déjà installable sur Android |
| Fonctionnalités mobiles-sensibles | Recherche Discogs + **scan code-barres** (`html5-qrcode`, caméra web), **upload de photos** de vinyles (Multer/Sharp côté serveur), toasts, thème clair/sombre |
| Écrans | ~15 pages (Catalogue, Ma Collection, fiche album, wishlist, stats, profil, dashboard admin, login/signup, reset mot de passe…) + modale d'ajout d'album très riche |

Conséquence importante : **le téléphone n'appellerait que notre API** (le token Discogs reste côté serveur, comme aujourd'hui). Aucun secret ne part dans l'app mobile.

## 2. Ce qui se réutilise presque tel quel

| Élément | Réutilisation | Commentaire |
|---|---|---|
| API REST complète (`/api/...`) | **≈ 100 %** | Catalogue, collections, wishlist, métadonnées, Discogs (search, releases, editions, price), admin : tout est déjà en JSON, pensé pour un client quelconque. |
| Base de données + migrations | **100 %** | Inchangées. |
| Types TypeScript (`app/src/types/`) | **≈ 90 %** | Les interfaces (`AlbumData`, `DiscogsSearchResult`…) sont indépendantes de la plateforme. |
| Logique pure (tri, recherche, formatages, schémas Zod) | **≈ 90 %** | `lib/sort.ts`, `lib/search.ts`, validations Zod : du TypeScript ordinaire, valable partout. |
| Hooks métier (ex. `useCollection`) | **≈ 70 %** | La logique (cache, fetch) se transpose ; il faut remplacer les détails web (URL absolue Vite) par la config mobile. |
| Design (couleurs, thème émeraude, identité) | **100 % en intention** | La charte se re-décline, mais les classes CSS/Tailwind web ne s'appliquent pas telles quelles (voir §3). |
| Tests backend | **100 %** | L'API ne change pas (ou presque), ses tests restent valides. |

## 3. Ce qui casse et doit être réécrit

React Native n'utilise **ni HTML, ni CSS, ni navigateur** :

| Web actuel | Équivalent mobile | Effort |
|---|---|---|
| `<div>`, `<span>`, `<button>`, `<input>` | `View`, `Text`, `Pressable`, `TextInput` | Réécriture de **chaque composant visuel** |
| Tailwind web (`@tailwindcss/vite`) | **NativeWind** (classes proches, moteur différent) ou styles simples | Conversion partielle : les noms de classes se ressemblent, mais les propriétés flexbox/texte diffèrent par endroits |
| React Router + URLs (`/collection`, `/album/:id`) | Navigation native (pile d'écrans, onglets) via **Expo Router** ou React Navigation | Nouvelle arborescence d'écrans ; les URLs web disparaissent (sauf deep links, voir §4) |
| Modales HTML + focus/ARIA navigateur | Composants natifs (`Modal`, bottom-sheets maison) | La modale d'ajout d'album (recherche Discogs, grille, formulaire long, scanner) est le morceau le plus gros à reconstruire |
| `html5-qrcode` (caméra du navigateur) | `expo-camera` (scanner de codes-barres intégré) ou `react-native-vision-camera` | Module natif à intégrer ; en échange, scan plus rapide et torch — un vrai gain « en brocante » |
| Upload photo via `<input type=file>` | `expo-image-picker` / caméra native | Envoi `FormData` déjà géré côté serveur (Multer/Sharp) : migration douce |
| `localStorage` (thème) | `AsyncStorage` / MMKV | Trivial |
| `react-toastify` | Toast natif (ex. `react-native-toast-message`) ou bandeaux maison | Petit |
| `react-icons` (SVG web) | Icônes vectorielles natives (Expo Symbols / vector-icons) | Remplacement mécanique |
| PWA / service worker (cache hors-ligne web) | Cache natif à décider : images (`expo-image`), données (React Query + persistance) | À concevoir ; la PWA actuelle n'offre qu'une hors-ligne minimale, donc pas une grosse perte |
| Images distantes (pochettes Discogs) | `expo-image` (cache disque natif, flou progressif) | Mieux qu'` <img>` web en pratique |

**Le vrai coût** est donc la couche « écrans » : une quinzaine de pages + une dizaine de composants partagés à reconstruire, avec leurs états (chargement, vide, erreur), leurs animations de navigation et l'adaptation tactile (zones cliquables, clavier, `SafeArea`, retour Android).

## 4. Les deux points durs (et leurs solutions)

### 4.1 Authentification : du cookie navigateur au mobile

Aujourd'hui : l'API pose un cookie JWT httpOnly (`va_token`), et le front web envoie les cookies automatiquement (`withCredentials: true` partout). **Un navigateur n'existe pas en natif** : pas de jar de cookies automatique.

Options :
1. **Recommandé — lecture du token en en-tête** : faire évoluer le middleware d'auth pour accepter aussi `Authorization: Bearer <token>` (le cookie reste pour le web). Petit changement backend, couvert par les tests existants. Côté mobile, le token est stocké en **stockage sécurisé** (`expo-secure-store` : trousseau iOS / Keystore Android), jamais en clair.
2. Gérer les cookies à la main côté mobile (librairie de jar) : possible mais fragile, non recommandé.

C'est **le seul vrai changement backend requis** — quelques heures de travail, pas une refonte.

### 4.2 Scanner de code-barres et caméra

`html5-qrcode` ne fonctionne que dans un navigateur. En natif, `expo-camera` propose un scanner de codes-barres intégré (EAN inclus), bien plus rapide. La logique ensuite est identique : code → `GET /discogs/search?q=…` → sélection de la release. C'est même là que le mobile **gagne** : viser une pochette en brocante avec l'écran allumé, la torche, retour haptique.

### Points d'attention secondaires

- **Deep links** : les liens de réinitialisation de mot de passe pointent vers le web — ils continueront d'ouvrir le navigateur (acceptable), ou pourront être repris en liens universels plus tard.
- **Notifications push** : absentes aujourd'hui ; en ajouter demande un backend dédié (tokens d'appareils, envoi). À décider seulement si un cas d'usage existe (ex. « un vinyle de ta wishlist est arrivé »).
- **Hors-ligne** : en chine, le réseau peut manquer. Le web actuel ne fait pas de vrai hors-ligne ; le mobile **pourrait** offrir « ma collection disponible sans réseau » (cache local synchronisé) — c'est un argument fort pour le natif, mais c'est un chantier en soi, à ne pas promettre dans un MVP.

## 5. Android et stores : ce qu'on ne voit pas dans le code

| Sujet | Android (Google Play) | iOS (App Store) |
|---|---|---|
| Compte développeur | 25 $ **une fois** | 99 $ **par an** |
| Build de l'app | EAS Build (cloud Expo) ou poste local | EAS Build suffit pour builder ; **pas de Mac obligatoire** avec le cloud, mais compte Apple requis |
| Revue | Quelques jours, relativement souple | Plusieurs jours, plus stricte : **politique de confidentialité publique obligatoire**, justification des permissions (caméra !), capture d'écran, etc. |
| Suppression de compte | — | **Exigée** si l'app permet de créer un compte : Vinyls Addict la possède déjà ✅ |
| Frais de distribution | 15 % sur les achats intégrés (aucun achat prévu ici) | Idem |

⚠️ **Lien avec un sujet en attente** : la publication iOS (et de plus en plus Android) exige une **page publique de politique de confidentialité**. La branche `docs/mentions-legales` (jamais fusionnée sans validation) contient les pages légales correspondantes : il faudra trancher ce point avant toute soumission store.

## 6. Les alternatives (parfois plus judicieuses)

Tout le monde n'a pas besoin d'une app native complète. Trois voies :

| Approche | Principe | Délai indicatif | Pour / Contre |
|---|---|---|---|
| **A. PWA installable (existant)** | L'app web actuelle s'installe déjà sur l'écran d'accueil Android ; on peut aussi l'envelopper en **TWA** (Trusted Web Activity) pour paraître dans le Play Store | **0 à quelques jours** (l'app est déjà PWA) | ✅ Zéro réécriture, une seule base de code, mises à jour instantanées. ❌ Pas de vraie présence « app native » iOS (installation discrète, pas de push fiable), caméra web moins bonne qu'en natif. |
| **B. Capacitor** | Envelopper l'app web Vite actuelle dans un shell natif + plugins (caméra, etc.) | **~1 semaine** pour une première version stores | ✅ On garde 100 % du code web, accès aux APIs natives via plugins. ❌ Reste une WebView : performances et sensations « web » ; Apple peut refuser une app jugée simple enveloppe web (règle 4.2) si l'expérience n'apporte rien de natif. |
| **C. React Native (Expo)** | Réécriture de l'interface en natif, API et logique partagées | **4–8 semaines** (MVP), 8–14 (parité) | ✅ Meilleure expérience (scan, offline possible, fluidité, présence store complète). ❌ Chantier frontend complet, et **double maintenance** web + mobile ensuite, sauf à factoriser un cœur partagé (voir §8). |

**GitHub/store SEO à part** : si l'objectif est seulement « être présent dans le Play Store et installable », l'option A suffit largement et coûte presque rien. Si l'objectif est une expérience pensée pour chiner (scan rapide, collection hors-ligne dans un vide-grenier), seule l'option C tient la route, B étant un compromis rapide mais fragile côté Apple.

## 7. Estimation honnête des efforts (option C, React Native/Expo)

| Lot | Contenu | Ordre de grandeur (solo) |
|---|---|---|
| 0. Cœur partagé | Extraire types/logique/constantes dans un dossier partagé web+mobile | 2–4 jours |
| 1. Squelette | Projet Expo, navigation, thème, client API (auth Bearer + stockage sécurisé) | 3–5 jours |
| 2. Consultation | Catalogue, fiche album, artiste/versions, recherche/filtres | 1–2 semaines |
| 3. Collection | Ma collection, wishlist, profil, stats | 1–2 semaines |
| 4. Création | Modale d'ajout Discogs (recherche + édition), formulaire, **scan code-barres**, photos | 2–3 semaines |
| 5. Admin + finitions | Dashboard admin, toasts, états vides/erreurs, accessibilité tactile | 1 semaine |
| 6. Stores | Comptes développeurs, builds EAS, fiches stores, confidentialité, revues | 1–2 semaines de calendrier (attente revue incluse) |

**Total : ~8 à 14 semaines à temps plein pour la parité**, avec un MVP montrable (lots 0–3) au bout de 4 à 8 semaines. Ces chiffres supposent une personne seule ; les délais de revue Apple/Google s'ajoutent en parallèle, pas en série.

## 8. Recommandation et plan par phases (si on y va)

1. **Décider du « pourquoi » d'abord** : présence Play Store à bas coût (→ A/TWA), ou vraie expérience de chineur (→ C). Sans cas d'usage natif clair (scan, hors-ligne, push), le natif complet se justifie mal.
2. **Phase 0 — ne pas encore écrire de mobile** : factoriser dès maintenant, côté web, un cœur partagé (types, client d'API, logique pure) et faire accepter `Authorization: Bearer` par l'API en plus du cookie. Ces deux gestes sont utiles même sans mobile, et ils baissent le coût du lot 0 à presque zéro.
3. **Phase 1 — Android d'abord** (revue plus souple, public déjà là via la PWA), iOS ensuite avec le même code Expo.
4. **Phase 2 — MVP vertical** : connexion → catalogue → fiche → ajout Discogs + scan → ma collection. C'est le parcours « brocante » complet, testable en conditions réelles.
5. **Phase 3 — le reste** : wishlist, stats, photos, admin, avant de viser la parité.
6. **Phase 4 — stores** : trancher les pages légales (branche en attente), comptes développeurs, fiches, soumissions.
7. **Pendant tout ce temps** : le web continue de vivre ; l'API est le contrat stable entre les deux. Prévoir dès le départ comment éviter la double maintenance (cœur partagé, et décider quelles features futures naissent côté web, côté mobile, ou des deux).

## 9. Verdict

| Critère | Note |
|---|---|
| Difficulté technique globale | **Moyenne** — aucun mur infranchissable ; l'API est prête, c'est l'interface qui se réécrit |
| Risque principal | Temps (semaines) et double maintenance, plus les règles des stores (confidentialité, revue Apple) |
| Backend à modifier | Presque rien : auth par en-tête en plus du cookie (petit) |
| Gain utilisateur | Fort **si** on exploite le natif (scan en brocante, hors-ligne) ; faible si c'est juste « la même app dans le store » |
| Alternative à considérer sérieusement avant | **PWA/TWA** : déjà en place, quasi gratuite, couvre « installable + Play Store » |

**Conclusion :** transformer Vinyls Addict en React Native n'est pas insurmontable — l'architecture actuelle (API propre, Typescript, logique déjà factorisée en hooks/lib) s'y prête bien. Mais il faut le voir pour ce que c'est : **un nouveau frontend**, pas un bouton « exporter en app ». Si la motivation est la visibilité store, la PWA/TWA suffit. Si la motivation est l'usage sur le terrain (chiner, scanner, retrouver sa collection sans réseau), Expo/React Native est le bon investissement, en gardant le web comme socle et l'API comme contrat commun.
