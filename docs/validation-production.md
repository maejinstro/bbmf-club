# Validation de la préparation - 9 novembre 2026

## 1. Résultats exécutés après corrections

| Contrôle | Résultat |
|---|---|
| Compilation NestJS | Réussie |
| Tests backend | 60 réussis sur 13 fichiers |
| Compilation Angular | Réussie |
| Tests Angular | 31 réussis sur 8 fichiers après adaptation mobile |
| Configuration Docker Compose | Validation syntaxique réussie |
| Scripts Node bootstrap et recette | Syntaxe vérifiée |
| Script PowerShell sauvegarde | Syntaxe vérifiée |
| Recette HTTP réelle des cinq rôles | 85 contrôles réussis ; rapport local vérifié |
| Navigateur après les dernières corrections | Connexion admin et adaptation mobile contrôlées à 320/390 px ; retour ordinateur contrôlé |
| Construction/exécution des conteneurs | Non effectuée : moteur Docker injoignable |
| Sauvegarde/restauration réelle | Non effectuée |

Les tests backend remplacent les dépendances nécessaires, notamment PostgreSQL. Leur succès ne valide pas les requêtes SQL ni le proxy en production. Le contrôle navigateur administrateur réussi précédemment constitue un point de contrôle antérieur aux derniers changements.

## 2. Défauts corrigés

- Suppression du chargement automatique des données fictives dans le démarrage de production.
- API séparée des routes Angular par le préfixe de proxy `/api/v1` ; cookie de renouvellement adapté à ce chemin.
- Révocation effective des jetons d'accès par session, et invalidation des anciennes versions après changement du mot de passe.
- Rotation du secret de renouvellement avec identifiant de session stable pour les onglets existants.
- Refus explicite des écritures provenant d'origines étrangères, configuration HTTPS et Swagger non exposé en production.
- Rôle applicatif PostgreSQL séparé du superutilisateur et validation TLS activée lorsque DB_SSL=true.
- Modification de ses champs de profil autorisés pour les cinq rôles ; entraîneurs-joueurs inclus dans la liste sportive.
- Adaptation des anciens libellés de poste dans les réponses de profil pour permettre leur édition.
- Politique de réinitialisation alignée sur le changement initial : 12 caractères minimum et limite bcrypt de 72 octets.

## 3. Recette HTTP exécutée et rapport vérifié

Le rapport `local/recette-api.json` contient `passed=true`, 85 contrôles déclarés et 85 résultats enregistrés. Exécution : 9 novembre 2026 à 15:24:26, heure de Bruxelles. Les lignes de contrôle créées sont : adversaire 7, salle 4, match 11 et entraînement 9. Le refus de connexion précédent est donc dépassé par ce résultat réussi depuis le terminal utilisateur.

`backend/scripts/recette-local.mjs` utilise les vrais endpoints sur la base fictive et vérifie : connexion des cinq rôles, profil personnel, lecture du rôle actuel, saison courante/historique, refus sur les autres fiches, confidentialité financière, restrictions d'administration, écritures de match/séance, présence joueur/coach, renouvellement, rejeu et révocation à la déconnexion.

Le script conserve des lignes de contrôle préfixées RECETTE et ne supprime aucune donnée métier. Il s'arrête au premier échec et écrit son résultat sans secret dans `local/recette-api.json`.

Après redémarrage de l'API mise à jour, lancer depuis backend :

```powershell
node scripts/recette-local.mjs
```

La recette complète doit également couvrir : invitation/activation avec un utilisateur distinct, réception du courriel si configuré, réinitialisation et changement initial dans le navigateur par le titulaire, écrans des cinq rôles, mobile, HTTPS, routes directes après rechargement et sauvegarde/restauration sur la préproduction.

## 4. Décision

### Adaptation mobile du site Angular

Périmètre confirmé : site utilisable sur téléphone, même frontend et apparence générale conservés. Navigation repliable avec état accessible, fermeture après choix de page, zones tactiles agrandies, champs de saisie à 16 px, cartes et indicateurs en grille adaptée. Le défilement horizontal des tableaux reste limité à leur conteneur.

Contrôles navigateur effectués : connexion administrateur, ouverture/fermeture du menu, fermeture après navigation, tableau de bord, entraînements, tableau cotisations/affiliations, administration, formulaire de nouveau match, joueurs et profil. Connexion et demande de réinitialisation contrôlées à 320 et 390 px ; écran ordinateur contrôlé après réinitialisation du format. Aucune largeur de page supérieure à la largeur disponible sur les écrans mesurés. Le tableau des cotisations défile localement. Aucun avertissement ni erreur console capturé pendant ce parcours.

La compilation Angular réussit. Les 31 tests passent sans erreur non gérée. Ces contrôles utilisent le navigateur du poste avec un format téléphone ; ils ne remplacent pas un essai sur appareils Android/iOS réels et ne couvrent pas toutes les écritures dans tous les formats.

Préparation technique revue et testée au niveau indiqué. Déploiement non exécuté. Mise en service avec données réelles non approuvée techniquement tant que les contrôles restants n'ont pas abouti. Fiabilité Z pour les observations consignées ; aucun pourcentage d'achèvement global n'est déduit des tests unitaires.

### Parcours invitation / activation — contrôle du 9 novembre 2026

