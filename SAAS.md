# Vinyls Addict — Version SaaS : quoi faire payer ?

> Document de réflexion « au cas où » — **aucun code**, aucune décision prise.
> Rédigé le 29/12/2026, basé sur l'état v1.0.36 de l'application.
> Branche : `docs/saas-version` (pas de PR, simple sauvegarde).

## 1. Où on en est (l'actif réutilisable)

L'app est déjà multi-utilisateurs et déployée proprement :

| Brique | État actuel |
|---|---|
| Comptes | Inscription/connexion JWT httpOnly, reset password par e-mail (Infomaniak) |
| Données par utilisateur | Collections (`UserAlbum`), wishlist, conditions, notes, prix d'achat |
| Catalogue partagé | Albums + métadonnées (genres, styles, formats, variantes) créés par les utilisateurs et l'admin |
| Discogs | Recherche, fiche release, prix de marché mémorisé en base, date précise en enrichissement paresseux (1 requête / 2 s, cache) |
| Stats | Valeur de collection 100 % locale (somme des prix mémorisés), tri/recherche, index A–Z |
| Divers | Scan code-barres, photos d'exemplaires (WebP), thème clair/sombre, PWA |
| Infra | VPS Docker + Caddy, CI/CD GitHub Actions par tag, tests API 122/122 |

**Conclusion** : le modèle de données est déjà « SaaS-compatible » (chaque donnée perso est rattachée à un `userId`). Ce qui manque pour facturer, ce n'est pas le cœur — c'est le paiement, les limites, et la conformité.

## 2. Ce qui se facture dans les apps de collection (références marché)

Les concurrents directs monétisent presque toujours la même chose :

| Concurrent | Modèle observé |
|---|---|
| Discogs (collection) | Gratuit, mais collection limitée/publicitaire pour le premium tiers |
| CLZ Music / MusicBuddy | Abonnement ~3–5 €/mois : sync multi-appareils, scan illimité, stats avancées |
| VinylNav / My Vinyl Collection | Freemium : collection de base gratuite, features avancées payantes |
| Apps de collection génériques (livres, jeux…) | Quotas gratuits (ex. 100 objets), puis abo pour illimité |

Leçon : **on ne fait pas payer « l'accès à sa collection » ni les données de base** (c'est le seuil d'adoption). On fait payer le **temps gagné** et les **infos que seul un service peut fournir** (prix suivis, alertes, enrichissement automatique, stats poussées). C'est déjà là-dedans que VA est fort : prix mémorisés, date précise, stats locales.

## 3. Grille proposée (freemium classique)

### Gratuit — « Vinyle du dimanche » (acquisition + bouche-à-oreille)

- Collection jusqu'à **100 albums**
- Wishlist limitée (ex. 25 entrées)
- Catalogue, recherche, tri, fiche album complète (prix et date inclus — ce sont des données du catalogue partagé, les rationner casserait le réseau)
- 1 compte, web + PWA
- Ajout manuel + recherche Discogs (plafonnée par le quota global, voir §5)

Objectif du gratuit : créer le catalogue et la valeur réseau. Le catalogue partagé **est** le produit : chaque album ajouté par un utilisateur gratuit enrichit la fiche pour tous les autres.

### Premium — « Collectionneur » : **4,99 €/mois** ou **39 €/an** (≈ 3,25 €/mois)

Prix alignés sur CLZ/MusicBuddy, légèrement au-dessus pour signaler la nichéité « vinyle » plutôt que « générique ». Le paiement annuel finance l'infra.

Fonctionnalités payantes (toutes construites sur des briques existantes ou proches) :

