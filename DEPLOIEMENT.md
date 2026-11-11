> Cible actuelle : Render sans Docker. Voir [docs/render.md](docs/render.md). Les instructions Docker ci-dessous sont historiques.

# Préparation du déploiement - état au 9 novembre 2026

## 1. État et limite

Le déploiement est préparé, pas exécuté. Le choix du serveur, du domaine et la configuration des vrais secrets restent nécessaires. Aucune application ni base réelle n'a été publiée ou remplacée.

Le parcours administrateur a été observé dans le navigateur local : 20 comptes, deux saisons, huit entraînements, feuilles de présence, cotisations/affiliations et statistiques conformes pour les deux saisons. Le rechargement conservait la session. Ces contrôles ont précédé les derniers renforcements de session : ils doivent être rejoués après redémarrage.

Derniers contrôles exécutés : compilations backend/frontend, 60 tests backend et 29 tests Angular réussis. La recette HTTP réelle des cinq rôles a ensuite réussi depuis le terminal utilisateur : 85 contrôles, rapport local vérifié (`passed=true`, 85 résultats). La configuration Compose est syntaxiquement valide, mais les images et le proxy n'ont pas été exécutés : le moteur Docker du poste est absent/injoignable. La sauvegarde/restauration est scriptée, pas testée. **Pas de certification de mise en production à ce stade.**

## 2. Architecture préparée

- Caddy reçoit le trafic HTTPS du domaine et relaie vers Nginx.
- Nginx sert Angular, y compris ses routes directes/F5. Seul `/api/v1/` est relayé au backend ; le préfixe est retiré par le proxy.
- Les cookies du backend sous `/auth` sont réécrits vers `/api/v1/auth` par Nginx.
- NestJS écoute uniquement sur le réseau de conteneurs ; les ports backend et PostgreSQL ne sont pas publiés sur l'hôte.
- PostgreSQL utilise un volume persistant. L'arrêt des conteneurs ne doit pas supprimer ce volume. Son initialisation crée un rôle applicatif `club`, propriétaire de la base, sans droits superutilisateur ni création de rôles/bases ; le secret d'administration PostgreSQL reste distinct et n'est pas transmis au backend.

Le démarrage du backend applique les migrations et crée seulement l'admin initial et la saison. Aucun script de démonstration n'est lancé. Le code refuse une configuration de production sans secrets, origines HTTPS et paramètres PostgreSQL. Swagger est désactivé en production.

## 3. Installation initiale sur une base neuve

Sur un serveur disposant de Docker/Compose et joignable aux ports 80/443 :

1. Faire pointer le DNS du domaine vers le serveur.
2. Copier `.env.production.example` vers `.env.production`.
3. Renseigner le domaine, trois secrets aléatoires distincts (DB applicative, administration PostgreSQL, JWT), le vrai courriel admin, son identifiant et un mot de passe temporaire unique. Ne pas placer ce fichier dans Git ni dans un PDF.
4. Facultativement, configurer l'expéditeur et la clé du service de courriel. Sinon l'admin traite manuellement les liens depuis son espace.
5. Exécuter :

```powershell
docker compose --env-file .env.production -f compose.production.yaml config --quiet
docker compose --env-file .env.production -f compose.production.yaml up -d --build
docker compose --env-file .env.production -f compose.production.yaml logs --tail 100 backend
```

Vérifier le HTTPS, la connexion admin, le changement de mot de passe initial, la création d'un compte par invitation et la lecture des pages après F5. Le changement du mot de passe est effectué par le titulaire du compte. Après la première activation réussie, retirer la valeur `INITIAL_ADMIN_PASSWORD` du fichier des secrets ; le bootstrap n'en exige une que lorsqu'aucun admin n'existe. Ne jamais réutiliser le mot de passe initial.

## 4. Connexions et sécurité

Les rôles sont relus en base à chaque requête. Un jeton d'accès porte l'identifiant stable d'une session ; sa révocation invalide immédiatement ce jeton. La rotation remplace le secret de renouvellement tout en conservant cet identifiant pour les autres onglets. Les changements de mot de passe invalident les versions précédentes et les sessions de renouvellement. Les anciennes connexions devront se reconnecter ou renouveler leur session après cette mise à jour.