- Compte fictif créé dans le navigateur : recette_activation_20261109 (adresse example.test).
- Demande publique de lien : message neutre confirmé ; demande visible dans l'administration.
- Lien de secours généré avec le mode activation ; ancien lien invalidé et refusé avant toute saisie de mot de passe (aucun champ affiché).
- Écran amélioré : contrôle préalable du lien, confirmation du mot de passe, distinction activation/réinitialisation, formulaire masqué après succès, erreurs réseau distinguées des liens invalides.
- Vérification technique : builds backend/frontend réussis ; 61 tests backend et 34 tests frontend réussis.
- Validation navigateur non terminée : définition du mot de passe par l'utilisateur, connexion du nouveau joueur, réinitialisation et rejeu après consommation restent à observer.
- Distribution réelle par e-mail non validée ; test réalisé avec le lien de secours local.

## Point de controle du 10 novembre 2026 - parcours local des comptes

- Nettoyage confirme : backend/src/dashboard conserve, backend/src/dashbord absent. Le module actif reste DashboardModule.
- Verification executee apres suppression : compilations NestJS et Angular reussies, 59 tests backend et 34 tests frontend reussis, verification des fixtures reussie. Les deux tests de construction du module historique ont disparu avec le dossier supprime.
- Demande publique envoyee pour le compte recette_activation_20261109 : message neutre de prise en charge observe.
- L'utilisateur declare le mot de passe reinitialise. La saisie et la validation du nouveau mot de passe n'ont pas ete observees par l'agent.
- Connexion du compte recette_activation_20261109 observee dans le navigateur, role Joueur, statistiques collectives chargees. Rechargement du tableau de bord : session conservee et donnees rechargees.
- Lien rouvert en mode activation : message « Ce lien est invalide, expire ou deja utilise. » et aucun formulaire de mot de passe. Ce constat confirme le refus du lien mais ne distingue pas expiration et consommation.
- Le code invalide les demandes et efface leur empreinte de jeton apres changement du mot de passe, dans une transaction. La livraison reelle des e-mails et un cycle distinct en mode reset avec rejeu immediat restent a valider.
- Decision : point de controle local consigne, connexion joueur et refus du lien verifies. La recette exhaustive activation/reinitialisation ne doit pas etre declaree entierement observee.
- Suite convenue : poursuivre sans Docker. Envoi reel des e-mails, sauvegarde/restauration, appareils physiques et hebergement HTTPS restent a traiter.

Fiabilite Z pour les controles directement observes. La reinitialisation elle-meme est une confirmation utilisateur.

## Diagnostic connexion du 11 novembre 2026

- Frontend reellement servi sur http://localhost:4200 ; GET /config.js retourne 200.
- Avant correction, config.js associait 4200 au backend 3000. AuthService utilise cette adresse avec /auth/login, sans proxy Angular configure.
- GET http://localhost:3100 retourne 200. La requete vers localhost:3000 expire apres 4 secondes.
- POST /auth/login sur 3100 avec Origin http://localhost:4200 et corps vide retourne 403 Origine non autorisee, avant toute validation des identifiants. OPTIONS retourne 204 sans Access-Control-Allow-Origin pour 4200.
- Les journaux local/backend.log sont anciens (10 novembre), local/backend-errors.log est vide : ils ne prouvent pas l'etat du processus actif.
- Corrections : frontend/public/config.js et frontend/src/environments/environment.ts pointent sur 3100 ; backend/.env autorise 4200 et definit FRONTEND_URL sur 4200 ; configure-local.mjs et demarrer-local.ps1 alignent les prochains demarrages sur 4200/3100. L'autorisation locale 4400 est conservee.
- Apres correction : GET 4200/config.js confirme l'adresse 3100 ; build frontend reussi ; 24 tests cibles auth.reset et runtime reussis. Premiere execution des tests bloquee par EPERM sur le cache temporaire, puis execution reussie avec TEMP/TMP sous tmp/vitest.
- Le backend deja actif conserve l'ancienne configuration : nouveau POST depuis Origin 4200 toujours refuse en 403. Redemarrage requis. Inspection CIM des processus indisponible ; aucun outil de controle visuel expose dans cette session. Aucun processus existant arrete.
- Recette interactive non executee : activation, connexion, reset, nouvelle connexion et rejet immediat des deux liens restent a observer apres redemarrage et saisie des mots de passe par l'utilisateur. Aucun resultat anterieur assimile a cette recette.


## Recette du compte du 11 novembre 2026 — suite

- Compte : recette_compte_1794419935813.
- Apres redemarrage : preflight CORS autorise localhost:4200 ; connexion administrateur HTTP 200.
- Activation et premiere connexion confirmees par utilisateur. Lien activation valide avant usage puis invalide apres usage.
- Lien de reset genere sur localhost:4200 et confirme valide avant usage. Captures utilisateur : message de modification du mot de passe reussie, puis tableau de bord de ce compte avec role Joueur. La saisie du nouveau mot de passe reste effectuee par utilisateur.
- Controle HTTP apres usage des deux liens : endpoint password-link-status retourne 200 avec valid:false pour activation et reset (2026-11-11T18:06:27.057Z).
- Limite : controle du statut des liens effectue, mais aucune seconde soumission de mot de passe via ces liens et aucun test de refus de l'ancien mot de passe. Livraison de courriel non validee : liens obtenus par traitement administratif local.


### Cloture de la recette locale du compte

Utilisateur confirme la connexion avec le nouveau mot de passe. Deux soumissions HTTP de reutilisation vers /auth/reset-password effectuees avec des mots de passe aleatoires non conserves : [{"purpose":"activation","status":401,"message":"Lien de réinitialisation invalide ou expiré."},{"purpose":"reset","status":401,"message":"Lien de réinitialisation invalide ou expiré."}]. Les deux liens utilises sont effectivement refuses. Recette locale activation/connexion/reset/nouvelle connexion/rejet des liens terminee ; livraison de courriel toujours exclue de cette validation. Date : 2026-11-11T18:13:21.546Z.
