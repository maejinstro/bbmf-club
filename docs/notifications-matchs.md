# Notifications natives de match

Etat au 16 novembre 2026 : implemente, qualification locale avec fournisseur simule.
Reception Android/iOS NON VALIDEE. Aucun deploiement effectue.

## 1. Perimetre retenu

- Push natif Android et iOS ; pas de courriel ni de Web Push.
- Creation, modification utile, report, annulation et ajout sur une feuille de match.
- Rappel pour les matchs programmes dans les prochaines 24 heures.
- Destinataires : encadrement actif et joueurs de la saison inscrits sur la feuille.
  Un ajout sur une feuille cible uniquement le joueur ajoute.
- Opt-in dans Mon profil, avec choix modifications et rappels ; desactive par defaut.

Les modifications de score seules et les mises a jour sans changement utile sont
silencieuses. Les donnees de match doivent etre futures. Les dates SQL sont
interpretees dans Europe/Brussels. Le rappel est traite au prochain passage du
worker, pas garanti exactement a H-24, notamment si le serveur dort.

## 2. Fonctionnement et securite

La migration AddMatchPushNotifications capture les evenements dans la transaction
metier. Les destinataires sont photographies puis revérifies au moment de l'envoi.
Le worker tourne toutes les 60 secondes si PUSH_NOTIFICATIONS_ENABLED=true.
Un verrou PostgreSQL evite deux traitements concurrents. Les erreurs temporaires
sont reessayees avec delai croissant, six essais maximum ; les evenements de plus
de 24 heures sont ignores. Les jetons invalides sont desactives.

Un appareil est lie au compte ET a la session authentifiee. Une session expiree
ou revoquee, un retrait de feuille, un changement de compte ou un opt-out empechent
les envois suivants. Les API ne permettent pas de choisir un autre utilisateur.
Les jetons restent cote serveur, ne sont ni exposes dans les reponses ni journalises.
Le texte affiche sur l'ecran verrouille reste generique. Le clic ouvre le match
via son identifiant et la saison, avec les controles d'acces existants.

Le statut sent signifie accepte par FCM/APNs, jamais preuve de reception.
Un arret apres acceptation et avant commit peut causer un doublon ; tag/collapse-id
stable le limite, sans garantie exactly-once. Aucune purge automatique des tables
push n'est encore configuree ; definir une retention avant exploitation durable.

## 3. Configuration differee

Le serveur reste desactive sans configuration. Ne jamais placer les cles dans
le frontend ni dans Git. Les variables sont documentees dans backend/.env.example.

Android : projet Firebase et application be.bbmf.club ; fichier google-services.json
dans frontend/android/app/ (ignore par Git). Compte de service reserve au serveur
dans FCM_SERVICE_ACCOUNT_JSON. Le canal club-matchs et l'icone monochrome sont
prepares. L'autorisation de notifications est demandee depuis Mon profil.

iOS : Mac/Xcode, projet Capacitor iOS, signature et capacite Push Notifications.
Le plugin retourne un jeton APNs ; le serveur utilise donc directement APNs.
Configurer APNS_KEY_ID, APNS_TEAM_ID, APNS_PRIVATE_KEY et APNS_ENVIRONMENT
(sandbox ou production suivant la signature). Le topic est be.bbmf.club.
Ajouter les callbacks AppDelegate requis par la documentation Capacitor v8.
Ne pas confondre ce jeton avec un jeton FCM. Aucun projet iOS ni signature ne sont
valides sur ce poste Windows.

## 4. Qualification

Depuis backend : npm.cmd run test:push:local.
Ce controle est limite a la base fictive locale club_local_20261109 sur loopback.
Il applique les migrations locales, puis execute les scenarios dans une transaction
annulee ; aucun appel a FCM/APNs. Rapport prive : local/validation-push.json.

Scenarios : creation et affectation, exclusion d'un joueur non selectionne,
deduplication, modification sans effet, rappel, opt-out, session revoquee,
jeton invalide, reprise apres erreur, refus d'une session d'autrui, changement
de proprietaire du jeton et annulation. Les tests unitaires couvrent aussi
la classification des erreurs fournisseur et les reponses tardives apres logout.

Restent obligatoires : reception reelle sur chaque OS, premier refus puis accord
de permission, permission retiree dans les reglages OS, premier plan/arriere-plan/
application arretee, clic a froid, changement de compte, perte reseau et reprise,
horaires/fuseaux, sessions prolongees et controle visuel de Mon profil.
Android physique reporte : aucun telephone disponible. iOS requiert le Mac.

## 5. References officielles

- https://capacitorjs.com/docs/apis/push-notifications
- https://firebase.google.com/docs/cloud-messaging/send/admin-sdk
- https://firebase.google.com/docs/cloud-messaging/manage-tokens
- https://developer.apple.com/documentation/usernotifications/establishing-a-token-based-connection-to-apns

Fiabilite Z pour le code et les controles locaux observes. La reception native
et les conditions sur appareil restent explicitement non validees.
