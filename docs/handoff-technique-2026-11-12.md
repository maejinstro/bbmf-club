> Mise a jour du 16 novembre 2026 : voir validation-locale-2026-11-16.md pour les nouveaux resultats (67 tests backend, 35 frontend, 85 controles HTTP et cycle de compte/sessions). Les constats ci-dessous restent ceux du 12 novembre. Aucun deploiement autorise dans le lot courant.

# HANDOFF TECHNIQUE — REPRISE DU DÉVELOPPEMENT

Date : 12 novembre 2026, Europe/Brussels. Destinataire : Codex. État établi à partir des sources, de Git, de lectures SQL et de contrôles réellement exécutés. Les conclusions historiques restent limitées à leur environnement et à leur date.

## 1. Contexte technique de reprise

| Élément | Valeur vérifiée ou limite |
|---|---|
| Chemin | `C:\Users\User\Desktop\projet\CLUB\ClubWebApp_1.0` |
| Repository | https://github.com/maejinstro/bbmf-club ; origin vérifié localement |
| Branche | `main` |
| HEAD | `ec2c67462f1584d68a87c5c3d66b3a5b854c60f6` |
| Commit | Ajouter Android natif et valider la restauration — 12/11/2026 20:16:45 +01:00 |
| Git | Propre avant rédaction ; origin/main local égal à HEAD ; pas de fetch distant pendant l’audit |
| Runtime | Node v24.22.3, npm 11.19.1 ; Node imposé dans .node-version et les deux manifestes |
| Versions installées | Angular 22.2.3, NestJS 12.2.0, TypeORM 1.1.2, Ionic Angular 9.0.11, Capacitor 8.6.0 |
| Base locale | PostgreSQL 18.6 ; `club_local_20261109` ; huit migrations appliquées |
| Local prévu | Frontend http://localhost:4200 ; backend http://localhost:3100 ; Swagger http://localhost:3100/api |
| Variantes | config.js reconnaît aussi 4400 → 3100, et 4300 → 127.0.0.1:3001 ; 4401 était un contrôle visuel historique |
| Distant | https://bbmf-club.onrender.com ; API `/api/v1` ; SHA servi actuel À vérifier |
| Android | `frontend/android`, applicationId `be.bbmf.club`, minSdk 24, compileSdk/targetSdk 36 ; toolchain Gradle JDK 21 déclaré |
| iOS | Dépendances et script préparés ; aucun dossier frontend/ios présent ou suivi lors de l’inspection |
| Builds audit | Backend, frontend web et mobile réussis |
| Tests audit | Frontend 34/34 ; backend initial 66/67 avec timeout hosting, isolé 1/1 puis suite séquentielle 67/67 |

Les plages des package.json ne sont pas les versions réellement installées : utiliser le lockfile et lire les packages locaux. L’installation propre n’a pas été rejouée. Les métadonnées engines/dependencies/devDependencies des manifestes et lockfiles sont identiques.

### Commandes de lancement

Deux terminaux, après contrôle des ports occupés :

```powershell
# Terminal backend
Set-Location C:\Users\User\Desktop\projet\CLUB\ClubWebApp_1.0\backend
npm.cmd start
```

```powershell
# Terminal frontend
Set-Location C:\Users\User\Desktop\projet\CLUB\ClubWebApp_1.0\frontend
npm.cmd start -- --host 127.0.0.1 --port 4200
```

`start:dev` ajoute `--watch` ; il n’est pas indispensable. Alternative : `demarrer-local.ps1` à la racine, après compilation ; ce script démarre le backend dist existant et refuse les ports occupés. Il ne constitue pas une preuve de compilation.

Render : Build `node render-build.mjs` ; Start `cd backend && npm run start:render`. Le Start exécute migrations et bootstrap : ne pas le lancer pendant une inspection de lecture seule sur une base distante.

Configuration principale : `.node-version`, `backend/.env`, `backend/src/config/runtime.ts`, `frontend/public/config.js`, `frontend/src/environments/environment*.ts`, `frontend/capacitor.config.json`. Ne jamais afficher les secrets. `docs/render.md` conserve un exemple obsolète NODE_VERSION=24 : la valeur actuelle requise est **24.22.3**.

## 2. Dernier état fonctionnel connu

### Observations actuelles

