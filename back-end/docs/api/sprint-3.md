# Contrat d'API — Sprint 3

**Périmètre :** recherche, filtrage, tri et pagination des tâches ; statut du projet calculé automatiquement ; avancement des projets.
**Préfixe :** `/api` — **Port :** 4000 — **Authentification :** Bearer JWT sur toutes les routes `/api/projects/*` et `/api/tasks/*`.

Ce sprint s'appuie sur les sprints 0, 1 et 2. Conventions identiques (voir `sprint-0.md` à `sprint-2.md`).

## Nouveaux endpoints

### 1. GET /api/tasks

Liste paginée, filtrable et triable des tâches. La visibilité par rôle s'applique.

- **Rôles autorisés :** tous les utilisateurs connectés.
- **Visibilité :**
  - `ADMIN` : toutes les tâches.
  - `CHEF_PROJET` : tâches de ses projets.
  - `EMPLOYE` : ses tâches assignées.
- **Paramètres de requête (tous optionnels, combinables) :**

| Paramètre | Type | Description |
|-----------|------|-------------|
| `search` | string | Recherche partielle, insensible à la casse, sur le `titre` |
| `projectId` | ObjectId | Filtre par projet |
| `employeId` | ObjectId | Filtre par employé assigné |
| `statut` | enum | `NON_COMMENCEE` \| `EN_COURS` \| `TERMINEE` |
| `priorite` | enum | `FAIBLE` \| `MOYENNE` \| `HAUTE` |
| `dateLimiteAvant` | date ISO | `dateLimite <=` (borne incluse) |
| `dateLimiteApres` | date ISO | `dateLimite >=` (borne incluse) |
| `sort` | enum | `titre` \| `dateLimite` \| `priorite` \| `statut` (défaut : date de création) |
| `order` | enum | `asc` \| `desc` (défaut : `desc`) |
| `page` | entier ≥ 1 | Numéro de page (défaut : 1) |
| `limit` | entier 1-100 | Taille de page (défaut : 20) |

Exemple : `GET /api/tasks?search=auth&statut=EN_COURS&sort=dateLimite&order=asc&page=1&limit=10`

**Tri par priorité :** l'ordre est **sémantique** (`FAIBLE` < `MOYENNE` < `HAUTE`), pas alphabétique. De même pour le tri par `statut` (`NON_COMMENCEE` < `EN_COURS` < `TERMINEE`).

**Réponse 200 (paginée) :**

```json
{
  "data": [ task ],
  "page": 1,
  "limit": 20,
  "total": 42
}
```

**Erreurs :**

| HTTP | Code | Cause |
|------|------|-------|
| 400 | `VALIDATION_ERROR` | Paramètre invalide (statut/priorité/sort/order, id, page/limit) |
| 401 | `UNAUTHENTICATED` | Pas de jeton |

