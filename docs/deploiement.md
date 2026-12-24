# Déploiement et versions

Comment Spinema passe du code au téléphone : branches, staging, Google Play, secrets et sauvegardes.

## Le circuit

```
pull request ──► dev ──► preprod ──► main
                  │         │          │
             vérifications  │          ├─ APK et AAB de prod signés, release V<version>
                            │          └─ image Docker :main
                            ├─ image Docker :preprod, puis déploiement du staging
                            └─ APK « Spinema refonte », releases V<version> et preprod-latest
```

- Toutes les modifications passent par une **pull request vers `dev`**, avec la CI verte.
- **`dev` → `preprod`** quand on veut tester une version : on choisit son numéro (voir ci-dessous), puis on pousse `dev` sur `preprod`.
- **`preprod` → `main`** pour la production.
- Les builds Android prennent environ 25 minutes et ne tournent que sur `preprod` et `main`. Un build manuel sur `preprod` est possible : Actions > Android > Run workflow.

## Numéros de version

| Numéro           | Quand                                                  | Exemples |
| ---------------- | ------------------------------------------------------ | -------- |
| `V1`, `V2`, `V3` | Une vraie sortie. Avant la première, l'app est en `V0` | `V1`     |
| `V1.2`, `V2.15`  | Des fonctionnalités ou des corrections de bugs         | `V0.2`   |
| `V1.2.53`        | Un petit ajout mineur                                  | `V0.2.1` |

- Le numéro s'écrit dans `version` ([apps/mobile/app.config.ts](../apps/mobile/app.config.ts)), toujours en trois chiffres : `0.2.0` donne `V0.2`.
- Ce que la version apporte s'écrit dans [CHANGELOG.md](../CHANGELOG.md), sous un titre du même nom.
- Le build crée le tag et la page de téléchargement. **Une page par version, jamais effacée** : on peut réinstaller n'importe laquelle. Il refuse une version déjà publiée depuis un autre commit.
- Android refuse d'installer une version plus ancienne par-dessus une plus récente : il faut d'abord désinstaller l'app. Les films sont sur le serveur, ils ne sont pas perdus.
- `v0.1.0`, avec un petit v, est le tout premier build, du 6 novembre 2026. `V0.1` est l'app juste avant la refonte.

## Les variantes de l'app

| Variante      | Nom affiché     | Package                  | Où                                                |
| ------------- | --------------- | ------------------------ | ------------------------------------------------- |
| développement | Spinema dev     | `fr.spinema.app.dev`     | Expo Go, sur le PC                                |
| préprod       | Spinema préprod | `fr.spinema.app.preview` | release `V0.1`, l'app avant la refonte            |
| refonte       | Spinema refonte | `fr.spinema.app.refonte` | releases `V0.2` et suivantes, et `preprod-latest` |
| production    | Spinema         | `fr.spinema.app`         | Google Play                                       |

Chaque variante s'installe à côté des autres. Pendant la refonte, « Spinema préprod » (V0.1) et « Spinema refonte » utilisent le même staging et les mêmes comptes : **ne retirer de l'API aucune route ni aucun champ dont la V0.1 se sert**. Une fois la refonte validée, la CI reprend la variante `preview`, qui remplace la V0.1 sur le téléphone, et la variante `refonte` disparaît.

L'adresse de l'API de chaque variante vient des variables GitHub `API_URL_PREVIEW` et `API_URL_PRODUCTION`.

## Staging