- PostgreSQL 18.6 accessible en lecture : huit migrations sur la base fictive, 22 utilisateurs, deux saisons, 12 matchs et dix entraînements.
- GET local `3100/auth/me` et `4200/login` : **ECONNREFUSED**. Aucun démarrage effectué pendant cet audit. Ne pas conclure à une régression du code.
- GET distant `/login` : **200** ; `/api/v1` : premier timeout à cinq secondes puis **200** avec délai de quinze secondes. Cause du premier timeout non démontrée.
- GET distant `/api/v1/auth/me` et `/api/v1/users`, sans session : **401**.
- Builds réussis ; bundles initiaux web 599,63 ko et mobile 599,45 ko : avertissement au seuil 500 ko, plafond d’erreur 1 Mo non dépassé.
- Tests frontend **34/34** sur neuf fichiers. Backend : **66/67** au passage chargé, dépassement de cinq secondes de hosting.spec.ts ; **1/1** isolé puis **67/67** sur treize fichiers sans parallélisation. Aucun code changé pour faire passer ces tests.
- Fixtures hors base : volumes, relations, unicités, scores et agrégats contrôlés avec succès.
- Logs de l’audit : `tmp/audit-20261112/`. Ce dossier est ignoré par Git et n’est pas un stockage pérenne des preuves.

### Preuves historiques délimitées

- `local/recette-api.json` : passed=true, 85 contrôles/résultats, `2026-11-11T23:02:34.396Z`. Base fictive, pas Render.
- `docs/validation-production.md`, clôture du 11 novembre : activation/login/reset/nouveau login confirmés ; tentatives de réutilisation des deux liens refusées HTTP 401. Livraison courriel exclue.
- `docs/adaptation-mobile-ionic.md`, première section du 12 novembre : compilation et installation Android Studio ; login et dashboard ; arrêt forcé/relance conservant la session ; logout retirant les données ; Retour vers le lanceur puis relance sur login. Émulateur API 37 uniquement. Pas de preuve appareil physique, expiration longue, révocation distante ou iOS.
- `local/validation-restauration-render.json` : v3 passed=true, schemaEqual=true, `2026-11-12T19:15:37.041Z` ; inventaires, 15 tables/54 lignes/13 séquences égaux. Propriétaires/ACL exclus. Snapshot uniquement, pas Render vivant.
- Archive `tmp/bbmf-render-validation.dump` présente ; SHA-256 vérifié pendant cet audit : `54f2567991c0ba886b485aec8a394d5594cd9111a982ee28e3d845bad94c3b79`, identique au rapport.
- Bases `club_render_restore_validation` et `club_restore_reference_20261112_check` accessibles : volumes actuels identiques, 54 lignes chacune. Le contenu intégral et les séquences n’ont pas été recomparés aujourd’hui.

## 3. Fichiers importants