> **Note de visibilité :** un `CHEF_PROJET` qui filtre par un `projectId` ne lui appartenant pas reçoit une liste vide (pas d'erreur). Un `EMPLOYE` reçoit toujours uniquement ses tâches, quel que soit le filtre `employeId`.

---

### 2. GET /api/tasks/mine (mis à jour)

Tâches de l'employé connecté, **avec le même moteur de filtres/tri/pagination** que `GET /api/tasks`.

- **Rôles autorisés :** tous les utilisateurs connectés (chef/admin → page vide).
- **Paramètres :** identiques à `GET /api/tasks` (le filtre `employe` est forcé à l'utilisateur connecté).

**Réponse 200 (paginée) :**

```json
{
  "data": [ task ],
  "page": 1,
  "limit": 20,
  "total": 5
}
```

> **Modification (vs sprint 2) :** la réponse passe du format `{ "data": [...] }` au format paginé `{ "data", "page", "limit", "total" }`. Le champ `data` reste un tableau (non-régression).

---

### 3. GET /api/projects/:id/progress

Avancement d'un projet : nombre total de tâches, répartition par statut, pourcentage de tâches terminées.

- **Rôles autorisés :** tous les utilisateurs connectés (sous réserve de visibilité du projet).

**Réponse 200 :**

```json
{
  "progress": {
    "total": 10,
    "parStatut": {
      "NON_COMMENCEE": 4,
      "EN_COURS": 3,
      "TERMINEE": 3
    },
    "pourcentageTerminees": 30
  }
}
```

**Erreurs :**

| HTTP | Code | Cause |
|------|------|-------|
| 400 | `VALIDATION_ERROR` | `:id` invalide |
| 401 | `UNAUTHENTICATED` | Pas de jeton |
| 403 | `FORBIDDEN` | Projet non visible |
| 404 | `PROJECT_NOT_FOUND` | Projet introuvable |

---

### 4. GET /api/projects (mis à jour)

Accepte un filtre optionnel `statut` et renvoie l'**avancement résumé** de chaque projet.

- **Paramètres de requête :**

| Paramètre | Type | Description |
|-----------|------|-------------|
| `statut` | enum | `NON_COMMENCE` \| `EN_COURS` \| `TERMINE` (optionnel) |

- **Visibilité :** inchangée (ADMIN = tous, CHEF_PROJET = les siens, EMPLOYE = projets participés).

**Réponse 200 :**

```json
{
  "data": [
    {
      "id": "...",
      "nom": "...",
      "description": "...",
      "dateDebut": "...",
      "dateFin": "...",
      "statut": "EN_COURS",
      "chefProjet": "...",
      "createdAt": "...",
      "updatedAt": "...",
      "avancement": {
        "total": 10,
        "nonCommencee": 4,
        "enCours": 3,
        "terminee": 3,
        "pourcentageTerminees": 30
      }
    }
  ]
}
```

**Erreurs :**

| HTTP | Code | Cause |
|------|------|-------|
| 400 | `VALIDATION_ERROR` | Valeur de `statut` invalide |
| 401 | `UNAUTHENTICATED` | Pas de jeton |

---

## Règles métier appliquées (sprint 3)

### Statut d'un projet (calculé et enregistré)

Le `statut` d'un projet est **recalculé et enregistré** à chaque création, changement de statut, affectation ou suppression de tâche :

- **NON_COMMENCE** : aucune tâche, ou toutes les tâches sont `NON_COMMENCEE`.
- **EN_COURS** : au moins une tâche est `EN_COURS`.
- **TERMINE** : toutes les tâches sont `TERMINEE`.
- **Hypothèse** : un projet qui a des tâches terminées et des tâches non commencées, mais **aucune en cours**, est `EN_COURS`.

Le `statut` reste **non modifiable directement par l'API** (`PUT /api/projects/:id` l'ignore) ; il est mis à jour automatiquement par le serveur.

### Recherche et filtrage

- `search` : regex partielle, insensible à la casse, sur le `titre`.
- Filtres combinables : `projectId`, `employeId`, `statut`, `priorite`, `dateLimiteAvant`, `dateLimiteApres`.
- Tri sémantique par `priorite` et `statut` (poids calculés, pas ordre alphabétique).
- Pagination : `{ data, page, limit, total }`.

## Modifications du contrat d'API (sprints précédents)

- `src/services/task.service.js` (modifié) :
  - ajout de `listAll` (GET /api/tasks) avec moteur de filtres/tri/pagination.
  - `listMine` refactorisée pour utiliser le même moteur et renvoyer le format paginé.
  - ajout de `_recomputeProjectStatus`, appelé après création, changement de statut, affectation et suppression de tâche.
- `src/services/project.service.js` (modifié) :
  - `listProjects` accepte un filtre `statut` et ajoute l'`avancement` résumé à chaque projet.
  - ajout de `getProjectProgress`.
- `src/repositories/task.repository.js` (modifié) : ajout de `aggregatePaginated`, `countByStatut`, `progressByProjectIds`.
- `src/validators/task.validator.js` (modifié) : ajout de `taskListQuerySchema`.
- `src/validators/project.validator.js` (modifié) : ajout de `projectListQuerySchema`.
- `src/controllers/task.controller.js` (modifié) : ajout de `listAll`, `listMine` passe la query.
- `src/controllers/project.controller.js` (modifié) : ajout de `getProjectProgress`, `listProjects` passe la query.
- `src/routes/task.routes.js` (modifié) : `GET /` et validation de la query sur `/` et `/mine`.
- `src/routes/project.routes.js` (modifié) : `GET /:id/progress` et validation de la query sur `GET /`.
- `src/utils/mongo.js` (créé) : helper `toObjectId` pour les pipelines d'agrégation.
- `README.md` (modifié) : progression sprint 3.

Les tests des sprints 0, 1 et 2 continuent de passer.

## Comptes de test

Identiques au sprint 0 (voir `sprint-0.md`).

## Variables d'environnement

Aucune variable nouvelle.

## Hypothèses

1. **Tri par défaut :** si `sort` n'est pas fourni, le tri se fait par date de création (`createdAt`) décroissante. `createdAt` n'est pas listé parmi les options de `sort` (qui sont `titre`, `dateLimite`, `priorite`, `statut`) mais sert de défaut implicite.
2. **Ordre par défaut :** `desc` (plus récent / plus élevé d'abord) lorsque `order` n'est pas fourni.
3. **Tri sémantique :** le tri par `priorite` suit l'ordre logique `FAIBLE` < `MOYENNE` < `HAUTE` (poids 1/2/3), et le tri par `statut` suit `NON_COMMENCEE` < `EN_COURS` < `TERMINEE` (poids 1/2/3). Cela évite un tri alphabétique incorrect (`FAIBLE`, `HAUTE`, `MOYENNE`).
4. **Filtres de date :** `dateLimiteAvant` et `dateLimiteApres` sont **inclusifs** (bornes `<=` et `>=`). Combinés, ils forment un intervalle.
5. **Visibilité et filtres :** la visibilité par rôle est appliquée **en plus** des filtres utilisateur (conjonction). Un `CHEF_PROJET` filtrant par un `projectId` d'autrui reçoit une liste vide (pas d'erreur). Un `EMPLOYE` ne voit jamais les tâches d'un autre employé, même en passant un `employeId`.
6. **`GET /api/tasks/mine` pour non-employés :** renvoie une page vide (`total: 0`), car un chef/admin n'a pas de tâche assignée.
7. **Statut du projet — cas ambigu :** un projet avec des tâches `TERMINEE` et `NON_COMMENCEE` mais aucune `EN_COURS` est `EN_COURS` (hypothèse explicite du prompt). Sans tâche, il est `NON_COMMENCE`.
8. **Recalcul sur affectation :** conformément au prompt, le statut du projet est recalculé après une affectation (`PATCH /assign`) bien que l'affectation ne change pas les statuts des tâches (mesure défensive).
9. **`avancement.pourcentageTerminees` :** arrondi à l'entier le plus proche (`Math.round`), 0 si `total = 0`.
10. **Stale statut :** le `statut` filtrable de `GET /api/projects` repose sur la valeur stockée, tenue à jour par le recalcul automatique. Un projet dont les tâches seraient modifiées directement en base (hors API) pourrait avoir un statut périmé ; ce cas ne se produit pas via l'API.

## Notes pour le sprint suivant (sprint 4)

- `GET /api/dashboard/stats` (ADMIN) : compteurs globaux, tâches en retard, projets terminés, répartitions pour graphiques.
- Sécurité : `helmet`, limitation des tentatives de connexion, CORS strict, limite de taille des requêtes, index MongoDB.
- Script de données de démonstration (projets + tâches par rôle), Dockerfile, docker-compose, documentation finale.
