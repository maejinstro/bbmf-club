# Validation native finale de ce lot - 12 novembre 2026

Bundle mobile compile et synchronise, compilation/installation Android Studio reussie (9 s 523 ms). Session responsable retrouvee. Deconnexion : disparition des donnees protegees et retour au formulaire de connexion observes. Bouton Retour : sortie vers le lanceur ; relance BBMF Club : formulaire de connexion, sans reprise du tableau de bord. Fiabilite Z pour ces observations sur emulateur API 37. Expiration longue, revocation distante et appareil physique restent non verifies.

# Etat verifie le 12 novembre 2026

Android natif compile et installe dans Android Studio. Connexion responsable et tableau de bord observes apres activation de CapacitorHttp. Arret force (processus termine), relance depuis le lanceur : session conservee sans identifiants. Fiabilite Z pour ces observations.

Recette deconnexion : compte et liens retires, mais statistiques encore visibles pendant la requete logout. Correction locale : destruction de la vue protegee des la perte de session et delai maximal de 8 secondes pour logout. Recompilation et nouvelle recette native restent necessaires. Expiration longue, revocation et iOS non valides.

Les sections suivantes sont un historique chronologique inverse ; leurs anciens blocages ne decrivent pas tous l'etat actuel.

# Adaptation mobile progressive — 12 novembre 2026

## Connexion Android : diagnostic CORS

Application native effectivement installee et ecran de connexion observe dans
l'emulateur API 37. Essai utilisateur : message generique de serveur injoignable.
Logcat consulte via Android Studio : origine https://localhost/login, refus CORS
du preflight car Access-Control-Allow-Origin absent. Diagnostic confirme, pas une
preuve d'identifiants incorrects ou d'indisponibilite generale de Render.

Configuration ajoutee : plugins.CapacitorHttp.enabled=true. Le plugin officiel
integre a @capacitor/core prend en charge fetch/XMLHttpRequest via les bibliotheques
natives. Aucun changement de CORS, de cookie serveur ou de validation TLS effectue.
Reference : https://capacitorjs.com/docs/apis/http

Compilation du bundle mobile reussie apres modification. Necessite sync Android,
recompilation/reinstallation native et nouvel essai de connexion. La correction
n'est pas validee tant que page protegee, reprise de session et deconnexion ne sont
pas controlees. Ne pas confondre compilation reussie et authentification validee.

## Tentative de compilation native Android

Commande executee : frontend/android/gradlew.bat assembleDebug --no-daemon.
Echec avant compilation : JAVA_HOME absent et commande java introuvable dans PATH.
Android Studio et SDK non trouves aux emplacements Windows standards verifies ;
aucun adb dans PATH ni android/local.properties. Aucun APK produit ou installe.
Le projet cible compileSdk/targetSdk 36, minSdk 24, applicationId be.bbmf.club.

Reprise : installer Android Studio avec son JDK, SDK Platform 36 et Platform-Tools,
ouvrir frontend/android puis laisser la synchronisation Gradle se terminer. Utiliser
le JDK integre d'Android Studio pour Gradle. Connecter un appareil Android autorise
par l'utilisateur puis lancer Run. Le debogage USB et son autorisation sur l'appareil
doivent etre effectues par l'utilisateur. Un succes de sync Capacitor ne remplace pas
la compilation Gradle ni l'execution sur appareil.

L'API embarquee cible bien https://bbmf-club.onrender.com/api/v1. L'origine WebView,
le filtrage CORS/ecritures et le cookie SameSite=Lax restent a qualifier sur appareil.
Aucun parametre de securite ou variable Render modifie pendant ce controle.
Recette attendue : connexion avec compte test, chargement d'une page protegee,
fermeture/reouverture, renouvellement puis deconnexion et refus de retour protege.
Compilation iOS a executer sur le Mac avec Xcode ; non verifiee depuis Windows.

## Preparation native suivante

Android et iOS confirmes par l'utilisateur ; Mac disponible. Le depot est propre
au debut de cette nouvelle intervention : le lot Ionic precedent est committe.
Les paquets @capacitor/android et @capacitor/ios ne sont pas encore presents.
L'acces npm de l'environnement assistant reste refuse (ENOTFOUND).

Dans le PowerShell utilisateur, depuis frontend :

```powershell
npm install --save-exact @capacitor/android@8.6.0 @capacitor/ios@8.6.0
npm run mobile:android
```

Le script scripts/prepare-native.mjs verifie Node, les versions Capacitor et le
bundle local, compile le profil mobile, cree la plateforme si absente, puis
synchronise. Il ne lance ni compilation Gradle/Xcode ni distribution. Le mode
--check controle les prerequis JavaScript sans creer ou synchroniser de projet.
La preparation iOS est refusee hors macOS. Sur Mac, apres recuperation des sources,
installation de Node 24.22.3 et npm ci dans frontend, lancer npm run mobile:ios.
Android Studio/SDK et Xcode doivent encore etre verifies sur les postes concernes.

