# CLAUDE.md

Spinema : app Android (Expo) + API TypeScript, en monorepo pnpm. Le plan produit est dans `PLAN.md`, la charte dans `design/charte-graphique.html`, la maquette de référence dans `mockup/spinema-maquette.html`. Tout le texte visible par l'utilisateur est en français.

## Commandes

- Installer : `pnpm install` (pnpm 12 via `corepack enable pnpm`, Node 24)
- Tout vérifier : `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm build`
- Base de dev : `docker compose -f docker-compose.dev.yml up -d`
- API : `pnpm --filter @spinema/api dev` · tests : `pnpm --filter @spinema/api test`
- App : `pnpm --filter @spinema/mobile start` · ajouter un paquet natif : `cd apps/mobile && pnpm exec expo install <paquet>`
- Correctifs Expo (avertissement « Correctifs Expo disponibles » dans la CI) : `cd apps/mobile && pnpm exec expo install --fix`
- Stack complète : `docker compose up -d --build` puis `curl 127.0.0.1:3000/health`
- Nouvelle migration : modifier `packages/db/src/schema.ts` puis `pnpm db:generate`

## Conventions

- Branches : on travaille sur `dev` (branche par défaut, cible des PR) ; `dev` → `preprod` pour une version de test (APK préprod, staging) ; `preprod` → `main` pour la prod. Avant de pousser sur `preprod` ou `main` : choisir `version` dans `apps/mobile/app.config.ts` et décrire la version dans `CHANGELOG.md`.
- Versions : `V1` pour une vraie sortie, `V1.2` pour des fonctionnalités ou des corrections, `V1.2.53` pour un petit ajout (`docs/deploiement.md`). Pendant la refonte, l'API garde tout ce dont la V0.1 se sert.
- La logique de tirage, de filtres et de votes vit dans `packages/shared/src/draw.ts`, en fonctions pures testées à 100 %.
- Les paquets `@spinema/*` exportent leurs sources TypeScript ; l'API les embarque au build (tsup).
- `node-linker=hoisted` est requis par Expo (Metro).
- TypeScript reste en 6.0 tant que `typescript-eslint` ne supporte pas la 7.
- L'interface suit la charte : des objets (télé, magnéto, télécommande, cassettes), pas de cartes ni de petits titres en capitales.
- Textes : le composant `apps/mobile/src/components/Text.tsx`, jamais le `Text` de React Native (ESLint le refuse), pour que « Écriture simple » les change tous. Les réglages du téléphone sont dans `lib/comfort.ts`.
- Une touche étroite réserve la largeur de son mot le plus long (`lib/fit.ts`) : Android coupe sinon le mot n'importe où. Le titre d'une page ouverte prend la lecture de TalkBack (`lib/useReadFirst.ts`).
- L'app reste légère : pas de zod (`@spinema/shared/schemas` est pour l'API), et une police s'importe par son fichier (`@expo-google-fonts/archivo/600SemiBold`).
- Icônes : seulement celles de `apps/mobile/src/components/icons.ts`, et jamais la même pour deux sens.
- Aide de Bobine : les textes sont dans `apps/mobile/src/lib/help.ts` (chaque page, et « Toutes les questions »). Une page qui change y met à jour le sien. L'accueil et la visite passent par `lib/guide.ts`.
