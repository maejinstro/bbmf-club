# Qualification Mac/iOS — 16 novembre 2026

**État final : recette simulateur clôturée. Dix scénarios natifs validés : neuf
réussis dans la suite complète, puis le scénario coach-joueur réussi après
correction de l'attente d'ouverture du menu XCTest. 46 tests frontend réussis.
Signature sur iPhone et réception APNs réelle reportées au choix de l'utilisateur.**

Les sections ci-dessous retracent les étapes de la séance. Le bilan de clôture
en fin de document remplace les états intermédiaires « non clôturé » et les
limitations corrigées par la recette XCUITest.

## Sources et état Git

Reprise du prompt fourni dans Documents, copié dans docs avec le guide Mac et le
script de contrôle dans frontend/scripts. Le document reprise-2026-11-16.md est
absent du dépôt et des fichiers trouvés dans Documents ; il n'a pas été reconstitué.
Notifications-matchs.md et le guide Mac ont été lus.

Dépôt : /Users/maejinstro/Documents/bbmf-club.
Origine : https://github.com/maejinstro/bbmf-club.git.
SHA initial : 4cfc3bb133f0b07a501bbae8fff86a610e6d8369.
Branche créée : codex/validation-ios-2026-11-16.
Le fichier non suivi .DS_Store préexistant a été conservé. Aucun push ni commit.

## Résultats observés

- MacBookPro15,4, Intel x86_64, 8 Gio de RAM.
- macOS 15.8.2, build 24H232. Environ 14 Gio disponibles avant installation Node.
- Xcode complet absent des emplacements inspectés ; sélection active :
  /Library/Developer/CommandLineTools. xcodebuild et simctl indisponibles.
- Node et npm absents du PATH initial. Archive officielle Intel Node 24.22.3
  téléchargée et extraite dans local/tooling/node-v24.22.3-darwin-x64 (ignoré par Git).
  Aucune installation globale ni modification du PATH permanent.
- SHA-256 de l'archive conforme à SHASUMS256.txt officiel :
  977614af0504c81045e7fd85596dbca0e5f951b96681516dadafedcca8c447f7.
- Node v24.22.3 et npm 11.19.1 vérifiés.
- npm ci réussi : 415 paquets. Avertissement npm sur les scripts d'installation
  de cinq dépendances ; aucune approbation globale ajoutée.
- Syntaxe du script de contrôle valide. Exécution hors sandbox : code 1,
  seuls Xcode complet, Xcode >=26 et runtime iOS échouent. Capacitor core/CLI/iOS
  8.6.0 et push-notifications 8.1.3 conformes. Rapport privé :
  local/precontrole-mac-ios-2026-11-16.json.
- npm run build:mobile réussi hors sandbox : assets dans frontend/dist/mobile.
  Avertissement budget initial : 507,61 kB pour un seuil de 500 kB (non bloquant).
  Première tentative dans la sandbox arrêtée avec code 134 ; cause non établie.
- Projet iOS non généré : prérequis Xcode non satisfaits. Compilation native,
  lancement simulateur, signature, callbacks AppDelegate et APNs non validés.

## Reprise après installation Xcode

La matrice Apple consultée indique Xcode 26.3 compatible avec macOS Sequoia 15.6
et suivants : https://developer.apple.com/xcode/system-requirements.
Prévoir de l'espace disque pour Xcode, son extraction et un runtime iOS compatible
Intel avant installation. Aucun fichier utilisateur n'a été supprimé et aucune
mise à niveau système ni installation Xcode n'a été lancée.

Depuis la racine, pour utiliser le Node local dans le terminal courant :

```sh
export PATH="$PWD/local/tooling/node-v24.22.3-darwin-x64/bin:$PATH"
cd frontend
node scripts/check-mac-ios.mjs
```

