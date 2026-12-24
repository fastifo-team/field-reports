# Rapports d'intervention

**Un technicien remplit son rapport sur le téléphone, avec ou sans réseau, et le bureau le reçoit tout seul.**

[English version](README.md). Une démonstration de [Fastifo](https://fastifo.com) : l'entreprise Orvane, ses clients et les visites sont inventés.

**[L'essayer tout de suite dans votre navigateur](https://fastifo-team.github.io/field-reports/demo.html?lang=fr) :** le téléphone et le bureau, côte à côte. Rien à installer, et rien de ce que vous écrivez ne quitte votre navigateur.

[![À gauche, le téléphone sans réseau, avec un rapport qui attend. À droite, le bureau et les rapports reçus](docs/fr.png)](https://fastifo-team.github.io/field-reports/demo.html?lang=fr)

## Ce que ça change

- **Un sous-sol sans réseau n'est plus un problème.** L'application s'ouvre, fonctionne et garde tout sur le téléphone. Les rapports partent tout seuls quand le réseau revient.
- **Rien n'est recopié.** Le travail fait, les pièces utilisées, le temps passé, les photos et la signature du client arrivent ensemble au bureau.
- **Rien n'est perdu.** Ce qui est écrit est gardé aussitôt : un appel, une page fermée par erreur ou une batterie vide n'obligent pas à recommencer.
- **Pas de magasin d'applications.** Elle s'ouvre avec un lien, et peut s'ajouter à l'écran d'accueil du téléphone.

## Quoi essayer

1. Ouvrez une visite sur le téléphone. Cochez, signez, terminez : le rapport arrive au bureau.
2. Coupez le réseau et terminez-en une autre : elle reste sur le téléphone.
3. Rétablissez le réseau : elle part toute seule.

## Quand ça se passe mal

| Ce qui arrive | Ce que fait l'application |
|---|---|
| Pas de réseau de toute la journée | Les rapports attendent sur le téléphone, et le premier terminé part le premier |
| Le réseau se coupe au milieu d'une photo | Une moitié de photo n'est pas gardée : elle repart |
| La réponse du bureau se perd | Le rapport est renvoyé, et gardé une seule fois |
| Le bureau refuse un rapport | Il attend une personne, et laisse passer les suivants |
| Deux téléphones rendent compte de la même visite | Les deux rapports sont gardés |
| Les photos sont lourdes | Elles sont réduites à 1 600 pixels avant de partir, assez pour voir une charnière abîmée. Le lieu où elles ont été prises est effacé |

## Avec son serveur

La démonstration en ligne n'a pas de serveur : le téléphone et le bureau partagent le même navigateur. Le vrai chemin, avec un serveur qui contrôle et garde les rapports, tourne sur votre machine. Il faut Python 3.10 ou plus récent, et rien d'autre. Sous Windows, écrivez `python` au lieu de `python3`.

```bash
git clone https://github.com/fastifo-team/field-reports.git
cd field-reports
python3 server.py
```

Ouvrez ensuite http://127.0.0.1:8000/demo.html.

## Dans votre entreprise

Nous prendrions les visites dans votre planning, avec les champs de votre propre fiche, et le client recevrait sa copie.

Ce qui manque ici : la connexion, et une liste de visites par technicien. Les iPhone ne laissent pas une application web envoyer quand elle est fermée : les rapports y partent dès qu'on la rouvre. Tout le parcours, avec la photo, la signature, le réseau qui se coupe et celui qui revient, a été joué dans Chrome, Edge, Firefox et le moteur de Safari. Un essai sur les téléphones que votre équipe a vraiment en main serait la première étape d'un projet.

## À l'intérieur

Du JavaScript simple dans le téléphone, du Python avec sa seule bibliothèque standard sur le serveur. Le code et ses commentaires sont en anglais.

| Fichier | Ce qu'il contient |
|---|---|
| [app/sw.js](app/sw.js) | Ce qui permet d'ouvrir l'application sans réseau |
| [app/static/queue.js](app/static/queue.js) | Les rapports qui attendent, et l'ordre dans lequel ils partent |
| [app/static/app.js](app/static/app.js) | La visite : cases, pièces, photos, signature |
| [app/static/office.js](app/static/office.js) | La page du bureau |
| [server.py](server.py) | Reçoit, contrôle et garde les rapports, dans SQLite |
| [web.py](web.py) | La petite base commune à nos démonstrations |

`python3 -m unittest` lance les 21 tests du serveur et des fichiers, `node --test tests/queue.test.js` les 11 tests de la file d'attente.

## Contact

Vos équipes rentrent encore avec du papier ? [Écrivez-nous](https://fastifo.com/contact).

© 2026 Fastifo. Vous pouvez lire et exécuter ce code pour juger de notre travail. Pour tout autre usage, [demandez-nous](LICENSE).
