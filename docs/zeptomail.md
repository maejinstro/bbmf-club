# Courriels transactionnels — ZeptoMail / Zoho CPaaS Europe

Le backend utilise l'API HTTPS europeenne https://cpaas.zoho.eu/v1.1/email.
Aucun paquet SMTP supplementaire n'est requis. Les invitations et les reinitialisations utilisent le meme service.

## Configuration, lorsque le domaine sera valide

Dans backend/.env en local, ou dans les variables serveur sur Render :

```dotenv
ZEPTOMAIL_API_KEY=
EMAIL_FROM=
EMAIL_REPLY_TO=
FRONTEND_URL=http://localhost:4200
```

- ZEPTOMAIL_API_KEY : cle d'envoi de l'agent Zoho, onglet SMTP/API. Le code accepte la cle seule ou precedee de Zoho-enczapikey.
- EMAIL_REPLY_TO : adresse de réception des réponses (facultative), par exemple bmf_club@zohomail.eu. L'API ZeptoMail reçoit le champ reply_to sans changer l'adresse expéditrice. Si elle est absente, aucun reply_to n'est envoyé. Une valeur renseignée invalide provoque une erreur de configuration au démarrage.
- EMAIL_FROM : adresse seule, par exemple notifications@votre-domaine.be, rattachee au domaine valide dans cet agent. Ne pas utiliser la notation Nom <adresse>.
- FRONTEND_URL : origine du frontend ; utiliser l'adresse publique HTTPS une fois deploye.
- L'API est fixee sur la region Europe du compte actuel. Une migration vers une autre region necessiterait une adaptation.

Ne pas mettre la cle dans le frontend, ni dans un fichier versionne. Ne pas la transmettre dans la conversation. Laisser les champs vides tant que le domaine est en attente. Redemarrer le backend apres configuration.

## Comportement

Sans cle ou expediteur, aucun appel externe : traitement administratif des liens conserve.
En cas de refus HTTP, d'erreur reseau ou de delai superieur a 10 secondes, retour d'echec au service d'authentification pour le meme traitement administratif. Aucun reessai automatique, pour eviter des doubles envois. Les secrets et reponses brutes du fournisseur ne sont pas journalises. Le suivi des ouvertures et clics est desactive.
L'acceptation par l'API ne prouve pas la livraison dans la boite du destinataire.

## Verification du 11 novembre 2026

11 tests cibles reussis : 7 tests ZeptoMail avec fetch simule et 4 tests de liens existants. Scenarios : absence de configuration, invitations/reset, format des destinataires, authentification, URLs, refus HTTP 401/429/500, erreur reseau. Aucun courriel reel envoye lors de ces tests historiques.

## Réponses des membres

Le backend définit un en-tête Reply-To pour les invitations et les réinitialisations lorsque EMAIL_REPLY_TO est configuré. Dans Render, utiliser EMAIL_FROM=notifications@bbmf.be et EMAIL_REPLY_TO=bmf_club@zohomail.eu ; garder la clé API exclusivement dans l'environnement sécurisé. Vérifier le bouton Répondre dans la messagerie destinataire : la présence du champ dans la requête API seule ne prouve pas sa propagation au message livré. Ne pas remplacer EMAIL_FROM par l'adresse Zoho Mail : le domaine d'envoi autorisé est bbmf.be.

Restent a verifier : domaine et agent valides, cle reelle configuree, acceptation par Zoho puis reception effective d'une invitation et d'un reset. Les liens en localhost ne conviennent qu'au poste local.

## Sources officielles

- https://www.zoho.com/cpaas/help/api/multiple-data-centers.html
- https://www.zoho.com/cpaas/help/api/api-authentication.html
- https://www.zoho.com/cpaas/help/api/email-sending.html