| Chemin relatif | Fonction | État | Pourquoi l’inspecter |
|---|---|---|---|
| .node-version ; backend/package.json ; frontend/package.json ; lockfiles | Runtime, scripts, versions | Cohérents | Reproduire le runtime sans mise à jour implicite |
| backend/.env | DB locale, ports, origines | Lu ; mail non configuré | Ne pas copier sur Render ni versionner |
| backend/src/main.ts ; config/hosting.ts | Middleware, API préfixée, SPA | Build et tests réussis | Diagnostiquer routes web/API en mode SERVE_FRONTEND |
| backend/src/config/runtime.ts | Validation production, DB, origines | Tests présents | Préserver HTTPS, filtrage des écritures et validation TLS |
| backend/src/auth/auth.service.ts ; auth.controller.ts ; jwt.strategy.ts | Sessions, cookies, rôles, liens | Tests et recette historique | Refresh, révocation, expiration et chemin cookie |
| backend/src/auth/mailer.service.ts ; mailer.service.spec.ts | ZeptoMail EU | Transport simulé testé | Livraison réelle absente des preuves |
| backend/src/database/data-source.ts ; migrations/ | Schéma | Huit migrations locales | Inspecter l’état distant avant toute exécution |
| backend/scripts/recette-local.mjs | Recette HTTP intégrée | Rapport historique réussi | Réservé à la base fictive ; ajoute des lignes RECETTE |
| backend/scripts/verify-render-restore.mjs | Comparateur v3 | Validation historique réussie | Lire ses modes et garde-fous avant toute restauration |
| frontend/src/app/core/services/auth.service.ts | Signaux de session, logout | Timeout logout 8 s | Préserver la perte immédiate des données protégées |
| frontend/src/app/layout/layout.component/layout.component.html | Outlet protégé | Condition isAuthenticated | Éviter le retour de statistiques après logout |
| frontend/src/app/app.routes.ts ; core/interceptors/auth.interceptor.ts | Routes et autorisation | Gardes existantes | Rejouer navigation directe et refus par rôle |
| frontend/angular.json ; public/config.js ; src/environments/environment.mobile.ts | Builds, adresse API | Web/mobile compilés | /api/v1 exactement une fois ; cible native distante |
| frontend/capacitor.config.json ; scripts/prepare-native.mjs | Transport natif et préparation | CapacitorHttp actif, bundle embarqué | Pas de server.url ; cohérence des versions natives |
| frontend/android/variables.gradle ; app/build.gradle | SDK et identifiant Android | Projet suivi | Préparer compilation et distribution |
| render-build.mjs ; backend/scripts/bootstrap-production.mjs | Build et premier administrateur | Présents | Ne pas injecter les fixtures en production |
| docs/adaptation-mobile-ionic.md ; verification-restauration-render.md | Preuves chronologiques | Résultats récents en tête | Les sections anciennes décrivent des blocages résolus |
| docs/render.md ; sauvegarder-production.ps1 | Infrastructure / sauvegarde | Guide partiellement périmé ; script Docker historique | Ne pas revendiquer une sauvegarde Render régulière |

## 4. Modifications non finalisées

Aucune modification applicative non committée au début de l’audit. Après rédaction, les deux nouveaux documents sont attendus comme non suivis. Aucun commit/push effectué par cette intervention.

| Fichier / bloc | Objectif et travail présent | Reste et validation |
|---|---|---|
| mailer.service.ts / fetch ZeptoMail | Payload EU, clé serveur, fallback | Configurer domaine/agent/expéditeur ; recevoir invitation et reset, usage unique |
| capacitor.config.json / CapacitorHttp ; auth.service.ts / logout | Transport natif et retrait immédiat de session | Physique, expiration, révocation, iOS ; ne pas assimiler build et test natif |
| prepare-native.mjs / ios | Préparation prévue sur macOS | Générer, compiler Xcode, installer, tester session |
| Sauvegardes / infrastructure | Archive restaurée et comparateur validé | Régularité hors Docker, rétention, copie indépendante et échéance |
| docs/render.md / instructions actives | Ancien guide | Corriger Node, relever SHA Live et plan actuels |
| Notifications de match | Besoin identifié, pas de chaîne démontrée | Cadrer déclencheurs/canaux, implémenter et contrôler déduplication/destinataires |

## 5. Bloquants actuels

### Blocage 1 — HTTP local non joignable

**Symptôme :** ECONNREFUSED sur 3100 et 4200.

**Cause confirmée :** absence de réponse HTTP aux adresses sondées. Processus non démarrés probable, pas démontré par un inventaire système.

**Preuves :** sondes actuelles ; DB accessible et builds réussis.

**Impact :** recette locale du HEAD impossible avant relance contrôlée.

**Prochaine action :** vérifier les ports, démarrer uniquement les composants manquants.

**Critère de résolution :** frontend /login 200 ; API /auth/me 401 sans session ; logs sans erreur DB.

### Blocage 2 — Qualification distante insuffisante

**Symptôme :** seules les pages publiques et les réponses sans session sont actuelles.

**Cause confirmée :** aucun relevé actuel du tableau de bord Render, des variables effectives et du SHA servi pendant cet audit.

**Preuves :** origin/main est une référence locale ; preuve de déploiement Node antérieure au commit Android.

**Impact :** pas de certification de version distante, d’échéance DB ou de parcours authentifié courant.

**Prochaine action :** relever le SHA Live et l’état/échéance de PostgreSQL dans Render.

**Critère de résolution :** version identifiée, continuité des données prise en charge, recette distante tracée.

### Blocage 3 — Livraison courriel non démontrée

**Symptôme :** tests simulés uniquement ; clé et expéditeur absents en local.

**Cause confirmée :** configuration locale insuffisante. DNS et configuration distante actuels À vérifier.