Les requêtes d'écriture avec une origine étrangère sont refusées explicitement ; CORS seul ne suffit pas à empêcher leur exécution. HTTPS et cookies Secure sont requis pour la configuration proposée. `TRUST_PROXY_HOPS=2` correspond uniquement au chemin Caddy → Nginx → NestJS de ce Compose ; toute autre architecture nécessite de le réévaluer.

Pour un PostgreSQL managé : configurer ses paramètres de connexion et `DB_SSL=true` avec `DB_SSL_CA` si son autorité de certification n'est pas déjà reconnue. La validation du certificat reste active. Le Compose livré utilise `DB_SSL=false` uniquement pour son PostgreSQL interne ; il ne constitue pas une configuration à recopier pour une base publique distante.

## 5. Recette HTTP des cinq rôles en local

Après redémarrage de l'API mise à jour, dans un autre terminal :

```powershell
cd backend
node scripts/recette-local.mjs
```

Ce script est verrouillé sur le jeu fictif `club_local_20261109`. Il lit les identifiants dans le fichier local sans les afficher, vérifie les cinq rôles et leurs refus, le profil personnel, la confidentialité financière, des écritures de séance/match, la rotation, le rejeu et la déconnexion. Rapport : `local/recette-api.json`, sans jeton ni mot de passe.

Il ajoute quelques lignes identifiées `RECETTE-...` ; elles sont conservées pour traçabilité. Aucun utilisateur ni historique existant n'est supprimé. Les calculs collectifs de référence restent ceux des quatre matchs joués, car le match de contrôle demeure reporté. Le script s'arrête au premier échec ; un succès partiel n'est pas une validation.

Les invitations et réinitialisations restent à vérifier complètement avec un compte de test distinct ; la livraison réelle du courriel dépend de la configuration externe. Les contrôles mobiles et les refus d'accès dans l'interface de chaque rôle restent à rejouer en préproduction.

## 6. Données réelles

Ne pas publier la base de démonstration puis en remplacer les lignes à la main. Créer une base neuve, appliquer les migrations et ajouter les vrais membres via les invitations. Reprendre toute donnée historique par un import séparé, contrôlé et sauvegardé. Les 426 lignes du PDF décrivent le jeu initial, pas les lignes supplémentaires de recette.

Le poste de démonstration ne doit pas être connecté à la base de production. Un seul administrateur initial réel est créé ; aucun des 20 comptes fictifs n'est transféré.

## 7. Sauvegarde et restauration

Sur le serveur Windows correspondant à ce Compose :

```powershell
.\sauvegarder-production.ps1 -TesterRestauration
```

Le script utilise `pg_dump` au format custom puis `docker cp` pour préserver le binaire. L'option de contrôle restaure dans une nouvelle base horodatée et la conserve. La base de production n'est pas écrasée. Vérifier les volumes et des relations métier, puis conserver une copie chiffrée hors serveur avec une rétention définie. Sur Linux, appliquer les mêmes commandes Docker/pg_dump/pg_restore avec les chemins et l'ordonnanceur du serveur.

Références officielles consultées :

- https://docs.nestjs.com/security/cors
- https://docs.nestjs.com/security/csrf
- https://www.postgresql.org/docs/18/backup.html
- https://www.postgresql.org/docs/18/app-pgdump.html

## 8. Mise à jour et retour arrière

Avant toute mise à jour : sauvegarde, restauration de contrôle et conservation de la version précédente. Exécuter les migrations sur une préproduction avant le serveur réel. Éviter de lancer plusieurs exemplaires du migrateur en parallèle. Revenir à l'image précédente seulement si elle reste compatible avec le schéma ; sinon restaurer la sauvegarde dans une nouvelle base et basculer après contrôle. Une migration `down` n'est pas un substitut à une sauvegarde testée.

Fiabilité Z pour les fichiers, tests et blocages observés ; comportements Docker/HTTPS et restauration non exécutés.
