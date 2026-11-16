# Reprise ClubWebApp sur Mac et Xcode

## 1. Périmètre et état de départ

Préparé le 16 novembre 2026. Lire également reprise-2026-11-16.md et
notifications-matchs.md. Le code applicatif connu est le commit
4cfc3bb133f0b07a501bbae8fff86a610e6d8369 sur maejinstro/bbmf-club/main.
Les présents documents et le script check-mac-ios.mjs sont des ajouts locaux :
ne pas supposer qu'un clone GitHub les contient tant qu'ils ne sont pas publiés.

Le dossier frontend/ios n'existe pas encore dans les sources inspectées.
Cette préparation ne constitue ni une compilation Xcode, ni une validation sur
simulateur/iPhone. Pas de déploiement, TestFlight ou publication App Store.
Ne pas copier les dossiers node_modules, dist, .angular ou les caches Windows.
Ne pas copier de secrets dans Git ou dans une conversation.

## 2. Compatibilité du Mac connu

Informations précédemment fournies par l'utilisateur, à confirmer sur le poste :
MacBook Pro 13 pouces 2019, deux ports Thunderbolt 3, Intel Core i5, 8 Go RAM.
Apple identifie ce modèle comme MacBookPro15,4 ; son dernier système officiellement
compatible est macOS Sequoia. Sequoia prend explicitement ce modèle en charge.

Capacitor 8 exige Xcode 26.0 minimum. La matrice Apple autorise Xcode 26.0 à 26.3
sous Sequoia 15.6. C'est une voie de travail compatible sur le papier pour ce Mac.
Le macOS actuellement installé, la place disque, Xcode et les runtimes sont inconnus.
Ne pas lancer de mise à niveau système automatiquement. Ne pas installer « le dernier
Xcode » sans vérifier ses exigences : les versions plus récentes peuvent exiger Tahoe,
non officiellement compatible avec ce modèle. Les versions adaptées sont disponibles
dans les téléchargements Apple Developer avec connexion Apple si nécessaire.

8 Go : risque de lenteur par mémoire limitée, interprétation à mesurer ; utiliser
un seul simulateur et fermer les applications inutiles. Ce n'est pas une preuve
d'impossibilité de compiler. Vérifier que le runtime iOS choisi fournit une
architecture utilisable sur ce Mac Intel ; ne pas imposer arm64 ou Rosetta au hasard.
Un iPhone dont l'OS serait trop récent pour ce Xcode peut rester incompatible avec
le débogage : relever les versions exactes avant de conclure.

### 2.a. Contrôle initial, sans secrets

```bash
sw_vers
uname -m
sysctl -n hw.model
xcode-select -p
xcodebuild -version
xcrun simctl list runtimes
node --version
npm --version
git --version
```

Ne pas publier le numéro de série, la liste complète des appareils personnels,
les jetons Apple/GitHub ni les clés. Relever seulement modèle/OS/Xcode/runtime.
Ouvrir Xcode pour terminer ses étapes de première ouverture/licence et installer
un runtime iOS adapté si nécessaire. Les Command Line Tools seuls ne remplacent
pas Xcode complet. Vérifier le chemin sélectionné avant tout changement système.

## 3. Récupération sûre du dépôt et des fichiers de reprise

Utiliser GitHub Desktop sur Mac ou git avec l'authentification GitHub existante.
Choisir le répertoire réel du Mac : le chemin Windows n'y existe pas.

```bash
mkdir -p "$HOME/Projects"
cd "$HOME/Projects"
git clone https://github.com/maejinstro/bbmf-club.git
cd bbmf-club
git status --short
git log -1 --oneline
git switch -c validation-ios-2026-11-16
```

Si le dépôt existe déjà, ne pas recloner au-dessus ni forcer un checkout : lire
status/diff, préserver les changements et vérifier la branche avant une mise à jour.
La création de branche doit utiliser un autre nom si ce nom existe déjà.
Ne pas pousser sur main : Render peut être raccordé à cette branche.

Transférer aussi les fichiers de reprise non publiés : ce document,
reprise-2026-11-16.md, prompt-reprise-mac-2026-11-16.txt et
frontend/scripts/check-mac-ios.mjs. Les chemins relatifs doivent être conservés.
Les rapports local/, comptes de test et archives backups/ sont ignorés par Git ;
le Mac n'en disposera pas automatiquement. Aucune nécessité de transférer la base
Windows pour compiler l'app iOS. Pour une API locale Mac, prévoir un chantier séparé
de configuration/fixtures, sans réutiliser une URL Render par erreur.