Après installation et première ouverture de Xcode, vérifier la sélection développeur,
la version et le runtime. Quand le précontrôle passe, exécuter npm run mobile:ios,
puis npx --no-install cap open ios. Inspecter le projet SPM généré et ajouter les
callbacks push Capacitor sans remplacer AppDelegate. Compiler le scheme confirmé
pour simulateur avec CODE_SIGNING_ALLOWED=NO, sans mise à jour de provisioning.

## Recette sûre avant lancement connecté

La configuration mobile partagée cible https://bbmf-club.onrender.com/api/v1.
Aucun lancement, login ou appel de recette à cette cible n'a été effectué.
Pour qualifier les sessions et rôles, préparer séparément une API locale sur
loopback, une base fictive locale et des comptes QA ; ajouter une configuration
Angular de recette explicite en préservant la cible mobile partagée. Vérifier
l'URL compilée avant lancement et exclure tout trafic vers Render. Définir un
transport local compatible iOS sans désactivation globale d'ATS. Cette configuration
et ce backend restent à réaliser ; la compilation seule n'en dépend pas.

La recette APNs nécessite ensuite une Team/capacité et des clés serveur de test,
sans secrets dans Git. Réception réelle et clic à froid restent non testés.
Aucune modification Render/base distante, aucun déploiement, merge, TestFlight
ou App Store.

## Reprise avec contrôle de Xcode

Les observations suivantes remplacent les blocages Xcode constatés initialement :
Xcode a été trouvé dans /Users/maejinstro/Downloads/Xcode.app, version 26.2
(build 17C52). La sélection système reste sur CommandLineTools ; les commandes
utilisent DEVELOPER_DIR explicitement, sans modification globale.

Le projet frontend/ios/App/App.xcodeproj a été généré par npm run mobile:ios,
synchronisé avec SPM et ouvert dans l'interface Xcode. Le scheme App a été confirmé,
les paquets Swift résolus en Capacitor 8.6.0. Les deux callbacks d'enregistrement
APNs sont ajoutés à AppDelegate en conservant le cycle de vie et SceneDelegate.
Aucune Team n'est configurée ; la capacité et le provisioning push restent à qualifier.

Compilation native simulateur réussie avec CODE_SIGNING_ALLOWED=NO. Journal privé :
local/xcode-build-2026-11-16.log. Runtime disponible : iOS 26.3, version 26.3.1,
architectures x86_64 et arm64 annoncées. Un seul iPhone 17 Pro a été démarré.

Une lecture du code a révélé un POST /auth/refresh automatique dès le lancement.
Pour éviter Render, la configuration distincte mobile-preview cible uniquement
https://127.0.0.1:9443/api/v1. La configuration mobile partagée demeure inchangée.
Le backend loopback n'est pas démarré : cet aperçu teste volontairement le rendu
hors ligne. Aucun assouplissement ATS ni secret n'a été ajouté.

Commandes réutilisables depuis frontend avec le Node local dans PATH :

```sh
npm run mobile:ios:preview
```

Puis compiler le scheme App pour simulateur depuis Xcode. Cette commande attend
que le projet iOS soit déjà généré. Attention : npm run mobile:ios reconstruit la
configuration mobile Render ; relancer mobile:ios:preview avant toute recette.
L'aperçu a été copié dans le projet natif puis recompilé avec succès ; journal :
local/xcode-preview-build-2026-11-16.log. L'absence de l'URL Render et la présence
de l'URL loopback ont été contrôlées dans les assets de l'app compilée.

### Résultat du lancement

Le précontrôle exécuté avec DEVELOPER_DIR effectif passe (code 0).
L'app be.bbmf.club a été installée et lancée sur le simulateur iPhone 17 Pro.
Observation visuelle finale : en-tête BMF Bruxelles, formulaire Connexion au Club,
champs utilisateur/mot de passe, bouton Se connecter et lien Mot de passe oublié
visibles. Aucun identifiant saisi ni connexion effectuée. Premier lancement très
lent, écran blanc transitoire puis formulaire visible après relance diagnostique.
Des interruptions WebKit/GPU apparaissent dans les logs ; leur causalité et la
performance après stabilisation du simulateur restent à qualifier. Ne pas conclure
à un crash applicatif à partir de l'écran blanc seul.

