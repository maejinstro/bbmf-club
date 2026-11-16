> Mise a jour du 16 novembre 2026 : voir validation-locale-2026-11-16.md pour les nouveaux resultats (67 tests backend, 35 frontend, 85 controles HTTP et cycle de compte/sessions). Les constats ci-dessous restent ceux du 12 novembre. Aucun deploiement autorise dans le lot courant.

# Rapport d’avancement technique — BBMF Club

## 1. Identification du projet

- **Projet :** ClubWebApp / BBMF Club.
- **Objectif :** gestion privée d’un club sportif : membres, saisons, matchs, entraînements, disponibilités, présences, statistiques et suivi administratif, pour un effectif initial d’environ vingt membres.
- **Stack installée vérifiée :** Angular 22.2.3, Ionic Angular 9.0.11, Capacitor 8.6.0 ; NestJS 12.2.0, TypeORM 1.1.2, PostgreSQL local 18.6 ; Node.js 24.22.3, npm 11.19.1. Les plages des manifestes peuvent différer des versions effectivement installées.
- **Environnement principal :** Windows / PowerShell, application web et projet Android natif ; cible iOS préparée au niveau JavaScript.
- **Date du bilan :** 12 novembre 2026, contrôles réalisés vers 23 h 16–23 h 22, heure de Bruxelles. Les dates ISO des rapports historiques sont en UTC.

## 2. État général

Le socle métier dispose d’une recette HTTP historique réussie de 85 contrôles, d’un parcours local d’activation et de réinitialisation validé, et d’un service distant répondant sur son URL Render. L’intégration Ionic et le projet Android sont présents dans la branche principale. La documentation rapporte une compilation, une installation et une recette de session Android réussies sur émulateur.

L’audit actuel confirme les compilations backend, web et mobile, les tests frontend et l’accès en lecture à PostgreSQL local. Les services HTTP locaux ne répondent pas au moment du contrôle : les ports 3100 et 4200 refusent la connexion. Cela ne démontre pas une panne du code ; aucun démarrage n’a été tenté pendant l’audit. Le formulaire distant /login répond en 200 ; une session authentifiée n’a pas été rejouée.

La livraison réelle des courriels, les notifications, les appareils physiques, iOS, la sauvegarde régulière et la qualification complète du déploiement courant restent incomplètes. L’identité exacte du commit servi par Render n’est pas confirmée. Aucun pourcentage global n’est établi faute de périmètre d’acceptation exhaustif et pondéré.

## 3. Architecture actuelle

**Frontend.** Application Angular à composants autonomes, routage public et protégé, services HttpClient, signaux de session et gardes de rôles. Ionic fournit le shell mobile sans remplacement général des écrans existants. Deux builds distincts : web dans frontend/dist/club-web-app-f/browser et mobile dans frontend/dist/mobile/browser.

**Backend et API.** NestJS organisé en modules auth, users, dashboard, club, matchs, feuilles de match, saisons, adversaires et salles. Validation des entrées, restrictions par rôle, Helmet et limitation de débit sur les routes sensibles. Swagger est réservé au développement. Le mode hébergé sert aussi Angular et préfixe les contrôleurs par /api/v1.

**Données.** PostgreSQL avec huit migrations TypeORM ; synchronize est désactivé. La base locale fictive est distincte de la base de test distante et des bases locales de restauration. Aucun chargement automatique des fixtures dans le démarrage de production.

**Authentification.** Jeton d’accès conservé dans sessionStorage ; renouvellement par cookie HttpOnly, Secure en production, SameSite=Lax. Rotation et révocation des sessions, changement initial et liens de mot de passe à usage unique. Cinq rôles : admin, coach, staff, coach_player et player. Le code de renouvellement prévoit sept jours ; les liens de mot de passe trente minutes.

**Mobile.** Projet Android be.bbmf.club, minSdk 24, compileSdk/targetSdk 36 ; émulateur API 37 mentionné dans la dernière recette. CapacitorHttp est activé pour les échanges natifs. Aucun projet iOS généré n’est suivi dans le dépôt.

**Services externes et déploiement.** Hébergement Node Render, PostgreSQL distant prévu dans la même région, envoi transactionnel ZeptoMail Europe. Domaine bbmf.be enregistré chez Infomaniak selon le point de référence du 11 novembre. DNS et activation ZeptoMail actuels : À vérifier. Docker correspond à une voie historique, pas à la cible retenue.

## 4. Fonctionnalités

