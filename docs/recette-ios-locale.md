# Recette iOS locale sur ce Mac

L'aperçu mobile-preview utilise https://127.0.0.1:9443/api/v1, sans Render.
Les données et comptes sont fictifs ; les identifiants sont dans
local/comptes-demo.txt (privé, ignoré). Le compte responsable n'en fait pas partie.

## Services préparés

- Node 24.22.3 / npm 11.19.1 : local/tooling/node-v24.22.3-darwin-x64/bin.
- PostgreSQL Homebrew 18.2 ; cluster dédié local/postgres/data, port 55432,
  écoute 127.0.0.1, authentification SCRAM, rôle applicatif club_app sans superuser.
- Base club_local_20261109 : neuf migrations et fixtures de démonstration.
- Backend : 127.0.0.1:3100 ; configuration backend/.env privée, push et courriels désactivés.
- Relais TLS : 127.0.0.1:9443, transmet uniquement /api/v1/ vers le backend local.
  Le chemin du cookie de session est adapté au préfixe /api/v1/auth.
- Certificat local valable sept jours, fichiers dans local/ios-tls, clé privée 0600.
  Certificat approuvé dans les simulateurs de recette uniquement, pas dans le
  trousseau du Mac. Aucun assouplissement ATS ni désactivation de validation TLS.

## Redémarrage manuel

Depuis la racine du dépôt dans un terminal :

```sh
export PATH="$PWD/local/tooling/node-v24.22.3-darwin-x64/bin:$PATH"
export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer
/usr/local/opt/postgresql@18/bin/pg_ctl -D local/postgres/data -l local/postgres/server.log -o '-h 127.0.0.1 -p 55432 -k /Users/maejinstro/Documents/bbmf-club/local/postgres' start
cd backend
node dist/main.js
```

Dans un second terminal avec le même Node :

```sh
cd backend
node scripts/ios-local-proxy.mjs
```

Si les services fonctionnent déjà, ne pas lancer de doublons. Les journaux de la
séance sont local/backend-ios.log et local/ios-proxy.log. Aucun service de démarrage
automatique n'a été ajouté. Pour arrêter le cluster, après arrêt du backend :
`/usr/local/opt/postgresql@18/bin/pg_ctl -D local/postgres/data stop -m fast`.
Ne pas supprimer les données pour résoudre une erreur de connexion.

Pour reconstruire l'app, depuis frontend avec Node dans PATH :

```sh
npm run mobile:ios:preview
```

Ouvrir frontend/ios/App/App.xcodeproj dans Xcode, scheme App, destination simulateur.
Attention : mobile:ios reconstruit les assets avec la cible Render partagée ;
utiliser mobile:ios:preview pour la recette locale.

## Contrôles observés

- Compilation backend réussie, démarrage réel confirmé.
- 85 contrôles HTTP métier réussis sur cinq rôles (local/recette-api.json).
- Six groupes de contrôles sessions/comptes réussis (local/validation-sessions.json).
- Relais HTTPS : certificat et SAN IP vérifiés, connexion/profil/refresh/logout sur
  cinq rôles, cookie HttpOnly au bon chemin, refus des écritures d'origine étrangère.
  Rapport privé local/ios-tls-validation.json ; rejouer depuis backend avec
  `node scripts/verify-ios-local.mjs`.
- Ces résultats HTTP ne prouvent pas la persistance des cookies dans Capacitor iOS.

Ne pas transférer les clés, mots de passe ou backend/.env dans Git.
Après sept jours, régénérer le certificat et approuver le nouveau certificat dans
le seul simulateur de recette. Sur iPhone physique, localhost désigne le téléphone :
ce montage est réservé au simulateur de ce Mac.

## Recette native reproductible (XCUITest)

Le pilotage interactif étant instable, l'utilisateur a autorisé XCUITest. Le
scheme partagé `AppClosure` contient la cible `AppUITests` : saisies et navigation
dans la vraie WebView, sans injection de session. Démarrer le seul iPhone 16e de
recette, les services ci-dessus et installer le certificat TLS local dans son
trousseau. Les comptes dédiés sont dans `local/comptes-ios-qa.json` (privé).

Après `npm run mobile:ios:preview` depuis frontend, lancer depuis backend :

```sh
npm run test:ios:native
# Rejouer un scénario seulement :
npm run test:ios:native -- --only=testSessionSurvivesForcedRelaunch
```

Le runner impose la base fictive loopback, les fournisseurs externes désactivés,
les assets preview et un seul iPhone démarré. `IOS_QA_SIMULATOR` permet de choisir
explicitement son UDID. La compilation utilise deux jobs et aucune signature.
Résultats, journaux et plan XCTest privé sont dans `local/ios-xctest/run-*`.
Ce plan contient les secrets de recette : ne jamais le publier.

Pour tester le clavier logiciel, désactiver « Connect Hardware Keyboard » dans
Simulator. Le relais dispose d'un contrôle de panne exclusivement local, protégé
par `local/ios-xctest/control-token` ; les tests rétablissent le mode online en fin
de scénario et le runner le rétablit également en fin d'exécution.

La suite couvre les quatre rôles non administrateurs, la relance forcée, la
connexion hors ligne et sa reprise, la requête bloquée et son délai maximal,
la déconnexion hors ligne après relance, la sauvegarde du profil avec conservation
de la saisie, le clavier logiciel, les deux rotations paysage et les marges
de sécurité. Elle complète la recette administrateur et les contrôles API.