Signature/Team, capacité Push, réception APNs, backend local, sessions/roles,
clavier/rotation, relances répétées et performance restent non validés. Xcode est
ouvert sur le projet natif et le simulateur affiche le formulaire de connexion.
Logs et échantillon diagnostic restent dans local/ ignoré. Aucun merge ni push.

## API locale préparée après le retour utilisateur

PostgreSQL 18.2 installé via Homebrew, cluster dédié dans local/postgres/data,
port 55432 sur 127.0.0.1, SCRAM et rôle applicatif non superuser. Neuf migrations
appliquées et fixtures fictives insérées. Backend compilé et démarré en écoute
loopback sur 3100, courriels et notifications externes désactivés.

Relais HTTPS local sur 9443 opérationnel avec certificat IP/localhost de sept jours,
clé locale privée et certificat approuvé uniquement dans les simulateurs de recette.
Aucun changement ATS, trousseau Mac ou Render. Configuration mobile-preview
inchangée : elle atteint désormais un vrai backend local.

Contrôles réussis : 85 contrôles HTTP métier, six groupes de sessions/comptes et
recette HTTPS des cinq rôles avec origine capacitor://localhost, profil, refresh,
logout, chemin du cookie et refus des origines étrangères. Ces contrôles ne valent
pas une preuve de persistance des cookies natifs. Voir docs/recette-ios-locale.md
pour les commandes et local/comptes-demo.txt pour les comptes fictifs.

Le simulateur actif est devenu iPhone 16e iOS 26.3 ; certificat ajouté, app installée
et lancée. Formulaire de connexion observé. La qualification interactive a été
bloquée par l'outil de contrôle natif : AXError.cannotComplete, connectionInvalid,
puis identifiants d'éléments périmés malgré reconnexion et réinitialisation de la
session de contrôle. Aucun succès de connexion iOS annoncé. Ne pas interpréter ce
blocage de pilotage comme une erreur d'authentification de l'app. Les services
locaux sont laissés démarrés pour poursuivre les essais.

## Qualification interactive — simulateur iPhone 16e

Contrôle natif rétabli. Ces résultats remplacent le blocage de pilotage précédent.
Environnement : Xcode 26.2, simulateur iPhone 16e iOS 26.3 sur Intel, API HTTPS
https://127.0.0.1:9443/api/v1 et base fictive locale. Validation dans la vraie
WebView via Simulator et contrôle natif ; aucun navigateur ni Playwright utilisé.

| Contrôle | Résultat observé |
|---|---|
| Authentification native | Compte fictif admin connecté, tableau de bord avec username admin, rôle Administrateur et statistiques locales |
| Arrêt forcé / relance | Processus terminé via simctl puis relancé ; session restaurée et données protégées rechargées |
| Déconnexion | Clic Déconnexion, formulaire de connexion affiché et données privées retirées |
| Relance après déconnexion | Formulaire maintenu, aucune reconnexion implicite |
| Reconnexion explicite | Nom et mot de passe de recette saisis avec le clavier logiciel ; accès au tableau de bord administrateur rétabli |
| Navigation principale | Administration, Tableau de bord, Matchs, Mon profil, Vie du club et Joueurs ouverts ; données fictives visibles dans les listes et le profil |
| Clavier | Clavier logiciel affiché, saisie dans le profil et connexion ; navigation Tab entre champs et commande de fermeture utilisables |
| Rotation | Portrait et deux orientations paysage affichés, saisie non enregistrée conservée pendant rotation |
| Mise en page du profil | Débordement du champ date vers Téléphone observé en paysage, corrigé et recontrôlé visuellement sans recouvrement |
| Contraste Vie du club | Boutons inactifs illisibles blanc sur blanc observés, corrigés ; quatre onglets maintenant lisibles dans la WebView |
| Compilation finale | Production + mobile-preview, sync SPM et compilation native Debug simulateur sans signature réussis |