## 4. Dépendances et précontrôle

Le projet impose Node 24.22.3, npm 11.19.1 dans les métadonnées actuelles.
Installer la version exacte avec le gestionnaire déjà choisi sur le Mac ou le
programme officiel adapté à Intel ; ne pas modifier globalement le système sans
en informer l'utilisateur. Pas de migration de versions Ionic/Capacitor dans ce lot.

```bash
cd "$HOME/Projects/bbmf-club/frontend"
node --version
npm --version
npm ci
node scripts/check-mac-ios.mjs
```

Le contrôle est en lecture : modèle/OS, Xcode sélectionné, runtime disponible,
Node exact et paquets Capacitor attendus. Codes : 0 contrôles passés, 1 prérequis
manquant, 2 poste non Mac. Il n'installe rien et ne vérifie pas la signature/APNs.
Son syntaxe et son refus sur Windows ont seulement été vérifiés ici ; exécution
sur Mac non réalisée. Ne pas prendre un code 0 pour une qualification native.

Capacitor 8 utilise Swift Package Manager par défaut. Le template SPM est présent
dans le CLI 8.6.0 installé. Ne pas installer CocoaPods systématiquement ni suivre
un ancien guide qui impose un workspace Pods. Si un plugin nécessite CocoaPods,
documenter le motif et adapter le workflow après inspection.

## 5. Génération et ouverture Xcode

Depuis frontend, une fois les prérequis satisfaits :

```bash
npm run mobile:ios
npx --no-install cap open ios
```

Le script existant compile production,mobile, génère la plateforme si absente,
puis synchronise. Il refuse Windows. Il ne compile pas dans Xcode, ne signe pas
et ne valide pas les notifications. Le template inspecté prévoit
ios/App/App.xcodeproj et le scheme à confirmer via la commande suivante :

```bash
xcodebuild -list -project ios/App/App.xcodeproj
xcrun simctl list runtimes
```

Exemple de compilation simulateur, après confirmation du projet et du scheme App :

```bash
xcodebuild -project ios/App/App.xcodeproj -scheme App \
  -configuration Debug -sdk iphonesimulator \
  -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath ../tmp/xcode-derived-data \
  CODE_SIGNING_ALLOWED=NO build
```

Ne pas ajouter -allowProvisioningUpdates ou d'upload dans une commande de recette
simulateur. Si le projet généré diffère, lire sa structure au lieu de forcer ces
chemins. Lancer ensuite le simulateur via Xcode/Run avec un appareil réellement
disponible. Le simulateur n'exige pas une signature de distribution.

### 5.a. Signature et iPhone

Dans Signing & Capabilities, vérifier le bundle be.bbmf.club et la Team choisie.
Ne pas changer l'identifiant natif en silence si ce bundle est indisponible dans
le compte Apple. L'utilisateur se connecte lui-même à son Apple Account.
Une Personal Team permet certains tests personnels avec limites de provisioning ;
elle ne doit pas être présentée comme donnant accès à toutes les capacités.
Vérifier les droits de la Team pour Push Notifications/APNs avant de promettre un
test push réel. Aucun achat/adhésion n'est autorisé automatiquement par ce guide.

Sur iPhone : confiance et Developer Mode si demandés, puis test avec OS supporté
par Xcode. Ne pas inclure l'identifiant de l'appareil ni les profils privés dans Git.

## 6. Destination API : attention avant de tester

frontend/src/environments/environment.mobile.ts cible actuellement
https://bbmf-club.onrender.com/api/v1. Le simulateur iOS peut donc contacter la base
distante via cette API. La compilation n'est pas un déploiement, mais une recette
modifiante sur cette cible écrit sur le distant : elle n'est pas autorisée par la
consigne actuelle de tests locaux sans mutation Render.

Choisir et documenter une configuration de recette sûre avant toute connexion
créant une session ou toute écriture ; ne pas modifier la cible mobile partagée
en silence. Un iPhone ne rejoint pas le Mac via son propre localhost ; définir une
adresse accessible et une configuration de développement limitée si nécessaire.
Conserver TLS et le filtrage d'origine ; ne pas désactiver ATS globalement pour
masquer un problème réseau. CapacitorHttp est déjà activé, sans server.url distant.

## 7. Push iOS : configuration et preuve séparées