**Preuves :** lecture de configuration et logique fallback du MailerService.

**Impact :** récupération de compte autonome par courriel non démontrée.

**Prochaine action :** contrôler le domaine/agent Zoho et configurer les variables de façon privée.

**Critère de résolution :** messages reçus et liens réellement utilisables une seule fois.

### Anciens blocages à ne pas réintroduire

- `.git/index.lock` : refus historique, mais commits ultérieurs présents et dépôt propre. Capacité d’écriture actuelle non retestée ; ne pas modifier les ACL ni supprimer un lock sans preuve.
- Restauration : v3 passé ; anciens refus CREATEDB et différences de représentation ne sont plus des blocages établis. Ne pas changer de privilège pour résoudre un problème déjà résolu.
- Hosting : timeout initial, puis isolé et suite complète séquentielle réussis. Charge concurrente plausible, cause non démontrée ; ne pas retirer le test ni augmenter arbitrairement son délai.

## 6. Suite d’exécution des tâches

## TÂCHE 1 — Confirmer l’environnement fonctionnel

### État initial

Runtime exact et DB disponibles ; builds réussis ; ports locaux refusés ; installation propre non rejouée.

### Fichiers concernés

.node-version, backend/.env, les manifestes et lockfiles, demarrer-local.ps1, verifier-local.ps1.

### Action

Inspecter Git et les ports, démarrer les composants manquants dans deux terminaux. Prouver npm ci dans un checkout isolé pour ne pas écraser l’environnement en cours.

### Contraintes

Pas de suppression de base, de mise à jour de dépendances ou d’arrêt d’un processus non identifié. Node 24.22.3 requis.

### Validation

```powershell
node --version
# Dans un checkout isolé :
npm.cmd --prefix backend ci --include=dev
npm.cmd --prefix frontend ci --include=dev
# Après lancement :
curl.exe -i http://localhost:4200/login
curl.exe -i http://localhost:3100/auth/me
```

