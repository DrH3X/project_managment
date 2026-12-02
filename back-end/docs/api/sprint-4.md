# Contrat d'API — Sprint 4

**Périmètre :** tableau de bord, sécurité, données de démonstration, conteneurisation, documentation finale, test de bout en bout.
**Préfixe :** `/api` — **Port :** 4000 — **Format :** JSON — **Authentification :** Bearer JWT.

Ce sprint finalise le projet et s'appuie sur les sprints 0 à 3.

## 1. GET /api/dashboard/stats

Statistiques globales pour le tableau de bord. **Réservé à l'administrateur.**

- **Rôles autorisés :** `ADMIN`.
- **Corps :** aucun.

**Réponse 200 :**

```json
{
  "stats": {
    "nbProjets": 3,
    "nbTaches": 6,
    "nbTachesTerminees": 1,
    "nbTachesEnCours": 3,
    "nbTachesNonCommencees": 2,
    "nbTachesEnRetard": 1,
    "nbProjetsTermines": 0,
    "repartitionStatuts": {
      "NON_COMMENCEE": 2,
      "EN_COURS": 3,
      "TERMINEE": 1
    },
    "repartitionPriorites": {
      "FAIBLE": 1,
      "MOYENNE": 3,
      "HAUTE": 2
    }
  }
}
```

**Champs :**

| Champ | Description |
|-------|-------------|
| `nbProjets` | Nombre total de projets |
| `nbTaches` | Nombre total de tâches |
| `nbTachesTerminees` | Tâches de statut `TERMINEE` |
| `nbTachesEnCours` | Tâches de statut `EN_COURS` |
| `nbTachesNonCommencees` | Tâches de statut `NON_COMMENCEE` |
| `nbTachesEnRetard` | Tâches dont `dateLimite < now` **et** `statut != TERMINEE` |
| `nbProjetsTermines` | Projets de statut `TERMINE` |
| `repartitionStatuts` | Comptage par statut de tâche (pour graphique) |
| `repartitionPriorites` | Comptage par priorité de tâche (pour graphique) |

**Erreurs :**

| HTTP | Code | Cause |
|------|------|-------|
| 401 | `UNAUTHENTICATED` | Pas de jeton |
| 403 | `FORBIDDEN` | Rôle insuffisant (CHEF_PROJET, EMPLOYE) |

**Règle métier :** une tâche est en retard si sa `dateLimite` est strictement inférieure à l'instant courant **et** qu'elle n'est pas `TERMINEE`. Une tâche terminée dont la date limite est dépassée n'est **pas** comptée en retard.

---

## Sécurité (sprint 4)

| Mesure | Détail |
|--------|--------|
| `helmet` | En-têtes HTTP de protection (CSP, X-Frame-Options, etc.) appliqués sur toutes les routes |
| CORS strict | Limité à `FRONTEND_URL` uniquement |
| Rate limiting (login) | `POST /api/auth/login` : 5 tentatives / 15 min / IP → `429 TOO_MANY_REQUESTS` |
| Taille des requêtes | Limite à 1 Mo (`express.json({ limit: '1mb' })`) |
| Mots de passe | Hachés avec bcrypt (10 rounds) |
| Jetons JWT | Signés, validité 8 h (`JWT_EXPIRES_IN`) |
| Index MongoDB | Ajoutés sur `titre` (text), `statut`, `priorite`, `dateLimite` des tâches (en plus de `projet`, `employe`) ; `nom` (unique) et `chefProjet` sur les projets ; `email` (unique) sur les utilisateurs |

> Le rate limiting est **désactivé en environnement de test** (`NODE_ENV=test`) pour permettre l'exécution des suites qui effectuent de nombreuses connexions.

## Données de démonstration (`npm run seed:demo`)

Script `scripts/seed-demo.js` créant un jeu de données réaliste :

- 4 utilisateurs (1 ADMIN, 1 CHEF_PROJET, 2 EMPLOYE).
- 3 projets (statuts variés : `EN_COURS`, `NON_COMMENCE`).
- 6 tâches réparties sur les projets, avec différents statuts, priorités, et une tâche en retard.

Comptes (mêmes identifiants que le seed de base) :

