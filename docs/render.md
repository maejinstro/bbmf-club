# Render — preparation du deploiement sans Docker

Depot : https://github.com/maejinstro/bbmf-club ; branche main.
Architecture : un Web Service Node sert Angular et NestJS sur la meme origine ; PostgreSQL est un service separe. API sous /api/v1 ; cookie de session sous /api/v1/auth. Le mode local reste sur deux ports lorsque SERVE_FRONTEND n'est pas active.

## 1. PostgreSQL

Creer une base PostgreSQL neuve, dans le meme compte et la meme region que le service web. Choisir le plan et verifier son cout, sa retention et sa duree de disponibilite dans Render avant creation. Aucun service payant n'a ete cree par l'assistant.
Utiliser les parametres internes pour DB_HOST, DB_PORT, DB_DATABASE, DB_USERNAME et DB_PASSWORD. DB_SSL=false correspond ici au reseau prive Render, pas a une connexion publique. Pour une connexion externe, configurer TLS avec validation de certificat. Ne pas importer la base locale de demonstration.

## 2. Web Service

Connecter le depot prive via l'autorisation GitHub de Render, en limitant l'acces a bbmf-club.

- Runtime : Node
- Branche : main
- Root Directory : laisser vide
- Build Command : node render-build.mjs
- Start Command : cd backend && npm run start:render
- Health Check Path : /api/v1
- Nombre d'instances initial : 1

Le script build installe les dependances verrouillees (y compris les outils de compilation), puis compile Angular et NestJS. Le demarrage applique les migrations et initialise uniquement le premier administrateur et la saison, avant de lancer le serveur. En cas d'echec, le demarrage s'arrete. Ne pas executer les scripts seed-local ou de recette sur cette base.

## 3. Variables serveur

```dotenv
NODE_ENV=production
NODE_VERSION=24.22.3
HOST=0.0.0.0
SERVE_FRONTEND=true
TRUST_PROXY_HOPS=1
FRONTEND_URL=https://ADRESSE-EXACTE-DU-SERVICE.onrender.com
CORS_ORIGINS=https://ADRESSE-EXACTE-DU-SERVICE.onrender.com
DB_HOST=HOTE-INTERNE-RENDER
DB_PORT=5432
DB_DATABASE=NOM-BASE
DB_USERNAME=UTILISATEUR-BASE
DB_PASSWORD=SECRET-BASE
DB_SSL=false
JWT_SECRET=SECRET-ALEATOIRE-AU-MOINS-48-CARACTERES
INITIAL_ADMIN_EMAIL=ADRESSE-ADMIN
INITIAL_ADMIN_USERNAME=responsable
INITIAL_ADMIN_PASSWORD=MOT-DE-PASSE-TEMPORAIRE-UNIQUE
INITIAL_SEASON=2026-2027
ZEPTOMAIL_API_KEY=
EMAIL_FROM=
```

Laisser Render fournir PORT. Remplacer toutes les valeurs d'exemple dans son interface, jamais dans Git. FRONTEND_URL et CORS_ORIGINS doivent correspondre exactement a l'origine HTTPS publique, sans chemin ni slash final. Ne pas conserver localhost dans ces variables.
TRUST_PROXY_HOPS=1 correspond au proxy Render directement devant NestJS ; revoir ce reglage si un autre proxy est ajoute.
ZeptoMail reste facultatif : les liens sont traitables manuellement tant que le domaine/expediteur ne sont pas valides.
Apres changement du mot de passe initial par l'administrateur, retirer INITIAL_ADMIN_PASSWORD de Render.

## 4. Controle avant ouverture aux joueurs

Verifier HTTPS, /login et /dashboard apres F5, connexion admin, changement initial du mot de passe, rotation/deconnexion de session, invitations, reset et refus de reutilisation. Verifier les cinq roles et l'absence d'acces aux donnees reservees. Tester sauvegarde et restauration PostgreSQL avant les donnees reelles.
Le domaine bbmf.be sera raccorde ensuite ; mettre alors a jour FRONTEND_URL/CORS_ORIGINS. Aucun DNS web n'est modifie pendant cette preparation.

## Sources

https://render.com/docs/deploy-node-express-app
https://render.com/docs/web-services
https://render.com/docs/postgresql-creating-connecting

Preparation locale uniquement : aucun service Render cree, aucune base distante modifiee, aucune certification de production.