Les validations ci-dessous portent uniquement sur le périmètre indiqué ; une validation historique ne certifie pas chaque écran du commit actuel.

| Fonctionnalité | État | Validation | Remarque |
|---|---|---|---|
| Activation, login, reset et refus des liens utilisés | VALIDÉ | Recette locale du 11 novembre, confirmations de saisie et refus HTTP 401 conservés | Envoi manuel des liens ; réception mail exclue |
| Sessions, rotation, révocation, rôles | VALIDÉ | Tests unitaires actuels et recette HTTP historique des cinq rôles | Expiration longue et révocation sur appareils à compléter |
| Membres et profils | VALIDÉ | Périmètre lecture/édition et refus de rôles de la recette HTTP à 85 contrôles | Nouvelle recette visuelle du commit actuel à faire |
| Matchs, entraînements, disponibilités et présences | VALIDÉ | Écritures et lectures API documentées dans cette recette | Validation de tous les parcours mobiles non acquise |
| Statistiques et saisons | VALIDÉ | Fixtures contrôlées aujourd’hui ; agrégats historiques API | Comparaison des données distantes actuelles non effectuée |
| Cotisations et affiliations | VALIDÉ | Lectures, restrictions financières et écritures de référence contrôlées historiquement | Pas de paiement bancaire intégré revendiqué |
| Calendrier public et navigation complète | IMPLÉMENTÉ NON TESTÉ | Routes présentes ; aucune nouvelle recette complète de ce parcours | Le caractère public doit rester cohérent avec la confidentialité attendue |
| Application Android | PARTIEL | Recette émulateur documentée le 12 novembre ; build mobile actuel réussi | Appareil physique, expiration et révocation distante non validés |
| Application iOS | PARTIEL | Dépendances et commande de préparation présentes | Génération, Xcode, installation et session non validés |
| Envoi transactionnel ZeptoMail | PARTIEL | Tests de transport simulés présents | Configuration locale absente, réception réelle non vérifiée |
| Notifications de match / notifications push | À FAIRE | Aucun résultat pour firebase, web-push ou PushSubscription dans backend/src | Pas de chaîne de notification démontrée |
| Restauration d’une sauvegarde distante | VALIDÉ | Rapport v3 : schéma, 15 tables, 54 lignes, 13 séquences égaux | Snapshot précis ; pas de comparaison avec Render vivant |
| Sauvegarde régulière adaptée à Render | À FAIRE | Script existant fondé sur Docker | Planification, rétention et copie externe non démontrées |
| Déploiement du dernier commit | À VÉRIFIER | Pages distantes accessibles ; identité de version non contrôlée | Ne pas confondre dépôt à jour et déploiement à jour |

## 5. Travaux réalisés

Point de référence : commit 6f09910 du lot de préparation Render ; changements vérifiés jusqu’à ec2c674.

- **Frontend :** intégration du shell Ionic ; profil de build mobile séparé ; conservation du routeur et des écrans existants.
- **Authentification / sécurité :** correction de la déconnexion pour retirer immédiatement les vues protégées ; requête logout limitée à huit secondes ; activation du transport HTTP natif sans affaiblissement CORS/TLS côté serveur.
- **Base de données :** comparateur de restauration v3, comparaison canonique sur un même serveur et une référence isolée ; égalité du snapshot obtenue et rapport conservé.
- **Infrastructure :** version Node verrouillée sur 24.22.3 ; projet Android natif ajouté ; outils de préparation Android/iOS.
- **Tests :** recette émulateur consignée ; compilations et suites relancées pendant cet audit. L’installation propre des dépendances et Gradle n’ont pas été rejoués aujourd’hui.
- **Documentation :** dossiers d’adaptation Ionic, vérification de restauration, préparation Render et validation locale. Certains fichiers conservent des sections historiques contradictoires ; les résultats les plus récents prévalent uniquement dans leur périmètre.

## 6. Tests et validations