| Rôle | Email | Mot de passe |
|------|-------|--------------|
| ADMIN | `admin@plateforme.local` | `Admin123!` |
| CHEF_PROJET | `chef@plateforme.local` | `Chef123!` |
| EMPLOYE | `employe1@plateforme.local` | `Employe123!` |
| EMPLOYE | `employe2@plateforme.local` | `Employe123!` |

## Conteneurisation

- `Dockerfile` : image Node 20 Alpine, `npm ci --omit=dev`, expose le port 4000.
- `docker-compose.yml` : deux services — `api` (build local) et `mongo` (image `mongo:7`), avec volume persistant.
- `.dockerignore` : exclut `node_modules`, `.env`, `tests`, `docs`, etc.

Lancement :

```bash
docker compose up --build
# API sur http://localhost:4000, MongoDB sur localhost:27017
```

## Documentation finale

- `docs/api/README.md` : liste de tous les endpoints + matrice des droits par rôle + codes d'erreur + règles métier.
- Test de bout en bout (`tests/e2e.test.js`) : connexion → projet → tâche → affectation → changement de statut → statistiques.

## Modifications du contrat d'API (sprints précédents)

- `src/app.js` (modifié) : ajout de `helmet`.
- `src/middlewares/rateLimit.middleware.js` (créé) : limitation des tentatives de connexion.
- `src/routes/auth.routes.js` (modifié) : application du rate limiter sur `POST /login`.
- `src/models/task.model.js` (modifié) : ajout d'index sur `titre` (text), `statut`, `priorite`, `dateLimite`.
- `src/routes/index.js` (modifié) : enregistrement de `/api/dashboard`.
- `package.json` (modifié) : dépendances `helmet`, `express-rate-limit` ; script `seed:demo`.
- `README.md` (modifié) : progression sprint 4, instructions Docker.
- Nouveaux fichiers : `dashboard.{repository,service,controller,routes}.js`, `scripts/seed-demo.js`, `Dockerfile`, `docker-compose.yml`, `.dockerignore`, `tests/dashboard.test.js`, `tests/e2e.test.js`, `docs/api/README.md`, `docs/api/sprint-4.md`.

Les tests des sprints 0 à 3 continuent de passer.

## Hypothèses

1. **Tâche en retard :** `dateLimite < now` **et** `statut != TERMINEE`. Une tâche terminée en retard n'est pas comptée. La comparaison est stricte (`<`), l'instant courant = `new Date()` au moment de la requête.
2. **`repartitionStatuts` / `repartitionPriorites` :** objets à clés fixes (`NON_COMMENCEE`/`EN_COURS`/`TERMINEE` et `FAIBLE`/`MOYENNE`/`HAUTE`), valeurs entières (0 si aucune tâche). Utiles pour des graphiques (donut, histogramme).
3. **Rate limiting :** 5 tentatives / 15 min / IP sur `POST /api/auth/login`. Désactivé en test. Le seuil et la fenêtre sont des choix simples (non imposés par le prompt) ; ajustables via configuration.
4. **Taille des requêtes :** 1 Mo (limite déjà en place depuis le sprint 0, conservée et documentée).
5. **`seed:demo` distinct de `seed` :** `npm run seed` crée uniquement les utilisateurs (données minimales) ; `npm run seed:demo` crée utilisateurs + projets + tâches (jeu de démonstration complet). Les deux nettoient leurs collections concernées avant insertion.
6. **Docker :** le `docker-compose.yml` n'inclut pas le front-end (hors périmètre back-end). `JWT_SECRET` et `FRONTEND_URL` sont passés via l'environnement (valeurs par défaut surchargeables).
7. **ADMIN sur le tableau de bord uniquement :** seul l'administrateur accède aux statistiques globales, conformément à l'étude de cas (« consulter les statistiques »). Les chefs/employés reçoivent `403`.

## Notes de fin de projet

Le sprint 4 clôt le projet. Toutes les fonctionnalités de l'étude de cas sont couvertes :
- gestion des utilisateurs et rôles ;
- gestion des projets et des tâches ;
- affectation et suivi des tâches ;
- recherche, filtrage, tri ;
- statut automatique des projets ;
- tableau de bord avec statistiques et répartitions pour graphiques ;
- sécurité (helmet, rate limiting, CORS, hachage, JWT) ;
- conteneurisation Docker ;
- documentation complète et tests de bout en bout.
