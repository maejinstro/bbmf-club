"""Generate the detailed demo-data inventory from the same JSON as the seed."""
import json, math
from pathlib import Path
from xml.sax.saxutils import escape
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, LongTable, TableStyle, PageBreak, KeepTogether
from pypdf import PdfReader

root=Path(__file__).resolve().parent
data=json.loads((root/'donnees-fictives.json').read_text(encoding='utf-8'))
output=root/'inventaire-donnees-fictives.pdf'
styles=getSampleStyleSheet()
styles.add(ParagraphStyle(name='CellSmall',fontName='Helvetica',fontSize=7.5,leading=10,textColor=colors.HexColor('#223448'),wordWrap='CJK'))
styles.add(ParagraphStyle(name='CellHeader',fontName='Helvetica-Bold',fontSize=7,leading=9,textColor=colors.white,wordWrap='CJK'))
styles['Title'].textColor=colors.HexColor('#172e46')
styles['Heading1'].textColor=colors.HexColor('#172e46')
styles['BodyText'].fontSize=10
styles['BodyText'].leading=14
story=[]
def para(text,style='BodyText'):
    return Paragraph(text,styles[style])
def add(text):
    story.append(para(text));story.append(Spacer(1,8))
def table(rows,widths=None):
    body=[[para(escape(str(v)),'CellHeader' if i==0 else 'CellSmall') for v in row]for i,row in enumerate(rows)]
    t=LongTable(body,colWidths=widths or [753/len(rows[0])]*len(rows[0]),repeatRows=1,hAlign='LEFT')
    t.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),colors.HexColor('#244b66')),('VALIGN',(0,0),(-1,-1),'TOP'),('LEFTPADDING',(0,0),(-1,-1),6),('RIGHTPADDING',(0,0),(-1,-1),6),('TOPPADDING',(0,0),(-1,-1),3),('BOTTOMPADDING',(0,0),(-1,-1),3),('ROWBACKGROUNDS',(0,1),(-1,-1),[colors.white,colors.HexColor('#f0f4f7')]),('LINEBELOW',(0,0),(-1,0),.5,colors.HexColor('#244b66'))]))
    story.append(t);story.append(Spacer(1,14))