Lire les journaux des processus courants, pas uniquement les anciens fichiers local/*.log.

### Critère de réussite

Installations verrouillées prouvées ou limitation tracée ; /login 200, /auth/me 401 sans session, connexion DB sans erreur.

### Dépendance

Aucune.

## TÂCHE 2 — Rejouer comptes et autorisations sur le HEAD

### État initial

Recette HTTP historique de 85 contrôles et cycle de compte documentés ; pas rejoués sur HEAD pendant cet audit.

### Fichiers concernés

backend/scripts/recette-local.mjs, backend/src/auth/, backend/src/users/, frontend/src/app/core/services/auth.service.ts, app.routes.ts, local/recette-api.json.

### Action

Lire le script et confirmer la base fictive. Rejouer les cinq rôles et les refus. Avec un nouveau compte de test, tester activation, login, reset, nouveau login, ancien mot de passe refusé et double usage des deux liens refusé. Prévoir l’utilisateur pour saisir et valider les nouveaux mots de passe.

### Contraintes

Le script ajoute des lignes RECETTE et réécrit certaines valeurs de fixtures : jamais sur Render ni sur des membres réels. Aucun secret ou jeton dans les documents.

### Validation

```powershell
Push-Location backend
node scripts/recette-local.mjs
Pop-Location
```

Lire passed/checks et les résultats réels ; compléter dans l’interface et examiner les requêtes et logs pendant chaque étape.

### Critère de réussite

85/85, cycle complet du compte, refus attendus par rôle et aucune donnée protégée après logout/Retour.

### Dépendance

Nécessite TÂCHE 1 validée.

## TÂCHE 3 — Confirmer version distante et continuité des données

### État initial

URL Render accessible ; SHA et échéance inconnus ; snapshot restauré validé ; sauvegarde régulière non démontrée.

### Fichiers concernés

render-build.mjs, backend/scripts/bootstrap-production.mjs, backend/src/config/runtime.ts, docs/render.md, backend/scripts/verify-render-restore.mjs, docs/verification-restauration-render.md, sauvegarder-production.ps1.

### Action

Relever SHA Live, Node, région, base et échéance dans Render. Vérifier sans exposer leurs valeurs les secrets, le retrait du mot de passe initial, l’origine HTTPS, CORS, proxy et connexion DB. Décider de la cible durable avant l’échéance du test ; comparer les offres au moment du choix sans imposer un ancien budget. Préparer sauvegarde adaptée, rétention et copie indépendante ; restaurer uniquement dans une base de contrôle isolée.

### Contraintes

Aucun service payant ni migration de fournisseur sans décision explicite. Ne pas réactiver Docker. Ne pas modifier les privilèges globaux, écraser les bases de contrôle, perdre l’archive ou remplacer le rapport positif inutilement.

### Validation

```powershell
git rev-parse HEAD
git rev-parse origin/main
node --check backend/scripts/verify-render-restore.mjs
```

Si une nouvelle comparaison est nécessaire, lire auparavant les garde-fous du script. Commande du contrôle canonique historique :

```powershell
node backend/scripts/verify-render-restore.mjs --canonical=true --reference-database=club_restore_reference_20261112_check
```

Ce mode peut restaurer une référence si elle est vide ; ne pas l’exécuter comme une simple sonde réseau. Vérifier la nouvelle archive indépendamment si elle est renouvelée. Égalité du snapshot ≠ égalité de Render vivant.

### Critère de réussite

SHA et base identifiés, échéance prise en charge, sauvegarde/restauration prouvées pour la cible retenue ; aucun secret journalisé ni service cassé.

### Dépendance

Nécessite TÂCHE 1 validée ; tout nouveau déploiement applicatif attend aussi TÂCHE 2 validée.

## TÂCHE 4 — Terminer les courriels transactionnels

### État initial

API ZeptoMail EU intégrée ; tests avec fetch simulé ; domaine bbmf.be acheté mais état DNS/agent actuel inconnu.

### Fichiers concernés

backend/src/auth/mailer.service.ts, mailer.service.spec.ts, auth.service.ts, backend/.env.example, docs/zeptomail.md.

### Action

Contrôler le domaine/agent Zoho et les valeurs DNS actuelles. Configurer clé et EMAIL_FROM directement côté serveur. Envoyer invitation et reset à une adresse de test autorisée, puis contrôler réception et consommation unique.

### Contraintes

Pas de clé dans Git, frontend ou conversation. Conserver les enregistrements Infomaniak existants sauf nécessité démontrée ; ne pas inventer les valeurs Zoho. Réponse API acceptée ≠ réception. L’utilisateur saisit les mots de passe.

### Validation

```powershell
Push-Location backend
npm.cmd test -- src/auth/mailer.service.spec.ts src/auth/auth.reset.spec.ts
Pop-Location
```

Compléter avec réception réelle, traces fournisseur non sensibles, login et refus des liens consommés ; vérifier aussi le fallback en cas d’échec.

### Critère de réussite

Invitation et reset reçus sur la bonne origine, nouveau login réussi, réutilisations refusées et traitement administratif préservé.

### Dépendance

Nécessite TÂCHE 2 validée et origine distante confirmée dans TÂCHE 3.

## TÂCHE 5 — Qualifier les sessions natives

### État initial

Émulateur Android documenté comme validé ; appareil physique, expiration/révocation et iOS non prouvés.

### Fichiers concernés

frontend/capacitor.config.json, scripts/prepare-native.mjs, src/environments/environment.mobile.ts, src/app/core/services/auth.service.ts, src/app/layout/layout.component/layout.component.html, android/, docs/adaptation-mobile-ionic.md.

### Action

Rejouer Android sur appareil physique ; tester session après arrêt forcé, expiration, révocation serveur, logout en ligne/hors réseau, Retour et relance. Sur Mac, générer iOS, compiler dans Xcode, installer et tester la même matrice.

### Contraintes

Préserver cookies HttpOnly/Secure, TLS et filtrage d’origine ; pas d’affaiblissement web pour contourner un problème natif. Garder bundle embarqué sans server.url et apparence validée. Autorisations USB et mots de passe par l’utilisateur.

### Validation

```powershell
Push-Location frontend
node scripts/prepare-native.mjs android --check
npm.cmd run mobile:android
# Dans android, après configuration du JDK/SDK :
# .\gradlew.bat assembleDebug --no-daemon
Pop-Location
```

Sur Mac uniquement : `npm ci --include=dev` puis `npm run mobile:ios` dans frontend, et compilation/installation via Xcode. Le check JavaScript ne valide pas les outils natifs.

### Critère de réussite

Installation et matrice de session réussies sur les plateformes livrées, aucune donnée protégée après logout/révocation. Plateforme différée uniquement par décision explicite, statut PARTIAL.

### Dépendance

Nécessite TÂCHE 2 validée et backend distant confirmé dans TÂCHE 3.

## TÂCHE 6 — Cadrer puis réaliser les notifications de match

### État initial

Besoin connu ; aucune chaîne démontrée dans les sources inspectées.

### Fichiers concernés

backend/src/club/, backend/src/matchs/, backend/src/auth/mailer.service.ts, frontend/capacitor.config.json, frontend/src/app/ ; nouveaux fichiers après cadrage seulement.

### Action

Confirmer déclencheurs, destinataires, canaux mail/push, horaires et préférences. Définir si le push appartient à la première livraison ou à une phase suivante. Implémenter le périmètre accepté avec gestion des erreurs et déduplication.

### Contraintes

Pas d’envoi aux membres réels pendant les tests ; adresses/appareils de test autorisés. Aucun fournisseur payant choisi implicitement ; respecter les droits et la confidentialité.

### Validation

Créer uniquement les tests ciblés justifiés : événement de match → un message attendu, bons destinataires, répétition sans doublon, refus par rôle et échec fournisseur traité. Exécuter les suites des modules modifiés et les tests mailer si réutilisé. Les noms de tests futurs sont À vérifier : aucune commande fictive à annoncer.

### Critère de réussite

Périmètre accepté et notification complète observée ; sinon dette explicitement acceptée, état PARTIAL/NOT TESTED.

### Dépendance

Nécessite TÂCHE 4 validée pour le mail ; nécessite aussi TÂCHE 5 validée si push natif retenu.

## TÂCHE 7 — Recette finale et non-régression

### État initial

Lots validés individuellement ; pas de certification globale déduite de tests unitaires seuls.

### Fichiers concernés

verifier-local.ps1, backend/src/**/*.spec.ts, frontend/src/**/*.spec.ts, backend/scripts/recette-local.mjs et documents de validation.

