# Échantillonnage ENSETP

Application web (site statique, sans serveur ni base de données) pour calculer un échantillon stratifié proportionnel,
construite sur le document « Travaux d'échantillonnage » (Projet 1 : ENSETP 2025-2026).

## Ce que fait l'application
1. **Taille** : Cochran + population finie (n₀ = z²pq/e², n = n₀/[1+(n₀−1)/N]), taux de sondage f. Confiance, p, e et taille imposée modifiables.
2. **Population** : variables et modalités libres (effectif ou %), ou import d'effectifs réels par strate (CSV/XLSX).
3. **Strates** : Nh, nh théorique, nh retenu (plus forts restes), correction manuelle, tableaux marginaux (tableau 4).
4. **Tirage** : tirage aléatoire simple sans remise par strate + suppléants, graine reproductible, à partir de la liste nominative.
5. **Estimation** : P̂st, variance et intervalle de confiance stratifiés.
6. **Export** : classeur Excel (paramètres, strates, ventilation, titulaires, suppléants, estimation) et projet .json.

## Utiliser sans hébergement
Ouvrir `ensetp-echantillonnage.html` dans un navigateur (fichier unique, fonctionne hors ligne).

## Déployer sur Render (gratuit, site statique)
1. Créer un dépôt GitHub et y envoyer ce dossier (`public/`, `render.yaml`, ...).
2. Sur render.com : **New +** → **Static Site** → choisir le dépôt.
3. Renseigner : *Build Command* vide (ou `echo ok`), *Publish Directory* = `public`. (Ou **New +** → **Blueprint** : `render.yaml` fait tout.)
4. Valider : l'adresse `https://ensetp-echantillonnage.onrender.com` est active en quelques minutes ; chaque `git push` redéploie.
Alternatives équivalentes : Netlify (glisser-déposer du dossier `public`), Cloudflare Pages, GitHub Pages.

## Vérification
`node test.js` rejoue le Projet 1 : n₀ = 384,16 ; n = 213,63 → 214 ; f = 0,44583 ; marges du tableau 4.

## Algorithme en langage C
`algorithme_echantillonnage.c` reprend les 7 étapes (taille n, allocation par plus forts restes, tirage, estimation) avec un commentaire sur chaque ligne.
Compiler : `gcc algorithme_echantillonnage.c -o echantillon -lm` puis `./echantillon` (résultat attendu : n = 214, somme des nh = 214).

## Réglages sans redéploiement
Onglet « ⚙ Réglages » : sigle de l'organisation, sous-titre, valeurs par défaut (confiance, p, e, suppléants) et modèles de projet. Conservés dans le navigateur ; exportables en .json pour les partager.
Valeurs par défaut du site pour tous : fichier `public/config.js` (un seul fichier à modifier sur GitHub).