Corrections : profile.component.css contraint les pistes internes des labels avec
minmax(0,1fr), les dimensions des champs et l'apparence du champ date iOS.
club.component.css fixe explicitement la couleur des boutons blancs en conservant
la couleur accentuée de l'onglet actif. Aucun changement de données métier via
formulaire pendant ces contrôles ; la saisie temporaire du profil n'a pas été sauvée.
La première correction du champ date était insuffisante ; seule la version affinée
a été confirmée sans débordement dans le simulateur.

Les erreurs de saisie automatisée provenaient aussi de la disposition de clavier
AZERTY/QWERTY du pilotage : la reconnexion a finalement été faite via les touches
accessibles du clavier iOS. Ne pas attribuer ces erreurs de pilotage à l'API.

### Signature et APNs : préparation et limites

Bundle be.bbmf.club conservé. Deux callbacks APNs AppDelegate présents. Capacité
com.apple.Push ajoutée dans le projet avec App.entitlements : APS_ENVIRONMENT
vaut development en Debug et production en Release. Syntaxe des plists et projet
contrôlée, compilation simulateur réussie avec CODE_SIGNING_ALLOWED=NO.
Cela ne constitue ni une signature valide ni une vérification de profil Apple.

Audit local : zéro identité de signature valide, pas de DEVELOPMENT_TEAM dans le
projet, aucun iPhone détecté au contrôle devicectl. Push backend désactivé et quatre
variables APNS absentes (présence vérifiée sans afficher de secret).
L'utilisateur indique disposer d'un compte Developer et d'un iPhone, puis choisit
explicitement de continuer uniquement sur simulateur pour l'instant. Signature sur
appareil et réception serveur/APNs sont donc reportées, non validées. Aucune
injection simctl push présentée comme preuve APNs.

### Scénarios restant non validés

- Parcours visuels des quatre autres rôles et refus des routes dans la WebView
  (les cinq rôles restent couverts par les recettes HTTP séparées).
- Formulaires métier, détails/feuilles de matchs complets et toutes les sous-rubriques.
- Coupure réseau native, logout hors ligne, expiration/révocation dans la WebView.
- Sessions longues en durée réelle, réception push premier/arrière-plan/app arrêtée.
- Qualification exhaustive des safe areas, zoom, contraste et logs WebKit. Pendant
  le déplacement automatique du viewport au focus, le titre peut remonter sous la
  barre d'état ; ce cas reste à examiner avant de valider les safe areas globalement.
- iPhone physique : destination API accessible avec TLS, compte/Team, provisioning
  Push, clés APNs serveur hors Git et réception d'un événement ciblé.

L'app et les services locaux sont laissés disponibles. Aucun push Git, merge,
modification Render, déploiement, TestFlight ou App Store. Changements conservés
sur codex/validation-ios-2026-11-16. git diff --check réussi.

## Tentative de clôture simulateur — blocage stockage

Périmètre confirmé par l'utilisateur : clôturer uniquement le simulateur aujourd'hui.
Signature sur iPhone et livraison APNs restent hors de cette clôture.

Xcode est désormais dans /Applications/Xcode.app ; les commandes de reprise ont
été adaptées sans changer globalement xcode-select. Les services API et relais
HTTPS ont été relancés. Les cinq rôles passent de nouveau la recette HTTPS.
Quatre comptes QA supplémentaires ont été créés uniquement dans la base fictive
locale pour la recette visuelle des autres rôles ; identifiants privés dans
local/comptes-ios-qa.json. Aucun compte existant modifié.