| Test | Résultat | Statut |
|---|---|---|
| Node et npm | v24.22.3 / 11.19.1 observés | VALIDÉ |
| Cohérence manifestes / lockfiles | engines, dependencies et devDependencies identiques dans les deux projets | VALIDÉ |
| Installation propre npm ci | Non exécutée pendant l’audit | À VÉRIFIER |
| Build NestJS | Code de sortie 0 | VALIDÉ |
| Build Angular web | Réussi ; bundle initial 599,63 ko, avertissement au seuil 500 ko | VALIDÉ |
| Build Angular mobile | Réussi ; bundle initial 599,45 ko, même avertissement | VALIDÉ |
| Tests frontend | 34/34, neuf fichiers | VALIDÉ |
| Tests backend, premier passage simultané avec les contrôles frontend | 66/67 ; hosting.spec.ts dépasse 5 s | BLOQUÉ |
| Test hosting isolé | 1/1 réussi, sans changement de code | VALIDÉ |
| Tests backend sans parallélisation | 67/67, treize fichiers, après le timeout initial | VALIDÉ |
| Fixtures hors base | Volumes, relations, unicités, scores et agrégats contrôlés avec succès | VALIDÉ |
| Lecture PostgreSQL locale | Connexion et huit migrations dans la base fictive | VALIDÉ |
| Exécution des migrations pendant cet audit | Non exécutée pour préserver les bases | À VÉRIFIER |
| Recette HTTP métier historique | Rapport du 11 novembre 23:02:34 UTC : passed=true, 85 résultats | VALIDÉ |
| HTTP local actuel | /auth/me sur 3100 et /login sur 4200 : ECONNREFUSED | BLOQUÉ |
| HTTP distant actuel | /login et /api/v1 : HTTP 200 ; première sonde API expirée puis seconde réussie | VALIDÉ |
| Refus distant sans session | /api/v1/auth/me et /api/v1/users : HTTP 401 | VALIDÉ |
| Authentification distante actuelle | Pas de nouvelle saisie d’identifiants pendant l’audit | À VÉRIFIER |
| Android : login, relance, logout et retour | Réussite consignée le 12 novembre sur émulateur | VALIDÉ |
| Android physique / iOS / expiration longue | Non exécutés dans les preuves disponibles | À VÉRIFIER |
| Restauration complète historique | Rapport v3 du 12 novembre 19:15:37 UTC, passed=true | VALIDÉ |

La réussite d’un build mobile n’est pas une compilation APK. Le 200 d’une page publique ne valide ni les droits ni le stockage des données.

## 7. Problèmes connus

| Priorité | Symptôme | Cause connue ou probable | Impact / état actuel |
|---|---|---|---|
| P1 | Test hosting dépassant 5 s au premier passage | Cause non démontrée ; charge concurrente plausible, test isolé réussi | Fiabilité de la validation globale à confirmer ; ne pas augmenter le délai sans diagnostic |
| P1 | Ports locaux 3100/4200 refusés | Aucun service HTTP joignable lors des sondes ; cause de non-démarrage non recherchée | Recette locale actuelle impossible avant relance contrôlée |
| P1 | Courriels non livrés en local | Clé et expéditeur non configurés dans la configuration locale lue | Traitement administratif disponible ; livraison distante À vérifier |
| P1 | Durabilité des données après la phase de test | Offre distante et échéance actuelles non lues ; offre gratuite initiale limitée à 30 jours | Décision de stockage et sauvegarde nécessaire avant son échéance |
| P1 | Publication mobile incomplète | Tests physiques/iOS et distribution absents des preuves | Diffusion native générale non validée |
| P2 | Dépassement du budget initial Angular | Bundle actuel supérieur de près de 100 ko au seuil d’avertissement | Non bloquant ; plafond d’erreur 1 Mo non dépassé |
| P2 | Guides contenant d’anciens états | Historique accumulé ; docs/render.md conserve NODE_VERSION=24 alors que le code impose 24.22.3 | Risque d’erreur lors d’une reprise |

Aucun incident métier P0 actif n’est démontré par les sondes actuelles. La recette distante de bout en bout reste néanmoins un préalable bloquant à une livraison de production.

## 8. État de la base de données

**Base fictive locale :** club_local_20261109, PostgreSQL 18.6. Lecture seule actuelle : 15 tables, huit migrations, 22 utilisateurs, deux saisons, 12 matchs, dix entraînements, 172 lignes de feuilles de match et 138 présences d’entraînement. Les lignes supplémentaires de recette expliquent qu’il ne faut pas comparer ces volumes à l’inventaire initial sans analyse. Aucune valeur personnelle ni empreinte de mot de passe n’est reproduite.

**Restauration locale :** club_render_restore_validation et club_restore_reference_20261112_check sont accessibles. Les volumes actuels sont identiques entre ces deux bases et correspondent au rapport : 54 lignes au total dans 15 tables, dont huit migrations, deux utilisateurs et 28 sessions. L’archive tmp/bbmf-render-validation.dump existe ; son SHA-256 actuel correspond au rapport v3. Le contenu complet et les séquences n’ont pas été recomparés aujourd’hui : la validation complète est celle du rapport horodaté.

