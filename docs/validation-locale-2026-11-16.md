# Validation locale et travaux restants - 16 novembre 2026

## 1. Perimetre

Instruction : poursuivre les travaux sans deploiement. Aucun push, changement Render,
migration distante, envoi de courriel ou notification externe pendant ce lot.
Code de reference : ec2c674, avec les scripts et le test de regression ajoutes dans ce lot.
Node 24.22.3. Les validations du 12 novembre restent historiques.

## 2. Resultats observes

| Controle | Resultat du 16 novembre |
|---|---|
| Compilation NestJS | Reussie |
| Tests backend sequentiels | 67/67, 13 fichiers |
| Compilation web | Reussie |
| Compilation mobile | Reussie |
| Tests Angular apres ajout de la regression logout | 35/35, 9 fichiers |
| Fixtures hors base | Volumes, relations, unicites et agregats valides |
| PostgreSQL local | 18.6, base club_local_20261109, huit migrations appliquees |
| Recette HTTP cinq roles | 85/85, ecritures et relectures sur base fictive seulement |
| Cycle de compte et sessions HTTP/PostgreSQL | Six groupes de scenarios reussis |
| Nouvelle archive locale | Creee, lisible par pg_restore --list, empreinte SHA-256 calculee |
| git diff --check et syntaxe des nouveaux scripts | Reussis |

La recette a d'abord echoue avec ECONNREFUSED avant demarrage effectif du backend.
Apres demarrage de dist/main.js et confirmation du journal de disponibilite, le
nouvel essai a reussi. Aucun test supprime pour masquer cette premiere erreur.
Les messages d'erreur ZeptoMail dans les tests unitaires correspondent aux refus
simules ; ils ne sont pas des echecs de la suite ni des envois reels.

Les bundles initiaux font environ 600 ko bruts et depassent l'avertissement de
500 ko, tout en restant sous le seuil bloquant de 1 Mo. Optimisation encore a evaluer.

## 3. Scenarios de session et de compte

Le nouveau script backend/scripts/verify-session-lifecycle.mjs impose une base
fictive sur une adresse loopback et refuse les courriels externes pour son cycle
de compte. Les secrets restent en memoire et ne sont pas ecrits dans le rapport.

- Login et profil disponibles ; cookie HttpOnly/SameSite=Lax et duree sept jours controles.
- Expiration simulee par SQL sur une session creee par le test : profil et refresh en 401.
- Revocation simulee par SQL sur une autre session creee par le test : profil et refresh en 401.
- Logout : ancien access token et ancien cookie de refresh refuses.
- Invitation d'un compte fictif distinct, activation par lien administratif, nouveau login,
  refus du lien d'activation deja utilise.
- Reset par lien administratif : nouveau login accepte, ancien mot de passe, anciennes
  sessions et reutilisation du lien refuses.

Les seules lignes de session modifiees directement par ce script sont les siennes.
Toutes ses sessions sont revoquees en fin de test. Le compte QA et les objets RECETTE
restent dans la base fictive ; aucune suppression de donnees existantes.
Le test de regression Angular verifie que les donnees privees de la page active sont
retirees avant la fin du logout HTTP.

Cela ne remplace pas une attente reelle de sept jours, ni la qualification des cookies
natifs Android/iOS ou un essai de perte reseau sur telephone.

## 4. Commandes de reprise locale

Backend local demarre, depuis backend/ :

```powershell
npm.cmd test -- --no-file-parallelism
node scripts/recette-local.mjs
npm.cmd run test:sessions:local
npm.cmd run backup:local
```

Rapports prives hors Git : local/recette-api.json, local/validation-sessions.json.
Archive et manifeste : backups/club_local_2026-11-16T00-38-20-897Z.dump et fichier .json associe.
La nouvelle archive n'a pas ete restauree independamment dans ce lot. La restauration
du snapshot Render du 12 novembre reste validee par son propre rapport.

## 5. Sauvegardes sans Docker

Le script backup-local.mjs sauvegarde uniquement club_local_20261109 sur loopback,
avec pg_dump 18 au format custom, puis controle la table des matieres et l'empreinte.
Il ne purge aucun fichier et n'accede pas a Render. Il ne constitue pas une strategie
de sauvegarde distante ni une preuve de restauration de chaque nouvelle archive.

Pour la strategie durable, restent a fixer : fournisseur de la base finale,
destination hors poste, chiffrement et gestion des cles, frequence, retention,
restauration periodique et alerte sur echec. Proposition a valider : sauvegarde
quotidienne et test de restauration mensuel ; aucune planification activee ici.

## 6. Reste a faire, sans deploiement

### Complement : reseau, navigateur et poids