| Feature payante | Pourquoi les gens paient | Effort estimé |
|---|---|---|
| **Collection illimitée** | Les gros collectionneurs (500+ disques) dépassent vite 100 | Faible (quota) |
| **Recherche + scan code-barres illimités** | L'ajout en masse (déménagement, héritage, achat de lot) | Faible, mais voir quota Discogs §5 |
| **Suivi de prix dans le temps** : historique hebdo de la valeur de chaque album + courbe de la collection | C'est LA feature « service » : impossible à faire soi-même sans Discogs en continu | Moyen (job hebdo + table d'historique) |
| **Alertes baisse de prix wishlist** | « Mon Graal est passé sous X € sur Discogs » — valeur émotionnelle immédiate | Moyen (job + e-mail/push) |
| **Stats avancées** : valeur par année/genre/format, prix d'achat vs valeur actuelle (plus/moins-value), top collection | Les stats actuelles sont basiques ; le « patrimoine disque » fascine | Moyen (agrégations SQL, données déjà là) |
| **Export complet** (CSV/Excel/PDF d'inventaire, assurance) | Réel besoin : assurance habitation, revente, succession | Faible-moyen |
| **Photos d'exemplaires illimitées** (gratuit : 3/album) | Stockage = coût réel, logique de le faire payer | Faible |
| **Import en masse** (CSV, ou ré-import Discogs collection) | Migration depuis CLZ/Discogs = argument de conversion | Moyen |
| **Multi-exemplaires détaillés** (plusieurs copies du même album avec états/prix distincts) | Les collectionneurs sérieux en ont | Faible (le modèle le permet presque) |
| **Page publique de collection** (lien partageable « ma collection ») | Fierté + viralité → ramène des gratuits | Moyen |
| **Support prioritaire** | Rassure pour le paiement | Organisationnel |

### Familles / Pro — **9,99 €/mois** (plus tard, seulement si demande)

- Plusieurs comptes sous un même abo (famille, disquaire)
- Vendeur : suivi de stock/ventes pour les petites boutiques de disques d'occasion — **marché B2B réel** en France (brocantes, boutiques indépendantes)
- API publique en lecture (intégrations, sites de disquaires)

À ne lancer que si le Premium trouve son public : le B2B demande support et SLA, autre métier.

## 4. Ce qu'il NE faut PAS faire payer

- **L'accès à ses propres données** : export gratuit toujours (sinon effet « otage » = bad buzz ; et le RGPD impose la portabilité)
- **La fiche catalogue / les prix / les styles** : ce sont des données du bien commun ; les verrouiller tue le réseau et pousse les gens à partir avec leurs ajouts
- **La suppression de compte** : gratuite et complète (RGPD), toujours
- **Les pubs intrusives dans le gratuit** : un bandeau discret, oui ; interstitiels non (les collectionneurs détestent, et l'audience est petite)

## 5. Les vrais problèmes à résoudre avant de facturer (par ordre de gravité)

### 🔴 1. Le quota Discogs est partagé… et facturé à personne

Le token Discogs actuel est **personnel** (celui du développeur) : 60 requêtes/minute pour **toute** l'application. Avec 10 utilisateurs actifs qui ouvrent des fiches, le quota explose et tout le monde est en 429.

Options :
- **Token par utilisateur** : chacun connecte son compte Discogs (OAuth) → quota par utilisateur, coût nul. C'est la voie propre, mais ajoute une friction d'onboarding (à réserver au Premium ?).
- **Cache agressif + file prioritaire** (déjà en place) : suffit jusqu'à quelques centaines d'utilisateurs actifs/jour, pas au-delà.
- **Licence commerciale Discogs** : Discogs interdit l'usage commercial de son API sans accord ; une version payante **doit** traiter ce point (ils ont un programme d'accès pour apps commerciales). À clarifier avant tout encaissement — c'est le risque juridique n°1.

### 🔴 2. Le paiement lui-même

- **Stripe** (ou Lemon Squeezy / Paddle en Merchant of Record pour déléguer TVA mondiale) : Checkout + portail client pour gérer/annuler l'abonnement soi-même.
- **TVA** : en France, B2C européen = TVA du pays du client. Paddle/Lemon Squeezy absorbent ça moyennant ~5 % ; Stripe seul = gérer la TVA via le guichet OSS. Pour démarrer petit : **Paddle ou Lemon Squeezy**.
- Webhooks de statut (actif/impayé/annulé) → table `subscriptions` + middleware de quota.

### 🟠 3. Conformité (obligatoire dès le premier euro)

- **Mentions légales + CGU + politique de confidentialité** : la branche `docs/mentions-legales` existe mais n'est **pas mergée** — c'est le prérequis n°1 (qui est l'éditeur ? hébergeur ? données personnelles lun ?).
- **RGPD** : registre des traitements, DPA avec l'hébergeur, export/suppression déjà gérés en partie, durées de conservation, information cookies.
- **Factures** : numérotation, conservation 10 ans (Michael facture).
- Statut : auto-entrepreneur ou société — à décider avec un comptable avant de dépasser quelques centaines d'euros/mois.

### 🟠 4. Robustesse d'exploitation

- **Backup VPS** : la procédure `deploy/backup` est prête mais **pas encore installée** — inacceptable en payant (perte de données = remboursement + réputation).
- **Monitoring** : alertes de panne (CD vert mais VPS mort = silence actuel), sauvegardes testées par restauration réelle.
- **Support** : une adresse support@, des réponses — le coût caché n°1 du SaaS solo.

### 🟡 5. Anti-abus

- Rate limiting par utilisateur sur les endpoints Discogs (aujourd'hui global par IP).
- Quotas vérifiés côté serveur (jamais côté client).
- Protection anti-scraping du catalogue (le catalogue devient un actif).

## 6. Économie unitaire (ordres de grandeur)

| Poste | Coût |
|---|---|
| VPS actuel (1 machine, Docker) | ~10–20 €/mois |
| E-mails (Infomaniak existant) | ~0,5 € |
| Discogs API | 0 € (token) — mais voir licence §5 |
| Commission plateforme (Paddle/Lemon) | ~5 % + 0,50 €/transaction |
| **Seuil de rentabilité infra** | **~5–10 abonnés Premium** |
| Temps (support, dev) | LE vrai coût — à ne pas comptabiliser en argent mais en heures |

**Le modèle tient économiquement très tôt.** Le facteur limitant n'est pas l'argent, c'est l'audience et le temps de support par euro encaissé.

## 7. Stratégie de lancement réaliste (si un jour)

1. **Phase 0 (gratuit, maintenant)** : finir backup + mentions légales, ouvrir les inscriptions au public (sans paiement), mesurer le vrai usage (utilisateurs actifs, albums/semaine, appels Discogs/jour).
2. **Phase 1 (Premium doux)** : quotas gratuits généreux (100 albums = symbolique, la plupart des collections perso restent dedans), Premium à 4,99 € avec **une** feature tueuse mise en avant : le suivi de valeur + alertes wishlist. Lancer sur les communautés FR (forums vinyle, Reddit r/vinyle, groupes Facebook) plutôt que de la pub.
3. **Phase 2** : selon rétention, stats avancées, import CLZ/Discogs, page publique partageable.
4. **Phase 3 (plus tard)** : B2B disquaires, API publique.

Ne pas oublier : le concurrent le plus dangereux n'est pas CLZ, c'est **« je note sur Discogs gratuitement »**. VA doit gagner sur l'expérience (stats prix locales, date précise, enrichissement automatique) — ce qui est déjà le cas aujourd'hui.

## 8. Travaux techniques pour passer en SaaS (estimation)

| Chantier | Effort indicatif |
|---|---|
| Mentions légales/CGU en prod + page confidentialité | 1 jour (+ validation des infos) |
| Backup automatisé + test de restauration | 1 jour |
| Monitoring/alertes uptime | 2 h |
| OAuth Discogs par utilisateur (option token perso) | 3–5 jours |
| Quotas serveur (100 albums, scan, photos) + écrans « limite atteinte » | 2–3 jours |
| Paiement Paddle/Lemon + webhooks + portail abo | 2–4 jours |
| Table `subscriptions` + middleware premium | 1–2 jours |
| Historique de prix hebdomadaire (job + courbe) | 3–4 jours |
| Alertes wishlist (job + e-mail) | 2–3 jours |
| Export CSV/PDF | 1–2 jours |
| Page publique de collection | 2–3 jours |
| **Total MVP payant** | **≈ 3–4 semaines de travail** (hors juridique/comptable) |

## 9. Décision

**Ne rien lancer tout de suite.** L'app gratuite doit d'abord prouver son audience (§7 phase 0). Ce document sert de sauvegarde : le jour où la question se pose sérieusement, repartir d'ici, en commençant par backup + mentions légales + clarification licence Discogs — dans cet ordre.