**Ancien blocage résolu :** le refus de création de la base de référence et les écarts de représentation ne sont plus des blocages actuels selon le dernier rapport. La comparaison canonique a été réalisée sans ignorer d’écarts. Propriétaires et ACL sont exclus du périmètre.

**Base distante :** Render est la cible de la phase de test ; état, version, rétention, échéance et sauvegardes actuels : À vérifier. Une éventuelle seconde base comparative n’est pas considérée active sans preuve de connexion ou configuration. Aucune migration ou restauration distante n’a été lancée pendant cet audit.

## 9. État Git / versionnement

- Repository : https://github.com/maejinstro/bbmf-club ; origin vérifié localement.
- Branche : main.
- HEAD : ec2c67462f1584d68a87c5c3d66b3a5b854c60f6, « Ajouter Android natif et valider la restauration », 12 novembre 2026 à 20:16:45 +01:00.
- Avant rédaction des deux bilans : working tree propre. origin/main local pointe sur le même commit ; aucun fetch distant exécuté, donc synchronisation distante actuelle À vérifier.
- Après rédaction : seuls les nouveaux documents d’audit sont attendus comme fichiers non suivis. Aucun commit créé pendant cet audit.
- Les anciens refus de .git/index.lock ne prouvent pas un blocage actuel : des commits ultérieurs existent. Capacité d’écriture Git dans l’environnement courant : non retestée.

## 10. Déploiement / infrastructure

**Local :** configuration frontend 4200, backend 3100 ; variante 4400 encore reconnue par config.js. Base accessible mais serveurs HTTP non joignables lors des sondes. Les journaux backend disponibles datent principalement des 10 et 12 novembre et ne démontrent pas le démarrage courant.

**Distant :** https://bbmf-club.onrender.com/login et /api/v1 répondent en 200. Identité du commit servi, variables effectives, plan et état du PostgreSQL managé : À vérifier dans Render. L’ancienne preuve de déploiement Node 24.22.3 concerne le commit 6f09910 et ne certifie pas la version actuellement servie.

**Configuration attendue :** NODE_ENV, NODE_VERSION=24.22.3, HOST, SERVE_FRONTEND, TRUST_PROXY_HOPS, FRONTEND_URL, CORS_ORIGINS, DB_*, JWT_SECRET, INITIAL_ADMIN_* et éventuellement ZEPTOMAIL_API_KEY / EMAIL_FROM. Aucun secret reproduit. Le secret administrateur initial doit être retiré après activation ; état distant de ce retrait À vérifier.

**Domaine et messagerie :** bbmf.be acquis ; deux enregistrements Zoho ajoutés au dernier contrôle connu. Leur vérification publique et l’acceptation du domaine par Zoho ne sont pas prouvées dans l’audit actuel. La clé d’envoi doit rester côté serveur. L’ancienne commande de sauvegarde Docker ne constitue pas une sauvegarde Render automatisée.

## 11. Travaux restants

### P0 — Bloquant pour une livraison de production

- Qualifier le déploiement courant et exécuter la recette distante critique : login, droits, refresh, logout, activation/reset avec refus de réutilisation. Ne pas délivrer un feu vert de production sur les seuls builds.
- Confirmer une base disponible pendant toute la période d’utilisation et une sauvegarde restaurable avant de confier des données réelles ; vérifier l’échéance effective du test.

### P1 — Important

- Confirmer un environnement local reproductible et stabiliser la validation automatisée après le timeout observé.
- Valider ZeptoMail et la réception réelle des messages.
- Adapter et planifier les sauvegardes à l’infrastructure retenue ; rétention et copie hors service.
- Terminer Android physique, expiration/révocation et iOS sur Mac ; critères de distribution.
- Définir et implémenter le périmètre de notifications de match attendu.
- Actualiser les guides et prouver la synchronisation du dépôt et du déploiement.

### P2 — Amélioration

- Examiner le poids initial du frontend sans modifier l’apparence validée.
- Consolider la documentation chronologique en distinguant état courant et historique.

## 12. Prochaine étape recommandée

Ouvrir les événements du service Render bbmf-club et relever le SHA du dernier déploiement Live pour le comparer au commit ec2c67462f1584d68a87c5c3d66b3a5b854c60f6.