L'architecture actuelle utilise le jeton APNs natif sur iOS, FCM sur Android.
Ne pas ajouter Firebase iOS et convertir les callbacks en jetons FCM : le serveur
actuel attend un jeton APNs pour platform=ios. Le plugin est déjà au lockfile.

1. Ajouter la capacité Push Notifications et vérifier l'entitlement aps-environment
   et le profil de développement approprié. Pas d'activation automatique de toutes
   les capacités Background Modes : ce lot utilise des alertes, pas un traitement
   silencieux garanti en arrière-plan.
2. Dans ios/App/App/AppDelegate.swift, ajouter les deux callbacks du README local
   node_modules/@capacitor/push-notifications/README.md : succès et échec
   d'enregistrement doivent être transmis à Capacitor. Préserver les méthodes
   existantes, liens et scene lifecycle du template ; ne pas remplacer tout le fichier.
3. Côté backend de TEST autorisé : PUSH_NOTIFICATIONS_ENABLED=true, APNS_KEY_ID,
   APNS_TEAM_ID, APNS_PRIVATE_KEY et APNS_ENVIRONMENT=sandbox pour la signature
   de développement correspondante. Le serveur utilise be.bbmf.club comme topic.
   Aucun secret dans le client ni dans le prompt ; .p8/profils privés hors Git.
4. Demander l'autorisation via Mon profil ; vérifier l'enregistrement du bon
   compte/session et les préférences. Aucun envoi à l'ensemble des membres.
5. Tester un événement ciblé sur un compte QA et prouver sa réception. Un statut
   fournisseur sent ne prouve pas la livraison. simctl push injecte une notification
   locale de test ; cela ne valide pas le trajet serveur/APNs. La prise en charge
   APNs réelle d'un simulateur dépend du Mac/runtime : la vérifier avant de conclure.

## 8. Grille de recette native à renseigner

| Contrôle | Résultat requis et preuve |
|---|---|
| Premier lancement | Écran non vide, assets embarqués, aucune erreur WebView pertinente |
| Authentification QA | Login puis page protégée ; bon utilisateur et rôle |
| Relance | Arrêt forcé/relance, renouvellement de session cohérent |
| Logout en ligne/hors ligne | Données privées retirées, pas de reconnexion implicite après retour réseau |
| Expiration/révocation | Ancien accès et refresh refusés ; distinguer simulation d'expiration et durée réelle |
| Réseau coupé | Erreur compréhensible, saisie conservée, boutons réutilisables, pas de doublon métier |
| Navigation | Match, détail/feuille, profil, club ; refus des routes réservées |
| Rendu iOS | Safe areas, clavier, champs, défilement, rotation, zoom et contraste |
| Permissions push | Refus, accord, retrait dans Réglages, préférences et changement de compte |
| Réception push | Premier plan, arrière-plan, app arrêtée, clic à froid vers le bon match |
| Destinataires | Joueur hors feuille et session révoquée exclus ; textes de verrouillage génériques |
| Durée | Noter durée réellement observée, version/build/OS, pas « sessions prolongées » sans mesure |

Fin de séance : relever SHA, Xcode/macOS/runtime, bundle ID, destination API, tests
et limites, puis git status/diff. Ne pas versionner DerivedData, node_modules,
builds, secrets ou fichiers utilisateur Xcode. Examiner le .gitignore généré.
Faire une branche dédiée si publication demandée. Pas de merge main/TestFlight/store.

## 9. Sources officielles et niveau de preuve

Consultées le 16 novembre 2026 :
- https://capacitorjs.com/docs/getting-started/environment-setup : Capacitor 8,
  Xcode 26 minimum, SPM par défaut.
- https://developer.apple.com/xcode/system-requirements : matrice Xcode/macOS.
- https://support.apple.com/en-ph/120282 : compatibilité Sequoia.
- https://support.apple.com/en-ca/108052 : modèle 2019 deux ports et système compatible.
- https://capacitorjs.com/docs/apis/push-notifications : callbacks et capacité Push.
- https://developer.apple.com/help/account/basics/about-your-developer-account : Personal Team.
- https://developer.apple.com/programs/whats-included/ : capacités Apple Developer Program.

Fiabilité Z pour les fichiers inspectés et exigences documentées. Compatibilité
effective du poste, performance, compilation et réception iOS NON VALIDÉES jusqu'à
exécution sur le Mac. Recontrôler les sources si les versions changent.