Aucun projet natif genere dans cette intervention faute des paquets necessaires.
Les sessions WebView, le retour Android et les notifications restent non valides.

## État courant : premier socle Ionic intégré

Après le push utilisateur du commit fa014e9, les dépendances ont été installées :
@ionic/angular 9.0.11, @capacitor/core et @capacitor/cli 8.6.0. Les métadonnées locales
d'Ionic déclarent Angular >=18, RxJS >=7.5 et Zone >=0.13 : le projet respecte ces
plages. Les exports publics v9 diffèrent de certains exemples de documentation v8.

Implémentation : provideIonicAngular depuis @ionic/angular/provide, IonApp depuis
@ionic/angular/ion-app, CSS core Ionic uniquement. Pas de reset ou de typographie
Ionic ajoutés. Le shell reste dans le flux du document (position relative,
contain:none) pour garder le défilement existant, le header/footer et les écrans.
Les router-outlet Angular et leur destruction de vues sont conservés. Aucun backend,
cookie, rôle ou formulaire métier modifié. Le test du shell vérifie ses enfants
avec l'initialisation Ionic réelle dans TestBed.

Les avertissements npm install-scripts n'ont pas été approuvés globalement : les
compilations et tests fonctionnent avec l'installation présente. L'annonce npm
« 0 vulnerabilities » fournie par l'utilisateur est un résultat d'audit à cet instant,
pas une garantie de sécurité exhaustive.

Le budget initial reste inchangé : environ 597 ko bruts, 159 ko estimés en transfert,
contre 437 ko avant intégration. Avertissement 500 ko dépassé ; plafond bloquant 1 Mo
respecté. Optimisation à évaluer avant diffusion mobile.

Recette visuelle non validée : serveur de développement lancé sur 127.0.0.1:4401,
mais navigation du navigateur refusée par ERR_CONNECTION_TIMED_OUT. Ce port est réservé
à l'inspection de l'interface ; pour la recette métier utiliser le port local 4400
prévu par public/config.js ou configurer explicitement l'API de test.
La présence d'Ionic et la compilation ne prouvent ni un rendu identique ni une session
native fonctionnelle. Android/iOS, bouton Retour natif et push restent à réaliser.

Les sections suivantes conservent le plan et les points de contrôle antérieurs ;
les mentions d'absence d'Ionic/npm correspondent à l'état avant installation.

Validation finale de ce lot : compilations production web et mobile réussies,
34 tests Angular réussis sur 34 avec l'initialisation Ionic ; cohérence des
manifestes et lockfile vérifiée. La CLI Capacitor locale répond à cap ls, mais
indique que la liste des plugins web n'est pas disponible ; aucune plateforme
native installée ou compilée. Fiabilité Z pour ces commandes ; rendu non validé.

## 0. Mise à jour Node.js demandée le même jour

### Résultat actualisé — 12 novembre 2026, après installation utilisateur

- Poste : Node.js v24.22.3 vérifié via PATH et chemin Program Files.
- Backend : compilation réussie, 66 tests réussis sur 67 ; le test hosting.spec.ts
  échoue avec connect EACCES 127.0.0.1 (port éphémère), sans modification pour le masquer.
- Frontend : compilation web réussie, 34 tests réussis sur 34, compilation mobile réussie.
- Fixtures : volumes, relations, unicités, scores et agrégats vérifiés hors base.
- Render : ancienne variable NODE_VERSION=24 remplacée par 24.22.3 via le tableau
  de bord, puis « Save, rebuild, and deploy ». Déploiement dep-dbqumup5efls73ftffag
  confirmé Deploy succeeded|Live. Journal : Using Node.js version 24.22.3 via
  environment variable NODE_VERSION. Commit distant inchangé : 6f09910.
- Site : session existante renouvelée depuis /login, dashboard administrateur et
  statistiques chargés. Ce contrôle ne constitue pas une nouvelle saisie d'identifiants.
- Modifications Ionic conservées localement, sans commit/push. Le redéploiement
  distant porte sur le code GitHub existant, pas les préparatifs Ionic locaux.

Fiabilité Z pour ces résultats observés ; validation locale globale incomplète à
cause du test HTTP refusé. Le blocage d'installation décrit ci-dessous est historique.

Cible : 24.22.3. Version locale observée : 24.21.0. Version verrouillée dans
la racine .node-version, les deux package.json et leurs métadonnées de lockfile.
Aucune dépendance mise à jour ; préparatifs Ionic conservés. render-build.mjs
affiche la version effective et refuse toute autre version avant installation.
verifier-local.ps1 contrôle la même version avant compilation/tests et inclut
désormais la compilation mobile.