- **Adresses** : `staging.<domaine>` (page web) et `api.staging.<domaine>` (API). Elles ne sont pas écrites ici : demande-les à la mainteneuse.
- **Code d'accès** : la page web demande un code, que le navigateur retient 30 jours. Le service [infra/staging/gate](../infra/staging/gate) le vérifie, et 5 essais ratés bloquent l'adresse IP pendant 15 minutes. `assetlinks.json` et l'API restent publics. Pour choisir ou changer le code : `./scripts/set-staging-code.sh` (changer le code déconnecte tout le monde).
- **E-mails** : envoyés par Brevo. `./scripts/set-staging-smtp.sh` range la clé SMTP sur le serveur et active la vérification de l'adresse à l'inscription. Les réponses arrivent sur `contact@`.
- **Films** : `./scripts/set-staging-tmdb.sh` range le jeton TMDB sur le serveur. Sans lui, la recherche et les fiches de films répondent 503.
- **La stack**, décrite dans [infra/staging/docker-compose.yml](../infra/staging/docker-compose.yml), n'écoute qu'en local sur le serveur. Le Nginx du serveur fait le HTTPS (Let's Encrypt) et le relais.
- **Déploiement** : le job « Deploy staging » de la CI envoie les fichiers et lance [infra/staging/deploy.sh](../infra/staging/deploy.sh), avec une clé SSH qui ne peut lancer que ce script.
- **Le serveur héberge d'autres services en production** : on n'ajoute qu'un fichier de site Nginx, on lance `nginx -t` avant chaque rechargement, et on ne redémarre aucun autre service.

### Mise en place (une seule fois)

1. Créer deux entrées DNS de type A, `staging.<domaine>` et `api.staging.<domaine>`, vers l'IP du serveur.
2. Lancer `./scripts/setup-staging-server.sh <domaine>`. Le script crée l'utilisateur `spinema`, le dossier de la stack et son `.env` (mot de passe de la base généré sur place), la clé de déploiement, la sauvegarde quotidienne, le site Nginx avec HTTPS, ainsi que les secrets et variables GitHub.
3. Choisir le code d'accès : `./scripts/set-staging-code.sh`.
4. Brancher les e-mails : `./scripts/set-staging-smtp.sh`.

Pour suivre les logs sur le serveur, depuis le dossier de la stack : `docker compose logs -f api`.

## Google Play

- **Signature** : la clé d'envoi se crée une fois, avec `./scripts/create-android-keystore.sh`. Garder le fichier `.jks` et son mot de passe hors du PC : sans eux, plus de mise à jour possible. Google Play signe ensuite l'app avec sa propre clé (« Signature d'application par Google Play »).
- **`assetlinks.json`** contient les empreintes des deux clés, pour que les liens d'invitation ouvrent l'app.
- **Publication** : la release `V<version>` contient le fichier `.aab`, à importer dans la Play Console (test interne, puis test fermé, puis production).

## Secrets

Les secrets sont rangés dans des **environnements GitHub protégés** :

| Environnement | Contenu                  | Branches autorisées |
| ------------- | ------------------------ | ------------------- |
| `release`     | clé de signature Android | `preprod`, `main`   |
| `staging`     | clé SSH de déploiement   | `preprod`           |

Les scripts y écrivent directement. Pour déplacer d'anciens secrets du dépôt vers ces environnements : `./scripts/move-secrets-to-environments.sh`.

## Journaux

Les journaux des conteneurs contiennent des adresses IP. Ils sont plafonnés à 3 fichiers de 10 Mo par service (`docker-compose.yml`) et, chaque nuit, [infra/staging/prune-logs.sh](../infra/staging/prune-logs.sh) efface ce qui a plus de 6 mois, comme promis dans la politique de confidentialité. Le script tourne en `root` depuis une copie installée par `setup-staging-server.sh` ; `--dry-run` montre ce qu'il effacerait.

## Sauvegardes

- Chaque nuit, [infra/backup/backup.sh](../infra/backup/backup.sh) sauvegarde la base et garde les 14 dernières copies.
- [infra/backup/restore-test.sh](../infra/backup/restore-test.sh) vérifie que la dernière sauvegarde se restaure bien, dans une base jetable.
- Le PC de la mainteneuse en garde une copie chiffrée, au cas où le serveur disparaîtrait (voir ci-dessous).

### Copie chiffrée sur le PC

Pour l'installer, depuis WSL : `./scripts/setup-backup-pc.sh`. Le script demande de choisir une phrase secrète, à ranger dans un gestionnaire de mots de passe : **sans elle, les copies sont illisibles**.

- **Le PC va chercher les copies**, toutes les heures quand WSL tourne, et rattrape celles qu'il a manquées. Le serveur n'a aucun accès au PC : il ne peut pas effacer les copies.
- **Le serveur chiffre avant d'envoyer** ([send-backups.sh](../infra/backup/send-backups.sh), GnuPG). La clé SSH du PC peut lister les sauvegardes et en recevoir une chiffrée, rien d'autre.
- **Conservation** : 14 jours, comme sur le serveur et comme promis dans la politique de confidentialité. La copie la plus récente n'est jamais effacée.
- **Alerte** : une notification Windows s'affiche si aucune copie n'est arrivée depuis plus de 3 jours.
- **Tout est dans** `~/spinema-sauvegardes` : copies, clés et scripts.

| Pour…                                             | Commande                                                   |
| ------------------------------------------------- | ---------------------------------------------------------- |
| Vérifier qu'une copie se restaure                 | `./infra/backup-pc/restore-copy.sh`                        |
| Déchiffrer la dernière copie                      | `./infra/backup-pc/restore-copy.sh --dump > base.sql.gz`   |
| Relancer la copie (si la dernière a plus de 24 h) | `systemctl --user start spinema-sauvegardes`               |
| Voir ce qui s'est passé                           | `journalctl --user -u spinema-sauvegardes`                 |
| Arrêter les copies                                | `systemctl --user disable --now spinema-sauvegardes.timer` |

Un fichier déchiffré contient les comptes : l'effacer dès qu'il a servi. Pour reconstruire un serveur, on l'importe dans une base vide avec `gunzip -c base.sql.gz | docker compose exec -T db psql -v ON_ERROR_STOP=1 -U spinema -d spinema`, avant de démarrer l'API.

Si le PC est perdu ou volé : retirer du serveur la ligne `spinema-sauvegardes-pc` de `/home/spinema/.ssh/authorized_keys`.