### Action

Exécuter la matrice finale de la section 8 sur des cibles identifiées. Distinguer base fictive et distante. En cas de timeout chargé, conserver le premier résultat puis rejouer isolément/séquentiellement ; ne pas supprimer le test.

### Contraintes

Pas de recette de fixtures sur production ni de destruction de données. Tester les plateformes effectivement livrées avec les exclusions acceptées explicites.

### Validation

Commandes de la section 8, puis parcours manuel complet sur le SHA Render identifié et les plateformes retenues.

### Critère de réussite

Builds et suites requis réussis, migrations cohérentes, workflow et refus par rôle observés, aucune régression critique et continuité DB traitée.

### Dépendance

Nécessite TÂCHES 2, 3 et 4 validées ; TÂCHES 5 et 6 validées ou périmètre différé explicitement accepté.

## TÂCHE 8 — Documenter et préparer la livraison

### État initial

Guides chronologiques, exemple Node périmé, deux documents d’audit nouveaux.

### Fichiers concernés

docs/render.md, DEPLOIEMENT.md, documents mobile/restauration/validation/ZeptoMail, les deux présents livrables et .gitignore.

### Action

Séparer état courant et historique, corriger Node dans les instructions actives, conserver les preuves et limites. Vérifier le diff puis commit/push du lot validé ; relever SHA et déploiement résultant. Aucun nettoyage de base ou archive sans décision de conservation.

### Contraintes

Pas de nettoyage esthétique avant validations. Si index.lock est refusé, ne pas modifier les ACL ni contourner la restriction : terminal utilisateur ou GitHub Desktop dans le bon dossier. Ne jamais revendiquer un commit/push non observé.

### Validation

```powershell
git diff --check
git status --short
git diff --stat
git log -1 --oneline
```

Vérifier les exclusions backend/.env, local/, tmp/, backups/, node_modules, dist et la liste exacte à committer ; contrôler Live après push.

### Critère de réussite

Documents cohérents, aucun secret ajouté, commit/push prouvés, working tree expliqué et SHA distant identifié.

### Dépendance

Nécessite TÂCHE 7 validée pour la livraison applicative. Les seuls documents d’audit peuvent être committés indépendamment après revue.

## 7. Règle de modification et validation après chaque tâche

