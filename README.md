# ClubWebApp 1.0 - reprise locale

## 1. État vérifié le 9 novembre 2026

La version `CLUB_Dev_2026-11-05` a été copiée ici sans remplacer les sources. Le PDF de cadrage fourni a été lu sur ses 16 pages. La reprise est retenue car le socle contient déjà NestJS/TypeORM, Angular, les migrations initiales, l'authentification, les saisons, matchs, feuilles de match et statistiques. Les anciens bilans ne sont pas utilisés comme preuve de fonctionnement actuel.

- Compilation NestJS et compilation Angular réussies.
- Tests : 21 backend et 29 Angular réussis.
- 426 lignes fictives définies et contrôlées hors base.
- Angular a démarré sur `http://127.0.0.1:4400`.
- **Installation confirmée par le journal fourni ensuite :** base créée depuis le terminal utilisateur avec un compte autorisé ; huit migrations appliquées et validées par COMMIT ; insertion du jeu fictif annoncée comme réussie. La première erreur 42501 concernait uniquement le rôle sans droit de création, puis a été résolue.
- **Correction après démarrage réel :** le backend s'arrêtait car `ClubModule` n'importait pas directement `UsersModule`, requis par `JwtAuthGuard`. Cet import est ajouté et un test charge désormais les vrais modules et le vrai garde avec seulement PostgreSQL simulé. Les scripts PowerShell sont enregistrés en UTF-8 avec BOM pour Windows PowerShell 5.1.
- **Encore à vérifier :** redémarrage du backend corrigé, disponibilité effective des deux serveurs et recette de bout en bout. La connexion depuis les outils reste refusée avec `EACCES`. Aucun succès en navigateur authentifié n'est revendiqué. Le PDF décrit le point de contrôle antérieur à cette installation ; les valeurs fictives restent identiques.

## 2. Changements

L'apparence du socle est conservée. La navigation ajoute « Vie du club » et « Mon profil ». Le nouvel écran reprend les cartes, formulaires et couleurs existants. Il gère séances, disponibilités et présences, cotisations, affiliations, informations du club et création d'adversaires/salles. Ces parcours utilisent des endpoints NestJS reliés à TypeORM ; les tests unitaires remplacent PostgreSQL par des doubles.

Le backend relit les rôles actuels en base. L'administration financière et les informations du club sont modifiables uniquement par l'admin. Un joueur voit uniquement ses données financières, ne peut pas modifier la présence d'autrui ni certifier sa présence physique. Les réponses aux séances sont clôturées au début pour le joueur. L'encadrement peut constater les présences. Ces choix d'implémentation nouveaux restent à confirmer dans la recette métier.

Migration ajoutée : `1794500000000-CompleteClubConstraints`, pour statuts, rôles, paiements et cohérence des scores. `synchronize=false` est conservé. Les migrations sont exécutées uniquement depuis `src/migrations` compilé dans `dist/migrations`, conformément au datasource du socle.

## 3. Installation sur le poste

Prérequis : Node/npm et PostgreSQL démarré ; dépendances présentes dans les deux dossiers. Les dépendances ont été copiées depuis la version existante, sans changement des lockfiles. Une installation neuve peut utiliser `npm ci` dans chaque dossier lorsque le réseau est disponible.

La configuration locale `backend/.env` contient la connexion PostgreSQL reprise localement et un nouveau secret JWT aléatoire. Aucun secret n'est publié. Pour une autre installation, partir de `backend/.env.example` et renseigner localement ses valeurs.

Dans PowerShell, depuis ce dossier :

```powershell
.\installer-local.ps1
.\demarrer-local.ps1
```

L'installation crée `club_local_20261109`, applique les migrations puis insère le jeu fictif en transaction. Si le rôle applicatif ne peut pas créer une base, le script demande un compte PostgreSQL autorisé et son mot de passe masqué. Le nouveau propriétaire reste le rôle applicatif configuré. Aucune base n'est supprimée. Le chargement refuse toute table métier non vide.

L'installation produit `local/comptes-demo.txt` : identifiants et mot de passe aléatoire, strictement pour cette démonstration. Ce fichier n'existe qu'après lancement du chargement. Il n'est pas inclus dans le PDF.

- Interface : `http://localhost:4400`
- API : `http://localhost:3100`
- Swagger : `http://localhost:3100/api`
- Journaux : `local/backend.log`, `local/backend-errors.log`, `local/frontend.log`, `local/frontend-errors.log`.

Si le port 4400 est déjà utilisé par la session de développement de cette reprise, arrêter cette session avant le lanceur. Celui-ci refuse les ports occupés et ne tue aucun processus existant.