Changements préparés pour les essais de panne :
- Refresh initial et login bornés à dix secondes pour sortir d'une requête qui
  ne répond jamais ; message réseau réessayable en cas de timeout.
- Chargement et sauvegarde du profil bornés à dix secondes, saisie conservée.
- Régressions ajoutées pour refresh bloqué, login bloqué et sauvegarde bloquée.
- Nom d'utilisateur sans autocapitalisation ni correction automatique.
- Safe area haute prise en compte pour l'en-tête collant et fond de barre d'état
  couvrant le contenu pendant le défilement : correction candidate, non revalidée
  visuellement à ce stade.
- Relais local contrôlable via local/ios-network.json : mode online normal,
  offline ferme la connexion, stalled attend sans réponse. Aucune modification
  du réseau du Mac ni endpoint de contrôle exposé dans le produit.

Résultat automatisé : 44 tests frontend réussis dans 12 fichiers, incluant les
nouvelles régressions (local/ios-frontend-tests.log). Build web mobile-preview et
sync SPM réussis. git diff --check réussi. Recontrôle HTTPS cinq rôles réussi.

BLOCAGE OBSERVÉ : le volume système ne dispose plus que de 292 Mio environ, à
100 % selon df, contre 13 Gio dans la séance précédente. La compilation native
reste en attente des outils de ressources ; le simulateur affiche un écran noir.
Le manque d'espace empêche de poursuivre une qualification fiable ; la causalité
précise de chaque attente n'est pas prouvée par les journaux seuls. Notre build
xcodebuild a été interrompu proprement (code 75) sans validation de la dernière
version native. Les caches npm/archive Node de recette ne libéreraient qu'environ
200 Mio, insuffisants. Aucune donnée personnelle, archive utilisateur ou simulateur
n'a été supprimé. L'utilisateur a été sollicité pour libérer au moins 10 Go.

NON CLÔTURÉ : essais visuels des quatre nouveaux rôles, panne/reprise réellement
jouée dans la WebView et recontrôle complet des safe areas. Les tests unitaires et
HTTP ne les remplacent pas. Reprendre ces essais après libération de stockage,
recompilation native et installation de la dernière version sur le simulateur.
Les validations administrateur précédentes restent historiques et distinctes.

## Clôture simulateur par XCUITest — bilan final de séance

L'utilisateur a autorisé XCUITest pour terminer les essais dans la vraie app,
sur le seul simulateur et la base fictive locale. La cible `AppUITests` et le
scheme partagé `AppClosure` sont ajoutés ; procédure reproductible dans
`docs/recette-ios-locale.md`. Aucun contournement de connexion ni injection de
session : les tests saisissent les comptes, utilisent les menus et les formulaires.

Après accord explicite, l'ancien simulateur iPhone 17 Pro de recette a été effacé.
Le simulateur iPhone 16e courant et ses données ont été conservés. Seuls les caches
de cette recette ont aussi été nettoyés. Aucun fichier personnel supprimé.

Corrections éprouvées pendant cette recette :

- Cookies de refresh iOS : attente de restauration depuis le magasin WebKit avant
  le refresh, puis attente de copie du cookie natif HttpOnly vers WebKit après
  login/rotation. Le succès de connexion attend cette copie. Aucun contenu de
  cookie n'est transmis à JavaScript. Le test de fermeture immédiate puis relance,
  auparavant en échec, passe avec cette correction.
- Clavier : plugin Capacitor Keyboard 8.0.6 verrouillé, redimensionnement natif et
  barre de fermeture ; maintien du champ actif dans la zone visible après resize
  et rotation. Les deux paysages conservent la saisie et le champ au-dessus du
  clavier ; la barre d'état et le pied de page sont vérifiés en portrait.
- Erreurs réseau : login/refresh et profil bornés à dix secondes, messages
  réessayables et conservation des saisies. Déconnexion locale durable même
  lorsque l'appel serveur échoue. Le contrôle de panne est réservé au relais
  loopback de recette, protégé par un secret privé, sans modifier le réseau du Mac.
