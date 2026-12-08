# IoT Usine Tracking — fixes urgents

Dernière analyse : 8 décembre 2026  
Statut : points relevés par lecture du code. Aucun correctif n’a encore été appliqué.

## Priorité 1 — secrets exposés

- Le fichier local `esp32-firmware/usine_ble_scanner/config.h` contient des identifiants Wi-Fi et MQTT ainsi qu’une IP publique. Il est ignoré par Git et n’apparaît pas dans les fichiers suivis ni dans l’historique Git inspecté, mais son contenu a été exposé dans la conversation.
- Révoquer le jeton GitHub partagé dans la conversation et le remplacer.
- Renouveler le mot de passe MQTT et mettre à jour les ESP32 et services qui l’utilisent. Renouveler aussi le mot de passe Wi-Fi s’il est encore actif.
- En production, utiliser MQTT avec TLS et des identifiants propres à chaque ESP32. Restreindre chaque ACL au topic de l’appareil.

## Priorité 2 — sécuriser l’accès API

- Plusieurs routes de lecture contrôlent uniquement la présence d’un JWT. Revoir les permissions et filtrer les résultats par zone côté serveur, notamment pour les ouvriers, badges, nœuds, rôles et statistiques.
- Les scans MQTT acceptent un identifiant de nœud envoyé dans le payload. Vérifier que l’appareil ne peut publier que sous son propre topic et que l’identifiant du payload correspond au topic.
- Exiger des secrets de production forts pour JWT et l’administration. Le démarrage actuel peut créer `admin` et `superadmin` avec le même mot de passe par défaut.
- Les positions sont reliées aux ouvriers : définir une durée de conservation, les accès autorisés et l’information à communiquer aux salariés.

## Priorité 3 — corriger la vérification de déploiement

Le workflow `.github/workflows/ci-cd.yml` vérifie l’API sur `127.0.0.1:8080`, tandis que `docker-compose.yml` expose l’interface sur le port 80 et l’API sur le port 4000. Confirmer le port voulu et aligner la vérification avec le déploiement réel.

## À reprendre — application de démonstration

L’utilisateur indique qu’une autre application de démonstration présente le fonctionnement. La retrouver et la comparer au projet IoT avant de décider des corrections et de l’architecture finale.

## Ordre de traitement suggéré

1. Révoquer/remplacer les secrets exposés.
2. Examiner l’application de démonstration et préciser ce qui doit être conservé.
3. Corriger le contrôle d’accès API et l’isolation par zone.
4. Sécuriser le transport et les identités MQTT.
5. Aligner le health check CI/CD sur les ports réellement exposés.
6. Définir la conservation et l’accès aux données de localisation.

## Éléments déjà présents

Le projet sépare le firmware ESP32, Mosquitto, le worker Python, l’API Node.js, PostgreSQL et l’interface React. L’analyse a aussi relevé bcrypt, JWT, une limite de tentatives de connexion, des ACL MQTT et des requêtes SQL paramétrées dans les accès examinés.

## Plan d'execution propose

### Phase 0 - Contenir l'exposition des secrets

1. Revoquer le jeton GitHub partage et le remplacer.
2. Renouveler les identifiants MQTT; renouveler aussi le mot de passe Wi-Fi s'il est actif.
3. Mettre a jour les ESP32 et services concernes sans inscrire les nouveaux secrets dans Git, les logs ou le rapport.
4. Reconfirmer que `config.h`, `.env` et le fichier Mosquitto `passwd` restent ignores par Git.

**Validation :** les anciens identifiants ne fonctionnent plus; aucun secret actif n'est present dans les fichiers suivis ou dans le dernier commit.

### Phase 1 - Durcir les identites et le transport MQTT

1. Creer un compte et un mot de passe MQTT uniques pour chaque ESP32.
2. Passer les appareils vers TLS sur le port MQTT securise et limiter l'exposition publique du port non chiffre pendant la transition.
3. Limiter chaque ACL au topic de publication de l'appareil, par exemple `usine/nodes/<esp_code>/scan`.
4. Dans le worker, verifier que le topic correspond a `esp_id`, puis valider le format MAC, le RSSI et la taille du payload; rejeter les scans invalides.

**Validation :** un ESP32 ne peut ni publier sous l'identite d'un autre noeud ni lire les topics live; un payload falsifie ou invalide est rejete.

### Phase 2 - Corriger l'autorisation et l'isolation par zone

1. Etablir une matrice roles / routes / donnees accessibles avant de modifier les controles.
2. Appliquer les permissions cote API, sans se fier au masquage des onglets React.
3. Filtrer par zone les routes ouvriers, badges, noeuds, statistiques, historique, alertes et les evenements WebSocket pour les chefs d'equipe.
4. Retourner seulement les champs necessaires a chaque role; proteger aussi les routes de listes et de configuration.

**Validation :** les requetes directes avec un role limite ne retournent aucune donnee hors perimetre et les operations interdites repondent 403.

### Phase 3 - Supprimer les secrets de secours en production

1. Valider les variables obligatoires au demarrage, notamment `JWT_SECRET` et les mots de passe de production.
2. Refuser les valeurs de developpement ou les valeurs par defaut en mode production.
3. Remplacer la creation de deux comptes privilegies avec le meme secret par une procedure d'initialisation sure, avec identifiants distincts et renouvelables; preserver les comptes existants lors de la migration.
4. Garder les secrets uniquement dans l'environnement de deploiement ou un gestionnaire de secrets.

**Validation :** l'API refuse de demarrer en production si la configuration est faible ou incomplete; chaque compte privilegie a son propre secret.

### Phase 4 - Reparer le health check CI/CD

1. Aligner le health check avec les ports Docker reels. Le chemin via le reverse proxy frontend est `http://127.0.0.1/api/health`; l'API elle-meme est liee a `127.0.0.1:4000`.
2. Corriger la commande dans `.github/workflows/ci-cd.yml` et verifier que le health check attend un HTTP 200.
3. Remplacer `StrictHostKeyChecking=no` par une verification de cle d'hote SSH connue.

**Validation :** le workflow reussit sur un environnement de preproduction et detecte un service API indisponible.

### Phase 5 - Definir la conservation des donnees de localisation

1. Definir avec les responsables concernes les finalites, les roles autorises et la duree de conservation.
2. Implementer une purge periodique qui respecte cette duree, avec une methode de restauration si elle est necessaire.
3. Afficher une information claire aux salaries et eviter de conserver les champs qui ne sont pas utiles.

**Validation :** les donnees au-dela de la duree retenue sont purgees et les acces sont journalises selon la politique definie.

### Phase 6 - Examiner la demo et valider l'interface

1. Retrouver l'autre application de demonstration mentionnee par l'utilisateur.
2. Comparer ses parcours et son design aux vues Temps reel, Plan, Analytics, Historique, Administration et Andon.
3. Reporter les choix retenus dans une liste de changements UI separee; ne pas melanger les changements visuels aux correctifs securite.

## Ordre de livraison

- **Lot A :** rotation des secrets et verification de l'exposition.
- **Lot B :** TLS, comptes par appareil et ACL MQTT.
- **Lot C :** RBAC et isolation par zone.
- **Lot D :** configuration de production et workflow CI/CD.
- **Lot E :** conservation des donnees et ameliorations de l'interface apres comparaison de la demo.

## Etat du plan

Plan ajoute pour preparer les corrections. Aucun correctif, rotation de secret, deploiement ou test n'a ete effectue dans ce document.