## 4. Données et documentation

`backend/scripts/local-fixtures.mjs` est la source unique du jeu. `docs/donnees-fictives.json` et `docs/inventaire-donnees-fictives.pdf` décrivent les mêmes 426 lignes : 20 comptes, 2 saisons, 1 club, 6 adversaires, 3 salles, 10 matchs, 170 feuilles, 8 séances, 136 présences, 34 cotisations, 34 affiliations et 2 agrégats de référence.

Résultat courant attendu : 4 matchs joués, 2 victoires, 1 nul, 1 défaite, 7 points, 7 buts pour et 7 contre. Le classement `standing` du jeu constitue une référence initiale ; les statistiques affichées sont calculées depuis les matchs réels par le dashboard.

Pour regénérer le PDF, utiliser Python avec ReportLab/pypdf et `docs/generer-pdf.py`. Aucun secret n'y est inclus.

## 5. Vérification et recette restante

```powershell
.\verifier-local.ps1
```

Le script place les fichiers temporaires dans le projet pour éviter le refus de renommage des caches du système. Il compile les deux applications, lance les tests et contrôle les fixtures.

Après installation, vérifier manuellement :

1. Connexion et déconnexion pour les cinq rôles ; rechargement F5 ; session expirée et refus sans JWT.
2. Saison courante pour player ; refus de la saison historique ; lecture historique pour encadrement/admin.
3. Création/modification de matchs, scores, domicile/extérieur et totaux attendus.
4. Disponibilité du joueur ; correction motivée et verrou par l'encadrement ; statistiques après match joué.
5. Nouvelle séance, modification, disponibilité personnelle, refus de réponse après début et présence encadrement.
6. Modification de cotisation/affiliation par admin, lecture personnelle et refus d'écriture pour les autres rôles.
7. Création d'un compte par invitation, lien de secours via l'administration, activation et réinitialisation.
8. Modification du club, ajout d'adversaire et de salle puis utilisation dans un match.
9. Vérification desktop/mobile, erreurs de formulaire, navigation et absence de débordement.

API de classement externe, inscription publique et temps réel n'ont pas été ajoutés : le PDF ne les établit pas comme exigences confirmées. Le courriel externe n'est pas requis pour le traitement manuel local des liens.

## 6. Contrôle navigateur et préparation de production

La consultation administrateur a ensuite été vérifiée dans un nouvel onglet : 20 comptes, deux saisons, huit entraînements, présences, cotisations, affiliations, informations du club et détails de matchs chargés. Les statistiques courantes (4 joués, 7 points, buts 7-7) et historiques (2 joués, 3 points, buts 4-3) sont conformes. Le rechargement conserve la session ; aucune erreur console n'a été capturée sur ce parcours. Ceci ne couvre pas toutes les écritures ni tous les rôles.

La suite de travail est décrite dans `DEPLOIEMENT.md` : Compose avec HTTPS, API sous `/api/v1`, absence de seed en production, révocation des sessions, profils encadrement et liste incluant les entraîneurs-joueurs. Les derniers tests backend comptent 60 cas réussis. Après ces changements, redémarrer l'API puis lancer `node scripts/recette-local.mjs` depuis `backend/` pour la recette réelle des cinq rôles.

La recette a ensuite réussi depuis le terminal utilisateur : **85 contrôles HTTP réels**, avec `passed=true` et 85 résultats confirmés dans `local/recette-api.json` le 9 novembre 2026 à 15:24, heure de Bruxelles. Le lanceur `recette-local.ps1` démarre l'API si nécessaire et attend sa disponibilité avant les tests. Docker Compose est syntaxiquement valide, mais le moteur Docker n'est pas disponible pour construire/tester les conteneurs. Invitations/réinitialisations dans le navigateur, mobile, sauvegarde/restauration, HTTPS et recette de préproduction restent non validés ; l'application n'est pas certifiée prête à déployer. Les anciennes sections et le PDF conservent les points de contrôle historiques.

Fiabilité Z pour les fichiers et résultats effectivement observés, dans les limites indiquées.

## 7. Adaptation mobile

Le site Angular est adapté aux écrans de téléphone : menu repliable accessible, fermeture après navigation, champs et boutons tactiles, grille du dashboard et tableaux défilants localement. Contrôle navigateur réalisé aux formats 320 et 390 px sur les principales pages, avec connexion administrateur et absence de débordement global sur les vues mesurées. Retour au format ordinateur vérifié. Compilation réussie et 31 tests Angular validés. Essais sur téléphones physiques encore à effectuer.