Installation bloquée : résolution DNS de nodejs.org impossible depuis le terminal.
Accès automatisé Render indisponible : Chrome minimisé non contrôlable, ouverture
in-app échouée et helper alternatif indisponible. NODE_VERSION sur Render non
modifié, version distante non vérifiée, aucun redéploiement lancé. Aucun résultat
de tests sous 24.22.3 revendiqué. Les 34 tests ci-dessous concernent 24.21.0.

Reprise : installer Node 24.22.3 depuis la distribution officielle, rouvrir le
terminal, vérifier node --version puis lancer .\verifier-local.ps1 à la racine.
Définir NODE_VERSION=24.22.3 dans le service Render bbmf-club, redéployer, vérifier
le journal de sélection Node et le démarrage effectif puis tester la connexion.
Les modifications locales ne sont pas encore commitées ni envoyées sur GitHub.

## 1. Périmètre et preuves

Analyse des sources locales, sans intervention sur Render, PostgreSQL ou GitHub.
Le dossier était sans modification suivie au début de cette intervention.
Les validations métier antérieures sont rapportées par l'utilisateur ; elles ne
sont pas rejouées ici. La comparaison exhaustive de restauration reste indépendante.

### 1.a. Faits vérifiés — Z

- Angular 22.1, composants autonomes, Angular Router, HttpClient et Tailwind 4.
- Routes publiques : calendrier, connexion, réinitialisation. Routes protégées :
  dashboard, matchs, club, profil, joueurs, administration, changement de mot de passe.
- Gardes de session et de rôle conservés. Menu mobile et champs tactiles déjà présents.
- Deux niveaux de layout : App (header/footer/main) et LayoutComponent protégé
  (navigation et outlet enfant). Les remplacer simultanément risquerait une régression.
- Services existants basés sur environment.apiUrl ; suffixes de ressources ajoutés
  par les services. Le profil natif doit donc inclure /api/v1 exactement une fois.
- Aucun paquet Ionic/Capacitor déclaré ou présent dans leurs répertoires node_modules.
- Session : access token en sessionStorage ; renouvellement par cookie HttpOnly,
  Secure en production, SameSite=Lax. Écritures filtrées par origine, CORS avec
  credentials, validation des origines HTTPS en production.
- Aucun résultat pour notification/firebase/web-push/PushSubscription dans backend/src.
- Registre npm inaccessible pendant l'intervention : ENOTFOUND registry.npmjs.org.
  Aucun paquet ajouté, aucune version devinée, aucun lockfile modifié.

### 1.b. Interprétation technique — S

La réutilisation des composants et du backend est adaptée à une migration progressive.
La session native est un point bloquant à qualifier : une WebView locale et Render
ont des origines différentes. Ajouter CORS seul ne résout pas le cookie SameSite ni
les restrictions iOS. Ne pas affaiblir les protections web pour faire passer le test.
Le succès Safari fourni par l'utilisateur ne prouve pas le succès en WebView native.

## 2. Travaux préparatoires réalisés

- Profil Angular mobile combiné à production via npm run build:mobile.
- Sortie séparée dist/mobile/browser, sans écraser la sortie web habituelle.
- environment.mobile.ts cible l'API HTTPS Render, indépendamment de config.js web.
- capacitor.config.json : webDir correspondant, nom BBMF Club, identifiant proposé
  be.bbmf.club. Identifiant à confirmer avant enregistrement Apple/Firebase/store.
- Viewport avec viewport-fit=cover, marges safe-area, hauteur dynamique avec repli vh.

Ce lot prépare Capacitor ; il n'intègre pas encore Ionic et ne produit ni APK ni IPA.
La conservation visuelle exacte des marges doit être contrôlée sur appareils réels.

## 3. Ordre de migration retenu

### 3.a. Installer et valider Ionic

Lorsque npm est accessible, lire version et peerDependencies de @ionic/angular.
Vérifier la compatibilité Angular 22 et installer une version précise avec lockfile,
sans --force ni --legacy-peer-deps. Vérifier également les versions compatibles de
@capacitor/core, @capacitor/cli, @capacitor/android et @capacitor/ios.

Socle réalisé avec les exports publics Ionic 9 : provideIonicAngular depuis
@ionic/angular/provide et IonApp depuis @ionic/angular/ion-app.
Importer uniquement le CSS Ionic nécessaire et vérifier l'effet de core.css sur le
scroll et la hauteur ; ne pas ajouter automatiquement les resets/typographies qui
écraseraient les styles du club. Conserver les router-outlet Angular lors du premier
lot : IonRouterOutlet introduit une rétention des pages et des cycles de vie à auditer.
Ne pas ajouter IonicRouteStrategy tant que cette navigation n'est pas adoptée.

