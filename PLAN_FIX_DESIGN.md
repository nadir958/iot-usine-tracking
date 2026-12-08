# Plan d'amelioration du design — IoT Usine Tracking

Analyse basee sur la demo GitHub Pages observee en viewport desktop 1440 x 1000. Les donnees affichees sont simulees.

## Objectif

Conserver l'identite actuelle (fond clair, accent orange, cartes et icones coherentes) et rendre les parcours plus rapides a lire. Ce plan porte uniquement sur la presentation et l'ergonomie visuelle.

## Phase 1 — Temps reel : clarifier la carte

- Garder la carte au centre, les filtres a gauche et les indicateurs a droite.
- Augmenter la lisibilite des noms et marqueurs sur le plan; ajuster le niveau de zoom initial pour afficher clairement les zones utiles.
- Regrouper les commandes de la carte en deux lignes maximum et separer visuellement les modes d'affichage des actions de simulation.
- Rendre les alertes plus faciles a reperer avec une icone, un libelle court et une couleur coherente avec la gravite.

**Resultat attendu :** en un coup d'oeil, l'utilisateur distingue une personne, sa zone, les alertes et l'etat des passerelles.

## Phase 2 — Analytics : hierarchiser les indicateurs

- Conserver les quatre KPI principaux en haut.
- Presenter ensuite la comparaison des equipes, puis la repartition par zone et l'activite horaire.
- Deplacer les flux, durees par zone, pointage et journal d'activite dans des sections secondaires clairement titrees ou repliables.
- Garder les filtres de date proches des graphiques qu'ils controlent.

**Resultat attendu :** les indicateurs essentiels sont visibles rapidement; les details restent accessibles sans former un long mur de tableaux.

## Phase 3 — Administration : mieux utiliser l'espace

- Conserver le menu lateral par themes, qui facilite le reperage.
- Elargir les formulaires et listes quand leur contenu le permet afin de reduire le grand espace vide a droite.
- Regrouper les champs lies dans des sections courtes avec un titre et une action principale visible.
- Garder les listes longues dans des tableaux avec recherche et pagination coherentes.
- La couleur choisie doit previsualiser le theme immediatement, puis rester appliquee apres Enregistrer et lors du rechargement de la configuration.

**Resultat attendu :** chaque section utilise mieux la largeur desktop et les actions principales se reperent sans parcourir toute la page.

## Phase 4 — Mode Andon : lecture a distance

- Garder le fond sombre, les KPI visibles et la bande d'alerte rouge.
- Agrandir les textes secondaires, les noms d'ouvriers et les compteurs pour une lecture sur un ecran d'atelier.
- Donner aux zones en danger ou avec alerte une distinction visuelle immediatement perceptible.
- Eviter que les couleurs soient le seul moyen de comprendre un etat; ajouter un libelle ou une icone.

**Resultat attendu :** l'etat de l'usine et l'alerte prioritaire sont lisibles a distance.

## Phase 5 — Cohérence des autres vues

- Garder la structure claire de l'editeur du plan : outils a gauche, canvas a droite, versions en dessous.
- Verifier que les libelles sur le canvas restent lisibles aux niveaux de zoom courants.
- Conserver la simplicite de l'historique : filtres et exports au-dessus du tableau, colonnes faciles a scanner.
- Garder la fiche ouvrier en trois temps : identite et etat, temps passe par zone, historique detaille.

## Ordre de realisation

1. Temps reel et lisibilite de la carte.
2. Hierarchie et longueur d'Analytics.
3. Mise en page des sections d'Administration.
4. Taille des textes et alertes du mode Andon.
5. Passe de coherence sur l'editeur, l'historique et la fiche ouvrier.

## Verification visuelle

Apres chaque phase, comparer les ecrans en desktop 1440 x 1000 et en fenetre plus etroite. Verifier la lisibilite des textes, l'absence de debordement, la visibilite des alertes et le maintien d'une navigation claire entre les pages.

## Etat

Le plan visuel reste a realiser pour les autres pages. Le selecteur de couleur previsualise maintenant le theme et la configuration demo conserve la couleur apres Enregistrer.