Qualification dans Chrome local avec Playwright (outil Browser absent), sur
http://localhost:4400 et API http://localhost:3100, base fictive uniquement.
Les cinq roles ont ete controles sur les pages autorisees a 390 et 1440 pixels :
50 combinaisons role/page/largeur, puis 20 recontroles administrateur/joueur apres
optimisation. Aucun debordement horizontal global ni exception JavaScript observe.
Des tableaux defilent horizontalement dans leur propre conteneur sur petit ecran.
Inspection des captures dashboard/profil ; ouverture d'un detail de match, onglets
cotisations/informations du club, recherche membre, etat vide et ouverture de fiche.
Cela ne qualifie pas tous les formulaires, tous les navigateurs ni le natif.

Deux defauts reseau corriges et rejoues dans le navigateur :
- Un logout hors ligne etait suivi d'une reconnexion automatique au rechargement.
  Un marqueur sans secret empeche maintenant le refresh automatique jusqu'a une
  connexion explicite reussie. Le serveur ne peut revoquer le cookie pendant la
  coupure ; une tentative de logout serveur est refaite au prochain demarrage.
  Aucune promesse de revocation serveur immediate sans reseau.
- Une fiche non chargee affichait un formulaire vide enregistrable. Le formulaire
  reste maintenant masque jusqu'au chargement, avec une action Reessayer.

Un echec de sauvegarde hors ligne conserve la saisie et reactive le bouton ;
un enregistrement sans changement de donnee a reussi apres retour du reseau.
Trois nouveaux tests unitaires couvrent le marqueur et le chargement du profil.
La recette HTTP metier (85 controles) a ete rejouee apres correction d'une dependance
UsersModule manquante dans NotificationsModule ; demarrage reel du backend reussi.
Six controles HTTP notifications supplementaires ont reussi : authentification,
lecture des capacites, plateforme invalide, refus de userId forge, validation des
booleens et indisponibilite explicite sans fournisseur configure. Aucun push envoye.

Le routage charge maintenant a la demande dashboard, profil, administration,
layout et pages d'erreur ; le service push est initialise a la demande sur natif.
Bundle web initial mesure : 507,78 Ko bruts (contre environ 614 Ko), sans relever
le budget 500 Ko. Avertissement residuel d'environ 8 Ko. Les polices et images ne
sont pas incluses dans cette mesure de bundle ; ce n'est pas le poids total reseau.

Publication GitHub demandee, mais NON EFFECTUEE : ecriture .git/index.lock refusee
dans cette session et aucun outil de controle GitHub Desktop disponible.
Publier une branche de travail distincte de main pour conserver l'exclusion du
deploiement ; main est la branche configuree pour Render selon docs/render.md.
Ne pas fusionner ni deployer dans ce lot.

Les resultats ci-dessous precedant ce complement sont conserves comme historique.

Mise a jour notifications : 74 tests backend et 38 tests frontend reussis ;
10 scenarios PostgreSQL push reussis avec fournisseur simule, migration locale
appliquee. Build mobile et synchronisation Capacitor Android reussis. Compilation
APK bloquee par acces refuse au verrou du cache Gradle utilisateur. Aucun
contournement des permissions. Reception FCM/APNs non testee ; configuration
fournisseur absente. Bundle mobile initial environ 614 Ko bruts / 163 Ko estimes
transferes ; avertissement de budget 500 Ko toujours present.
Voir notifications-matchs.md pour la configuration et les limites de qualification.

| Travail | Etat et precondition |
|---|---|
| Android sur telephone physique | REPORTE : aucun telephone Android disponible |
| iOS natif | BLOQUE sur ce poste Windows : Mac avec Xcode et appareil/simulateur requis |
| Sessions natives prolongees, reseau coupe, clavier/orientation et parcours metier visuels | NON TESTE ; necessite les appareils et une recette native complete |
| Reception invitation/reset par courriel | REPORTE avec le deploiement, selon instruction utilisateur |
| Notifications de match | IMPLEMENTE, qualification locale simulee reussie (10 scenarios) ; reception native NON VALIDEE. Voir notifications-matchs.md |
| Base durable et sauvegardes automatiques hors poste | REPORTE avec le deploiement ; sauvegarde locale manuelle disponible |
| Restauration de la nouvelle archive locale | REPORTE avec le deploiement ; NON TESTE pour cette nouvelle archive |
| Recette visuelle des cinq roles et des parcours mobile/web actuels | PARTIEL : recette API reussie, inspection interactive actuelle non effectuee |
| Optimisation du poids initial | A FAIRE ; avertissement non bloquant conserve |
| Commit local du lot et des deux rapports de reprise | A tenter apres revue ; aucun push autorise dans ce lot |
| Deploiement, verification Render actuelle | EXCLUS par instruction utilisateur |

Fiabilite Z pour les commandes et resultats observes ; les propositions et travaux
non realises ne sont pas presentes comme valides.