### 3.b. Navigation et appareils

Introduire ensuite les composants Ionic ciblés après comparaison visuelle : menu,
dialogues, chargement. Garder couleurs, police, cartes, fonctionnalités et rôles.
Traiter le bouton Retour Android, fermeture du menu, clavier, orientation et reprise
de l'application. Vérifier la destruction des vues et la fraîcheur des données.

### 3.c. Authentification native

Créer un prototype sur Android puis iOS avec l'API de test. Examiner une solution
HTTP native et son cookie jar, ou un flux de renouvellement natif distinct avec
stockage sécurisé système. Le choix dépend des essais ; rien de cela n'est activé.
Tester connexion, fermeture/reprise, refresh, expiration, révocation, déconnexion et
changement de compte. Valider CORS et rejet des écritures étrangères sans élargissement
générique. Tester l'ouverture des liens d'activation/réinitialisation en navigateur ;
ajouter les liens universels/app links seulement après configuration du domaine.

### 3.d. Empaquetage

Après installation des dépendances et résolution de la session : compiler le profil
mobile, ajouter les plateformes avec la CLI locale Capacitor, puis synchroniser.
La configuration utilise les ressources embarquées, sans server.url distant.
Les projets natifs doivent être suivis avec leurs sources et leurs réglages publics ;
les clés privées et configurations sensibles restent hors dépôt.

## 4. Besoins à confirmer

| Sujet | Android | iOS |
|---|---|---|
| Compilation | Android Studio + SDK ; Windows utilisable | macOS + Xcode et outils CLI |
| Validation | téléphone physique et émulateur | iPhone physique et simulateur |
| Distribution | APK privé ou Google Play à choisir | TestFlight/App Store ou autre canal Apple éligible à choisir |
| Push natif | Firebase Cloud Messaging | APNs et capacité Push Notifications |

Hypothèses de travail : les deux plateformes sont souhaitées, l'accès réseau reste
nécessaire, pas de saisie métier hors ligne dans ce lot. À confirmer : priorité Android
ou iOS, accès à un Mac compatible, canal d'installation et versions minimales visées.
Le Mac Intel 2019 mentionné précédemment ne prouve pas la disponibilité d'un Xcode
compatible : contrôler son macOS avant de planifier la compilation.

## 5. Notifications téléphone

Le courriel Zoho et les push sont deux canaux distincts. Proposer : création/modification
ou annulation de match, convocation et rappel avant match. Destinataires, horaires,
délai du rappel et préférences restent à définir avec le club.

Le plugin natif seul ne suffit pas : prévoir en backend l'association de chaque jeton
d'appareil à l'utilisateur authentifié, rotation et révocation, préférences, file d'envoi
avec reprises et déduplication, suppression des jetons invalides, désassociation à la
déconnexion. Clés de service exclusivement côté serveur. Message générique sur écran
verrouillé ; ouverture du match après contrôle de session et de rôle. Valider réception
au premier plan, en arrière-plan et application fermée, refus/retrait de permission et
changement de compte. Aucune livraison push n'est revendiquée dans ce lot.

Alternative à comparer si installation native non souhaitée : PWA avec Web Push.
Sur iOS, Apple documente le Web Push pour les applications ajoutées à l'écran d'accueil
à partir d'iOS 16.4. Cela exige un service worker et un backend d'abonnements distincts.

## 6. Sources officielles consultées

- https://ionicframework.com/docs/angular/add-to-existing
- https://capacitorjs.com/docs/getting-started/environment-setup
- https://capacitorjs.com/docs/apis/push-notifications
- https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers

## 7. Recette de sortie attendue

Résultats observés le 12 novembre 2026 : compilation web réussie, compilation
production,mobile réussie, 34 tests Angular réussis dans 9 fichiers. Contrôle du
bundle : index présent au webDir Capacitor, adresse Render avec /api/v1 présente
dans le JavaScript mobile et absente du JavaScript applicatif web ; pas de server.url.
Contrôle git diff --check réussi. Aucun test navigateur ou appareil rejoué dans ce lot.

Compiler web et mobile et exécuter les tests Angular. Contrôler l'adresse API du bundle
mobile et l'absence de cette adresse fixe dans le bundle web. Puis comparer les vues
320/390 px et ordinateur, les cinq rôles, les opérations métier et les parcours de
session sur les deux appareils. Les tests unitaires ne remplacent pas cette recette.
Fiabilité Z pour les faits inspectés et les commandes réussies ; S pour la stratégie
proposée ; compatibilité native et notifications non validées.
