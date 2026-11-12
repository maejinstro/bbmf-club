# Restauration validee le 12 novembre 2026

Comparateur v3 execute avec --canonical=true --reference-database=club_restore_reference_20261112_check : passed=true, schemaEqual=true. Inventaires, contenu des 15 tables (54 lignes) et valeurs des 13 sequences identiques. La reference a ete restauree dans une base vide distincte sur le meme serveur PostgreSQL 18, avec fuseau UTC. Aucun ecart ignore par une regle heuristique. Les anciens ecarts relevaient donc de la representation entre l'archive et le serveur cible.

La base de reference a ete creee via la session postgres de pgAdmin, proprietaire club_dev_user, sans modification des privileges globaux. Elle est conservee localement pour audit ; le script refuse de restaurer dans une reference preexistante non vide. La cible club_render_restore_validation a ete lue sans modification. Render n'a pas ete modifie.

Perimetre : egalite avec le snapshot archive identifie dans local/validation-restauration-render.json, pas avec la base Render vivante. Proprietaires et ACL exclus. Fiabilite Z pour ce resultat observe.

Les sections suivantes conservent l'historique des diagnostics ; leurs echecs sont anterieurs a cette validation.

# Controle actualise - 12 novembre 2026

Comparateur v3 : execution en lecture seule par defaut avec PGTZ=UTC. Ecarts toujours presents ; passed=false conserve. Aucun ecart ignore. Mode optionnel --canonical=true : cree une base temporaire unique, y restaure uniquement cette archive, compare les representations sur le meme serveur puis supprime uniquement la base creee par cette execution. Ce mode exige CREATEDB et ne doit pas etre execute sur un serveur de production. Tentative locale refusee avec 42501 avant creation ; aucune base temporaire creee. Il faut un compte local autorise a creer une base de test pour terminer cette verification.

Les instructions ci-dessous decrivent le mode par defaut ; les anciens resultats sont historiques.

# Controle de restauration Render

## Dernier resultat fourni par l'utilisateur

Execution du 12 novembre 2026 : inventaires de 15 tables et 13 sequences identiques,
54 lignes de chaque cote, 13 valeurs de sequences identiques. Schema different et
quatre tables signalees differentes : auth_refresh_sessions, match_sheets,
password_reset_requests et users. Il ne s'agit plus du blocage EACCES initial.

Le comparateur version 2 remplace psql COPY par pg_dump --data-only pour utiliser
la meme serialisation de types et de fuseaux qu'un dump PostgreSQL. L'hypothese
d'un faux ecart de representation n'est pas encore confirmee. Les ecarts restants
indiquent les colonnes concernees sans exposer les valeurs. Si le schema differe,
deux fichiers SQL de diagnostic sont conserves dans local/ (hors Git). Aucun ecart
de schema n'est ignore automatiquement. Relancer le script depuis PowerShell.

## 1. Reference et perimetre

Reference disponible : tmp/bbmf-render-validation.dump. Lecture de l'archive
effectuee le 12 novembre 2026 : 15 tables, 54 lignes, 13 sequences. Ces chiffres
decrivent ce snapshot ; ils ne decrivent pas forcement Render aujourd'hui.
La restauration anterieure dans club_render_restore_validation a ete signalee
comme reussie ; la comparaison complete n'est pas encore validee.

## 2. Execution en lecture seule

Depuis la racine du projet, dans le PowerShell du poste :

```powershell
node backend/scripts/verify-render-restore.mjs
```

Le script lit backend/.env pour acceder au PostgreSQL local et impose la base
club_render_restore_validation. Il n'execute ni restauration, ni suppression,
ni modification des donnees. PostgreSQL 18 est cherche dans son chemin Windows
standard. Sur un autre poste, utiliser --pg-bin=CHEMIN.

Rapport local ignore par Git : local/validation-restauration-render.json.
Le rapport n'inclut aucune valeur de ligne, mot de passe ou URL de connexion.

## 3. Comparaison effectuee par le script

- Schéma extrait de l'archive contre pg_dump --schema-only de la base restauree.
  Proprietaires et ACL exclus ; commentaires de dump et jetons restrict ignores.
  Les commentaires SQL COMMENT ON et definitions d'objets restent compares.
- Inventaire complet des tables public, nombre de lignes et contenu COPY de chaque
  table compare comme multiensemble : ordre sans importance, doublons conserves.
- Inventaire des sequences public, last_value et is_called.
- Snapshot exporte de la cible pour stabiliser schema et donnees. Les sequences
  ne sont pas MVCC : ne pas utiliser cette base pendant le controle.
- Les formats non geres (INSERT, large objects, COPY hors public) provoquent un refus.

Une difference de representation PostgreSQL (version, fuseau, format des types)
peut produire un echec conservateur. Ne pas ignorer de difference automatiquement.
Un resultat passed=true vaut uniquement pour l'archive identifiee par son SHA-256,
dans ce perimetre ; il ne prouve pas l'egalite avec la source Render vivante.

## 4. Resultat de cette intervention

Syntaxe Node verifiee. Archive effectivement lisible : 15 tables / 54 lignes /
13 sequences. Execution de comparaison bloquee par EACCES sur la connexion locale.
Rapport passed=false, sans conclusion d'inegalite des donnees. Aucun changement
effectue sur Render ou dans PostgreSQL. Fiabilite Z pour ces observations ;
comparaison de bout en bout restant a executer depuis le terminal utilisateur.