Inspecter avant de modifier. Préférer une modification locale ; conserver architecture, conventions, apparence et compatibilité des données. Ne pas réécrire un fichier complet, changer de technologie, supprimer un fichier/table ou modifier des droits sans nécessité démontrée et analyse des dépendances.

Après chaque tâche : test ciblé, lecture des erreurs et logs, régressions liées, mise à jour de l’état. États d’exécution autorisés : **DONE, FAILED, BLOCKED, PARTIAL, NOT TESTED**. Ne pas commencer une tâche dépendante avant validation suffisante du prérequis. Les états fonctionnels du rapport développeur sont distincts de ces états d’exécution.

## 8. Tests finaux

Sous Node 24.22.3, avec TEMP/TMP vers un dossier accessible, commandes dans les sous-projets correspondants :

```powershell
# backend
npm.cmd run build
npm.cmd test -- --no-file-parallelism
# frontend
npm.cmd run build
npm.cmd test -- --watch=false
npm.cmd run build:mobile
# racine
node backend/scripts/verify-fixtures.mjs
# Base fictive locale uniquement, backend démarré :
# cd backend ; node scripts/recette-local.mjs
```

- Installation propre dans un checkout isolé ; versions et lockfiles.
- Démarrage, ports, logs et connexion DB ; ne pas conclure sur Hello World seulement.
- Lire version/table migrations avant toute exécution et vérifier le schéma, pas seulement le nombre huit.
- Activation, login, refresh, logout, reset, nouveau login, ancien mot de passe refusé, liens rejoués refusés ; limites de débit sans bloquer les vrais membres.
- Cinq rôles : profils tiers, administration, saisons et confidentialité financière.
- Routes principales, F5, login → dashboard → écrans autorisés, erreurs réseau ; données absentes après logout/Retour.
- Android/iOS retenus : session à froid, expiration, révocation et réseau coupé.
- Courriels/notifications reçus avec bons destinataires, pas seulement acceptation API.
- HTTPS, SHA Live, base disponible sur la période retenue, sauvegarde restaurée et rétention connue.

`backend/test` n’existe pas dans le dépôt inspecté malgré un script test:e2e : ne pas présenter ce script comme preuve E2E disponible. La recette HTTP intégrée existante est scripts/recette-local.mjs. N’ajouter un E2E que pour un besoin de régression précis.

## 9. Definition of Done

Fonctionnalités obligatoires implémentées et périmètre explicite ; scénarios critiques réellement testés ; P0 de livraison résolus ; builds et workflow complet réussis sur la version identifiée ; secrets correctement gérés ; données restaurables ; aucune régression critique connue. Les restes sont facultatifs ou acceptés comme dette. Ce handoff ne déclare pas le projet terminé.

## 10. État final à produire / ordre de reprise

| Ordre | Tâche | Priorité | État actuel | Dépendance | Critère de réussite |
|---:|---|---|---|---|---|
| 1 | Environnement reproductible | P1 | PARTIAL | Aucune | Installation contrôlée, 4200=200, API protégée=401 |
| 2 | Comptes et cinq rôles sur HEAD | P0 livraison | PARTIAL | 1 | 85/85 et cycle de compte complet |
| 3 | Version et continuité DB distante | P0 livraison | PARTIAL | 1 ; déploiement après 2 | SHA/échéance connus, sauvegarde restaurable |
| 4 | Courriels réels | P1 | PARTIAL | 2, 3 | Invitation/reset reçus et liens à usage unique |
| 5 | Qualification native | P1 | PARTIAL | 2, 3 | Physique/iOS et sessions validés ou report accepté |
| 6 | Notifications de match | P1 | NOT TESTED | 4 ; 5 si push | Périmètre et livraison dédupliquée prouvés |
| 7 | Recette finale | P0 livraison | NOT TESTED | 2–6 selon périmètre | Matrice finale sans régression critique |
| 8 | Documents et livraison | P1 | PARTIAL | 7 pour application | Diff sans secret, commit/push et Live observés |

## Première action exacte de la prochaine session

Depuis `C:\Users\User\Desktop\projet\CLUB\ClubWebApp_1.0`, exécuter `curl.exe -i http://localhost:3100/auth/me` avant toute modification pour confirmer si le backend local est désormais démarré ; HTTP 401 est attendu sans session.
