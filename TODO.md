# Reste à faire

## Refonte de l'app (V0.2)

Toutes les pages sont dessinées et choisies. Une PR par étape, l'app marche à chacune.

- [x] Le socle : icônes, Bobine, cinq onglets, textes et touches plus lisibles, ouverture sans attendre le réseau
- [x] À voir et la fiche film : affiches ou tranches couchées, « Trier », ticket avec « Annuler », « Où le regarder »
- [x] Catégories : nouveaux cartons, « Ranger par », page d'un carton (trier, piocher dedans, ajouter plusieurs films, renommer, jeter)
- [x] Piocher : télé et magnéto, piocher dans la liste, un carton (les automatiques aussi) ou au hasard (« Surprise »)
- [x] Rechercher et « Pour toi » : vidéo-club et ses quatre rayons, filtres sur la télécommande, « J'ai aimé / Pas pour moi », recommandations (premier rayon, bas de la fiche film, « Surprise »)
- [x] Moi : la cassette à ton nom, déjà vus (tous ou aimés, triés), réglages (sons, vibrations, écriture simple, moins d'animations), compte et changement de mot de passe
- [x] Accueil, visite guidée, aide de Bobine (et sa ligne « Demander à Bobine » dans « Moi »), connexion
- [ ] Vérification finale : lecteur d'écran, grands textes, vitesse, sur un vrai téléphone
- [ ] La refonte reprend la variante préprod et remplace la V0.1

## Étape 1 : socle (en cours)

- [x] Monorepo pnpm + Turborepo, TypeScript, ESLint, Prettier
- [x] `packages/shared` : logique du tirage et des votes, testée à 100 %
- [x] `packages/db` : Drizzle, première migration (extension `citext`)
- [x] API Fastify : `/health`, erreurs typées, Socket.IO, migrations au démarrage
- [x] App Expo : Expo Router, polices de la charte, écran d'accueil qui interroge l'API
- [x] Page web : accueil, `/i/<code>`, `assetlinks.json`, `/spinema.apk` (APK préprod sur le staging)
- [x] Docker Compose (db, api, web) et compose de dev
- [x] CI : format, lint, typecheck, tests avec couverture, build, expo-doctor, image Docker sur GHCR
- [x] Pousser sur GitHub et vérifier que la CI passe (sauf GitGuardian : faux positif sur un ancien mot de passe d'exemple)
- [x] Tester l'app sur le Galaxy A56 avec Expo Go (WSL en réseau « mirrored »)
- [x] Staging : stack [infra/staging](infra/staging), job CI « Deploy staging » sur `preprod` (clé SSH limitée à `deploy.sh`)
- [x] Staging en HTTPS, page web et API (`setup-staging-server.sh <domaine>`)
- [x] Variantes de l'app : dev (Expo Go), préprod (« Spinema préprod », installable à côté), refonte (« Spinema refonte », à côté aussi), prod
- [x] Branches `dev` / `preprod` / `main` ; build Android avec Gradle seulement sur `preprod` (APK de test) et `main` (APK + AAB) ; une page par version, jamais effacée
- [x] Clé de signature créée (`~/spinema-upload.jks`), secrets GitHub en place, empreinte dans `assetlinks.json`
- [ ] Variables GitHub `API_URL_PREVIEW` et `API_URL_PRODUCTION` (adresses de l'API staging et prod)
- [ ] Play Console : créer l'app `fr.spinema.app`, envoyer le premier AAB à la main en test interne
- [ ] Plus tard : EAS Update (mises à jour sans passer par le Play Store) et envoi automatique de l'AAB sur le Play Store
- [ ] Tests e2e Maestro sur émulateur
- [x] Tests de la base sur un vrai Postgres (Testcontainers)
- [x] Scripts de sauvegarde quotidienne et de test de restauration (`infra/backup/`)
- [x] Cron de sauvegarde sur le serveur (posé par `setup-staging-server.sh`)
- [x] Scripts de copie chiffrée hors du serveur, sur le PC (WSL) d'Océane, qui les récupère quand il est allumé (`setup-backup-pc.sh`)
- [x] `./scripts/setup-backup-pc.sh` lancé sur le PC le 23/12/2026, restauration vérifiée
- [ ] À la mise en prod : copier aussi les sauvegardes de la prod (le script ne connaît que le staging)
- [x] Dependabot (npm, GitHub Actions, Docker) ; secrets scannés par GitGuardian

## Étape 2 : sécurité (en cours)

- [x] API : en-têtes de sécurité, 120 requêtes par minute et par adresse, corps limités à 64 Ko, vraie adresse IP derrière le proxy (`TRUST_PROXY`)
- [x] Socket.IO : messages de 64 Ko maximum, connexion coupée au-delà de 30 messages en 10 s
- [x] Page web : CSP sans script intégré, `nosniff`, `no-referrer`, `Permissions-Policy`, version de Nginx masquée
- [x] Nginx du serveur : HSTS, limites de requêtes et de connexions vers l'API, version masquée
- [x] Serveur : fail2ban sur SSH, mises à jour installées, redémarrage fait
- [x] Politique de confidentialité (`/confidentialite/`) et page de suppression de compte (`/suppression-compte/`), publiques même sur le staging
- [x] Réponses aux formulaires Google Play : [docs/google-play.md](docs/google-play.md)
- [x] Boîte `contact@spinema.fr` créée chez LWS (citée dans les pages légales)
- [ ] E-mails de l'app : compte Brevo, domaine `spinema.fr` authentifié (SPF fusionné avec LWS, DKIM, DMARC), expéditeur `noreply@spinema.fr` sans boîte, réponses vers `contact@spinema.fr`
- [ ] Lien vers la politique de confidentialité dans « À propos » (demandé par Google Play), dès que son adresse publique est en ligne
- [ ] Plus tard : remplir dans la Play Console la politique de confidentialité, la sécurité des données, le public cible et le lien de suppression (réponses dans [docs/google-play.md](docs/google-play.md))
- [x] Journaux des conteneurs : effacés après 6 mois (`infra/staging/prune-logs.sh`, chaque nuit) et plafonnés à 3 × 10 Mo par service

## Améliorations connues

- `pnpm audit` : il reste deux alertes hautes sans effet sur l'app ni l'API : `plist` 3 (Expo CLI, projets iOS seulement) et `parse5` 7 (jsdom, tests seulement) ; le correctif demande une version majeure que ces outils n'acceptent pas encore. Les autres sont corrigées par des `overrides` dans `pnpm-workspace.yaml` (node-forge, esbuild de drizzle-kit, glob, minimatch, ws, vite, semver) : les retirer quand les paquets qui les tirent se mettent à jour.
- PostgreSQL 17 : la 18 est sortie, mais le passage demande de migrer les données (`pg_dump` puis restauration). À faire avant la prod, pas pressé.
- `gradle/actions` reste en v5 : la v6 met son cache sous une licence commerciale (Dependabot l'ignore).

- Node 26 (LTS depuis octobre 2026) : passer `.nvmrc`, la CI et `apps/api/Dockerfile` ensemble (Dependabot ignore les versions majeures de Node).
- TypeScript 6.0 au lieu de 7 : `typescript-eslint` ne supporte pas encore TS 7.
- `pnpm` 12 refuse les paquets publiés depuis moins de 24 h (`minimumReleaseAge`) : un `expo install` juste après une sortie peut bloquer l'installation jusqu'au lendemain.

## Étapes suivantes (voir PLAN.md §9)

4. Films + À voir
   - [x] API : proxy TMDB avec cache d'une semaine, recherche, fiche, mon « À voir », filtrage par l'âge
   - [x] Jeton TMDB sur le staging : `./scripts/set-staging-tmdb.sh`
   - [x] App : onglets (Machine, Étagère, Trouver, Moi), recherche, fiche film avec bande-annonce (ouverte dans YouTube), étagère « À voir »
   - [x] Mention TMDB dans « Moi » (texte exigé par leurs conditions)
   - [ ] Logo TMDB à côté de la mention (fichier officiel à ajouter dans `apps/mobile/assets`)
5. Collections, vu / pas vu, catégories auto
   - [x] API : films vus (par personne), collections de mon espace perso (50 au plus, noms uniques), catégories auto des films à voir (fonctions pures dans `packages/shared`)
   - [x] App : planche « Déjà vus », tampon « Je l'ai vu » sur la fiche, cartons des collections et « Ranger par » (genres, types, durées, époques, langues, réalisateurs, notes, classifications)
6. Machine en perso
   - [x] API : films de la machine (« À voir » + cartons, avec durée, genres, vus) et « À l'affiche » (un film par espace, quitte l'affiche une fois vu)
   - [x] App : télé, magnéto et rouleau animé, télécommande (source, classification, durée max, genres, déjà vus), résultat, « À l'affiche », son et vibrations
   - [ ] Son coupé en mode silencieux : Android ne le permet pas simplement (le son suit le volume « média ») ; l'interrupteur « Son » de Moi reste la solution
7. Salons — reporté à plus tard (décision du 15/12/2026), après la découverte
8. Machine en salon (séances, vetos, temps réel) — reportée avec les salons
9. Découverte
   - [x] API : tendances de la semaine, films populaires ou mieux notés par genre et décennie (filtrés par l'âge chez TMDB et dans l'API)
   - [x] App : bac de « Trouver » avec ses étiquettes (Tendances, Populaires, Mieux notés, genre, époque), défilement sans fin
10. Finitions, sauvegardes hors serveur et v1.0

- [x] Finitions de l'app : réessayer après une erreur (Machine, Étagère, Trouver), textes de chargement, TalkBack (classification lue, rôles des touches, télécommande, résultat annoncé), zones de toucher, grandes polices, images plus légères
- [ ] Lenteurs à surveiller sur de longues listes : étagère et carton dans un ScrollView (passer en FlatList au-delà de quelques centaines de films), rechargement de la Machine à chaque retour sur l'onglet
- [x] Relectures de sécurité du 21 et du 22/12/2026 : comptes, données, limites, porte du staging, CI, serveur (attaques rejouées sur une copie locale)
- [ ] Avant la prod : liens des e-mails en `https://spinema.fr/…` vérifiés par Android (App Links) plutôt que `spinema://`, qu'une autre app peut réclamer ; n'accepter que le schéma de prod sur l'API de prod
- [ ] Avec les salons : limiter les connexions temps réel par personne et les couper à la déconnexion (aujourd'hui sans effet : aucun événement n'est envoyé)
- [x] Second essai d'inscription avec une adresse déjà connue : e-mail « Tu as déjà un compte Spinema »
- [x] Comptes jamais confirmés effacés au bout d'une semaine