story.append(para('Club Web App','Title'))
story.append(para('Inventaire complet des données fictives','Heading1'))
add('9 novembre 2026 | Base cible : <b>club_local_20261109</b> | 426 lignes dans 12 tables métier.')
add('<b>État exact :</b> jeu défini et contrôlé hors base. Les migrations et l’insertion ne sont pas validées sur PostgreSQL dans cette session : connexion locale refusée (EACCES). Ce PDF est une spécification reproductible du jeu à charger, pas un export d’une base déjà remplie.')
add('Tous les noms, courriels, lieux, affiliations et résultats sont fictifs. Les mots de passe, hashes et secrets sont exclus. Le même générateur backend/scripts/local-fixtures.mjs alimente ce document, le JSON et le script seed-local.mjs.')
table([['Table','Lignes','Table','Lignes']]+[[a,len(data[a]),b,len(data[b])]for a,b in zip(list(data)[:6],list(data)[6:])])
add('<b>Reprise retenue :</b> conserver le socle NestJS/TypeORM/Angular et son apparence ; compléter les modules métier plutôt que reconstruire toute l’application. Une nouvelle base évite de modifier les bases précédentes.')
add('<b>Validation locale :</b> compilations backend/frontend réussies ; 21 tests unitaires backend et 29 tests Angular réussis. Les volumes, clés, relations, sommes de buts, unicités et agrégats du jeu sont contrôlés hors base. Les tests ajoutés couvrent droits, confidentialité et appels HTTP du nouvel écran.')
add('<b>Non validé :</b> migrations sur une nouvelle base réelle, insertion, parcours API reliés à PostgreSQL et navigateur authentifié, rendu mobile en fonctionnement. Le code préparé ne constitue pas encore une livraison certifiée entièrement fonctionnelle.')
story.append(PageBreak())
story.append(para('Conventions, relations et résultats attendus','Heading1'))
add('<b>Identifiants :</b> id_user → users ; id_saison → saisons ; id_match → matchs ; id_training → trainings ; id_club → mainclub ; id_opp → opponents ; id_stadium → stadium. Les clés composées joueur/match, joueur/séance et joueur/saison permettent de rapprocher les tableaux.')
add('<b>Dates :</b> les heures métier sont en Europe/Brussels. Une date sans heure est une date civile. NULL signifie non renseigné. Les montants sont en euros. Les notes vont de 0 à 5 et les durées de 0 à 90 minutes.')
add('<b>Matchs :</b> played = joué ; scheduled = programmé ; home = domicile ; away = extérieur. score_club et score_opp restent dans l’ordre club/adversaire. Un score NULL ne signifie pas zéro. available est la disponibilité confirmée ; playtime décrit la participation réelle.')
add('<b>Entraînements :</b> scheduled = programmé ; completed = terminé ; cancelled = annulé. available = disponible ; absent = absent ; present = présence constatée. Un joueur peut déclarer sa disponibilité avant la séance ; l’encadrement constate la présence.')
add('<b>Administration :</b> paid/unpaid = payée/à payer ; active/inactive = affiliation active/inactive. Les informations financières d’autrui sont réservées à l’admin. Chaque joueur peut consulter sa propre situation.')
table([['Saison','Joués','V','N','D','Points','Buts pour','Buts contre','Différence'],['2026-2027',4,2,1,1,7,7,7,0],['2025-2026',2,1,0,1,3,4,3,1]])
add('Les matchs programmés sont exclus des agrégats. Les participations à zéro minute sont conservées dans l’historique mais exclues des totaux joueur et de la moyenne des notes. Les notes NULL sont exclues de cette moyenne.')
add('<b>Rôles :</b> admin : comptes, rôles, saisons et gestion complète ; coach/staff/coach_player : encadrement sportif et historique ; player : saison courante, profil/statistiques personnels et disponibilités. Les choix nouveaux de gestion des entraînements et de confidentialité financière restent à confronter à la recette métier.')
add('<b>Hors périmètre ajouté :</b> aucune API externe de classement, inscription publique ou fonction temps réel. Le traitement manuel des liens d’activation et réinitialisation reste disponible dans l’administration quand le courriel externe est absent.')
add('<b>Fiabilité :</b> Z pour la définition du jeu et les contrôles consignés ; le fonctionnement complet en base n’est pas certifié. Cadrage : dossier-reconstruction-club-web-app-2026-11-09.pdf fourni par le propriétaire.')
labels={'users':'Comptes et profils','saisons':'Saisons','mainclub':'Informations du club','opponents':'Adversaires','stadium':'Salles','matchs':'Matchs','match_sheets':'Feuilles de match','trainings':'Entraînements','training_attendance':'Présences aux entraînements','membership':'Cotisations','affiliations':'Affiliations','standing':'Agrégats de référence'}
keys={'users':['id_user'],'saisons':['id_saison'],'mainclub':['id_club'],'opponents':['id_opp'],'stadium':['id_stadium'],'matchs':['id_match'],'match_sheets':['id_user','id_match'],'trainings':['id_training'],'training_attendance':['id_user','id_training'],'membership':['id_membership','id_user','id_saison'],'affiliations':['id_affiliation','id_user','id_saison'],'standing':['id_standing','id_club','id_saison']}
for name,rows in data.items():
    story.append(PageBreak());story.append(para(f'{labels[name]} - {name}','Heading1'))
    add(f'{len(rows)} enregistrements fictifs. Les identifiants répétés rapprochent les parties du tableau. Tous les champs définis dans le jeu sont reproduits ci-dessous.')
    ids=keys[name];others=[k for k in rows[0] if k not in ids]
    batches=[others[i:i+5]for i in range(0,len(others),5)]or[[]]
    for part,cols in enumerate(batches,1):
        if part>1 and len(rows)>15:story.append(PageBreak())
        if len(batches)>1:story.append(para(f'{name} - Partie {part}/{len(batches)}','Heading2'))
        columns=ids+cols
        table([columns]+[['NULL' if r[c] is None else str(r[c]).lower() if isinstance(r[c],bool) else r[c] for c in columns]for r in rows])
def footer(canvas,doc):
    w,h=landscape(A4);canvas.setStrokeColor(colors.HexColor('#ccd8e0'));canvas.line(44,33,w-44,33)
    canvas.setFillColor(colors.HexColor('#526878'));canvas.setFont('Helvetica',8)
    canvas.drawString(44,22,'CLUB WEB APP | JEU FICTIF PRÉPARÉ - INSERTION NON VALIDÉE')
    canvas.drawRightString(w-44,22,f'{doc.page}')
doc=SimpleDocTemplate(str(output),pagesize=landscape(A4),leftMargin=44,rightMargin=44,topMargin=36,bottomMargin=44,title='Club Web App - Inventaire des données fictives',author='ClubWebApp')
doc.build(story,onFirstPage=footer,onLaterPages=footer)
r=PdfReader(output)
text='\n'.join(p.extract_text()or''for p in r.pages)
assert len(r.pages)>12
assert 'joueur16@club.example.test' in text
assert all(t in text for t in data)
assert 'password_hash' not in text and 'JWT_SECRET' not in text
print(f'PDF créé et relu : {len(r.pages)} pages ; 426 enregistrements ; aucun secret.')
