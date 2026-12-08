# Plan d’application de la refonte UI — IoT Usine Tracking

## Objectif

Intégrer les maquettes Stitch et leur design system dans l’application React existante, en modernisant l’interface sans remplacer les règles métier, les données, les API, les WebSocket ou les contrôles d’accès.

## Sources de conception

Le dossier Stitch fournit six écrans HTML et un guide de design system : temps réel, analytics, historique, éditeur de plan, fiche ouvrier et administration/marque.

Le mode Andon n’a pas de maquette dédiée. Son adaptation s’appuie sur la variante sombre décrite dans le guide et sur les comportements déjà présents dans `AndonTvView.jsx`.

Les fichiers HTML utilisent Tailwind par CDN et des polices Google. Ils servent de références visuelles ; le code ne doit pas être copié tel quel dans l’application. Les styles seront intégrés au CSS/Tailwind déjà compilé par Vite. Le dossier `components/` mentionné par le guide n’est pas fourni.

## Correspondance des écrans et composants

| Écran Stitch | Composant actuel | Intégration prévue |
|---|---|---|
| Supervision en temps réel | `LiveView.jsx`, `FactoryMap.jsx` | Reprendre la hiérarchie KPI, alertes, carte et liste live sans changer le flux temps réel. |
| Analytics et performance équipes | `AnalyticsView.jsx` | Appliquer la grille de KPI, comparaisons de shifts et graphiques. |
| Historique des déplacements | `HistoryView.jsx` | Clarifier filtres, tableau, pagination et exports. |
| Éditeur du plan d’usine | `MapEditorView.jsx`, `FactoryMap.jsx` | Reprendre les panneaux d’outils et de versions en conservant l’édition et la sauvegarde du plan. |
| Fiche ouvrier | `WorkerProfileView.jsx` | Structurer identité, présence, habilitations, temps par zone et historique. |
| Administration et marque | `AdminView.jsx` | Organiser zones, utilisateurs, paramètres et aperçu de marque en gardant les formulaires/API. |
| Mode Andon | `AndonTvView.jsx` | Vue sombre haute visibilité dérivée du guide, sans ajouter de navigation de bureau. |

La navigation commune reste dans `App.jsx`. Les onglets affichés doivent continuer à respecter les permissions de `roleConfig.js`.

## Direction visuelle

- Fond clair chaud, cartes aérées, bordures discrètes et angles cohérents dans les vues de gestion.
- Orange de marque comme accent, relié à la variable CSS `--primary` pour que la personnalisation choisie dans l’administration continue de s’appliquer.
- Rouge réservé aux dangers et alertes critiques ; états de présence, avertissement et passerelles identifiés par couleur, icône et libellé.
- Typographie prévue par Stitch : Wix Madefor Display pour les titres, Instrument Sans pour les textes et Spline Sans Mono pour les identifiants/horodatages. Vérifier le chargement et les replis avant remplacement des polices actuelles.
- Navigation latérale de 240 px sur grand écran, repliée sous 1024 px. Les vues étroites passent en grille empilée.
- Les styles sont centralisés dans les tokens/CSS du projet ; aucune dépendance Tailwind CDN n’est ajoutée.

## Adaptation du mode Andon

La première adaptation garde les données et actions existantes : présence, absences/hors zone, alertes HSE et règles, passerelles ESP32, répartition par zone, horloge, plein écran et sortie.

- Palette sombre issue du thème Andon du guide, avec accent de marque dynamique.
- En-tête lisible à distance avec sigle de marque, indication de supervision, date/heure et contrôles.
- Quatre KPI avec chiffres tabulaires et libellés explicites.
- Bannière d’alerte rouge visible uniquement lorsqu’une alerte est active ; avertissements de règle différenciés.
- Cartes de zones avec type de zone, nombre d’ouvriers et noms assez grands pour un écran mural.
- Grille de trois colonnes sur grand écran, deux sur largeur intermédiaire et une sur mobile.
- Contraste, icône et texte accompagnent chaque état : la couleur seule ne porte pas l’information.
- Le bouton plein écran reflète aussi les sorties clavier/navigateur, notamment Échap.

## Ordre de réalisation

### Phase 1 — Socle visuel

1. Convertir la palette, les espacements, rayons et niveaux de texte en variables/utilitaires du projet.
2. Choisir et charger les polices sans intégrer le runtime Tailwind CDN.
3. Créer ou harmoniser les composants partagés : navigation, boutons, cartes, badges, champs et alertes.

### Phase 2 — Mode Andon

Adapter et valider `AndonTvView.jsx` en premier, car c’est la demande immédiate et sa variante sombre est définie dans le guide.

### Phase 3 — Parcours opérationnels

1. Temps réel et carte.
2. Analytics et comparaison des équipes.
3. Historique et exports.
4. Éditeur de plan et gestion des versions.
5. Fiche ouvrier.

Chaque étape réutilise les composants partagés et conserve les API/actions actuelles.

### Phase 4 — Administration et navigation

1. Appliquer le design Stitch à l’administration et à la marque.
2. Vérifier l’aperçu immédiat et la persistance de la couleur personnalisée.
3. Déployer la navigation latérale dans le shell commun en conservant les droits par rôle.

### Phase 5 — Vérification et livraison

- Vérifier les vues en desktop (1920×1080 et 1440×900), puis tablette et mobile.
- Contrôler les alertes normales/critiques, listes vides, textes longs, permissions et état de chargement.
- Vérifier que les contrastes et textes restent lisibles à distance en mode Andon.
- Lancer le build Vite et suivre le workflow GitHub Pages. Le déploiement Oracle est suivi séparément.

## Progression de la refonte

- Le design system Stitch est integre au shell commun : palette claire chaude, accent personnalisable, typographies, cartes, controles et tableaux.
- La navigation est reorganisee en barre laterale sur desktop et menu repliable sur les petits ecrans, en conservant les onglets autorises selon le role.
- La direction visuelle est appliquee aux vues Temps reel, Analytics, Historique, Editeur de plan, Fiche ouvrier, Administration et Andon.
- Les actions, API, flux WebSocket, filtres, exports, edition du plan et permissions restent relies aux composants existants.
- Etat de cette passe : modifications locales en cours de build et de verification visuelle multi-ecrans.