- Corrections de présentation conservées : champs date/téléphone du profil sans
  chevauchement, onglets Club lisibles, en-tête sous la zone système haute.

Validation frontend : **46 tests réussis dans 12 fichiers**,
`local/ios-xctest/frontend-session-tests.log`. Build mobile-preview, synchronisation
SPM et compilation native XCTest réussis. Les deux tests ciblés session/rotation
passent dans `local/ios-xctest/run-2026-11-16T19-13-44-928Z/results.xcresult`.

Une première exécution complète a été interrompue après blocage des notifications
d'animation du simulateur (attentes de 60 secondes, délai XCTest dépassé), sans
compter ce scénario comme réussi. Redémarrage du même simulateur sans effacement,
puis nouvelle exécution complète. Son résultat est consigné ci-dessous.

Résultats natifs conservés :

| Scénario | Résultat |
| --- | --- |
| Entraîneur, staff, joueur : connexion, menus et droits, matchs, profil, Club | Réussi |
| Coach-joueur : mêmes parcours et droits | Réussi au rejeu ciblé |
| Connexion hors ligne, saisie conservée, reprise en ligne | Réussi |
| Déconnexion hors ligne, relance hors ligne puis en ligne, reconnexion explicite | Réussi |
| Sauvegarde du profil hors ligne, saisie conservée, reprise | Réussi |
| Serveur sans réponse, timeout, bouton réactivé, reprise | Réussi |
| Fermeture immédiate après connexion puis restauration de session | Réussi |
| Clavier logiciel, paysages gauche/droite, retour portrait, safe areas haute/basse | Réussi |

La suite `run-2026-11-16T19-26-29-159Z/results.xcresult` contient 9 réussites et
1 échec de préparation du parcours coach-joueur : le premier clic de menu après
démarrage à froid n'avait pas ouvert la navigation. Le test attend désormais
explicitement son ouverture et réessaie le clic si le menu est encore fermé.
Le rejeu `run-2026-11-16T19-32-49-359Z/results.xcresult` réussit (1/1, code 0).
Il s'agit de dix scénarios validés au total, pas d'une suite unique annoncée 10/10.
Les chemins ci-dessus sont sous `local/ios-xctest/` et restent privés.

Captures plein écran vérifiées dans `local/ios-xctest/evidence-final/` :
`7486D0CF-5F17-4E1B-8B47-7AF4165CAE92.png` (paysage gauche),
`1D34042D-2B49-4990-8661-9DC62E5D4F58.png` (paysage droit),
`0C8D214D-2560-452F-88CA-2E94CAD36C8C.png` (clavier portrait),
`B5BBE460-51CA-4655-B887-B325AE20B73F.png` (pied de page).
Les anciennes captures `app.screenshot()` recadraient mal le paysage ; les
preuves finales utilisent `XCUIScreen.main.screenshot()`.

Mode réseau restauré à `online` après recette. La préférence temporaire de clavier
matériel du simulateur est supprimée pour retrouver son état initial absent.
`git diff --check` réussi ; secrets, données fictives et plans XCTest ignorés par Git.

Périmètre : iPhone 16e simulé, iOS 26.3.1 (23D8133), x86_64, Xcode 26.2,
macOS 15.8.2. Les parcours administrateur manuels précédents et les recettes
HTTP cinq rôles complètent cette suite. Cette clôture concerne les scénarios
énumérés ; elle ne constitue pas une certification exhaustive de toutes les
sous-rubriques métier, de l'accessibilité ou d'une session de plusieurs jours.

Signature sur iPhone, provisioning et réception APNs réelle restent reportés à
la demande explicite de l'utilisateur. La configuration native est préparée ;
aucune réception APNs n'est déclarée validée. Aucun déploiement, envoi externe,
push Git, merge, TestFlight ou App Store.
