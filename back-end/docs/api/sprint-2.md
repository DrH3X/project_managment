# Contrat d'API — Sprint 2

**Périmètre :** gestion des tâches, règles d'affectation, et achèvement des règles de suppression et de la visibilité des projets pour les employés.
**Préfixe :** `/api` — **Port :** 4000 — **Format :** JSON — **Authentification :** Bearer JWT sur toutes les routes `/api/projects/*` et `/api/tasks/*`.

Ce sprint s'appuie sur les sprints 0 et 1. Conventions d'erreurs et de formats identiques (voir `sprint-0.md` et `sprint-1.md`).

## Objet Tâche

```json
{
  "id": "65a1f0c2e4b0a1a2b3c4d5e6",
  "titre": "Implémenter l'authentification",
  "description": "Description de la tâche",
  "statut": "NON_COMMENCEE",
  "priorite": "MOYENNE",
  "dateLimite": "2025-06-15T00:00:00.000Z",
  "projet": "65a1f0c2e4b0a1a2b3c4d5e7",
  "employe": null,
  "createdAt": "2025-01-01T10:00:00.000Z",
  "updatedAt": "2025-01-01T10:00:00.000Z"
}
```

- `statut` : `NON_COMMENCEE` | `EN_COURS` | `TERMINEE`. Une nouvelle tâche a le statut `NON_COMMENCEE`.
- `priorite` : `FAIBLE` | `MOYENNE` | `HAUTE`. Défaut `MOYENNE`.
- `projet` : identifiant (chaîne) du projet propriétaire — **obligatoire**.
- `employe` : identifiant (chaîne) de l'employé assigné, ou `null` (non affecté).
- Le statut est la seule source de vérité : une tâche terminée a le statut `TERMINEE`.

---

## 1. POST /api/projects/:projectId/tasks

Crée une tâche dans un projet. Réservé au chef de projet propriétaire du projet.

- **Rôles autorisés :** `CHEF_PROJET` propriétaire du projet.
- **Corps :**

```json
{
  "titre": "Implémenter l'authentification",
  "description": "Description optionnelle",
  "priorite": "HAUTE",
  "dateLimite": "2025-06-15"
}
```

| Champ | Règle |
|-------|-------|
| `titre` | obligatoire, non vide |
| `description` | optionnel, chaîne (défaut `""`) |
| `priorite` | optionnel, parmi `FAIBLE`/`MOYENNE`/`HAUTE` (défaut `MOYENNE`) |
| `dateLimite` | obligatoire, date ISO, comprise dans les dates du projet (bornes incluses) |
| `statut` | **ignoré** si envoyé (forcé `NON_COMMENCEE`) |
| `employe` | non affecté à la création (via `PATCH /assign`) |

**Réponse 201 :**

```json
{ "task": { "id": "...", "titre": "...", "description": "...", "statut": "NON_COMMENCEE", "priorite": "HAUTE", "dateLimite": "...", "projet": "...", "employe": null, "createdAt": "...", "updatedAt": "..." } }
```

**Erreurs :**

| HTTP | Code | Cause |
|------|------|-------|
| 400 | `VALIDATION_ERROR` | Titre manquant ou date limite invalide |
| 401 | `UNAUTHENTICATED` | Pas de jeton |
| 403 | `FORBIDDEN` | Non propriétaire (ADMIN, autre chef, EMPLOYE) |
| 404 | `PROJECT_NOT_FOUND` | Projet introuvable |
| 422 | `DEADLINE_OUT_OF_PROJECT` | `dateLimite` hors de `[dateDebut, dateFin]` du projet |

---

## 2. GET /api/projects/:projectId/tasks

Liste les tâches d'un projet selon la visibilité.

- **Rôles autorisés :** tous les utilisateurs connectés (sous réserve de visibilité).
- **Visibilité :**
  - `ADMIN` et `CHEF_PROJET` propriétaire : toutes les tâches du projet.
  - `EMPLOYE` : seulement ses tâches assignées dans ce projet. L'accès au projet suppose qu'il y participe (au moins une tâche) ; sinon `403`.

**Réponse 200 :**

```json
{ "data": [ task ] }
```

**Erreurs :**

| HTTP | Code | Cause |
|------|------|-------|
| 401 | `UNAUTHENTICATED` | Pas de jeton |
| 403 | `FORBIDDEN` | Projet non visible (employé sans tâche, autre chef) |
| 404 | `PROJECT_NOT_FOUND` | Projet introuvable |

---

## 3. GET /api/tasks/mine

Renvoie les tâches de l'employé connecté.

- **Rôles autorisés :** tous les utilisateurs connectés (les chefs/admin n'ont pas de tâche assignée → liste vide).

**Réponse 200 :**

```json
{ "data": [ task ] }
```

**Erreurs :**

| HTTP | Code | Cause |
|------|------|-------|
| 401 | `UNAUTHENTICATED` | Pas de jeton |

---

## 4. GET /api/tasks/:id

Renvoie une tâche par son identifiant.

- **Rôles autorisés :** `ADMIN`, `CHEF_PROJET` propriétaire du projet de la tâche, `EMPLOYE` assigné à la tâche.

**Réponse 200 :**

```json
{ "task": { ... } }
```

**Erreurs :**

| HTTP | Code | Cause |
|------|------|-------|
| 400 | `VALIDATION_ERROR` | `:id` invalide |
| 401 | `UNAUTHENTICATED` | Pas de jeton |
| 403 | `FORBIDDEN` | Tâche non visible par l'utilisateur |
| 404 | `TASK_NOT_FOUND` | Tâche introuvable |

---

## 5. PUT /api/tasks/:id

Modifie une tâche (titre, description, priorité, date limite). Réservé au chef de projet propriétaire. Le statut et l'employé ne se modifient pas ici.

- **Rôles autorisés :** `CHEF_PROJET` propriétaire du projet de la tâche.
- **Corps (au moins un champ) :**

```json
{ "titre": "Nouveau titre", "description": "Nouvelle desc", "priorite": "HAUTE", "dateLimite": "2025-07-01" }
```

`statut` et `employe` sont ignorés (utiliser `PATCH /status` et `PATCH /assign`).

**Réponse 200 :** tâche mise à jour.

**Erreurs :**

| HTTP | Code | Cause |
|------|------|-------|
| 400 | `VALIDATION_ERROR` | `:id` invalide, date invalide, ou aucun champ fourni |
| 401 | `UNAUTHENTICATED` | Pas de jeton |
| 403 | `FORBIDDEN` | Non propriétaire (ADMIN, employé, autre chef) |
| 404 | `TASK_NOT_FOUND` / `PROJECT_NOT_FOUND` | Tâche ou projet introuvable |
| 422 | `DEADLINE_OUT_OF_PROJECT` | Nouvelle `dateLimite` hors des dates du projet |

---

## 6. DELETE /api/tasks/:id

Supprime une tâche. Réservé au chef de projet propriétaire.

- **Rôles autorisés :** `CHEF_PROJET` propriétaire du projet de la tâche.

**Réponse :** `204 No Content`

**Erreurs :**

| HTTP | Code | Cause |
|------|------|-------|
| 400 | `VALIDATION_ERROR` | `:id` invalide |
| 401 | `UNAUTHENTICATED` | Pas de jeton |
| 403 | `FORBIDDEN` | Non propriétaire |
| 404 | `TASK_NOT_FOUND` / `PROJECT_NOT_FOUND` | Tâche ou projet introuvable |

---

## 7. PATCH /api/tasks/:id/assign

Affecte (ou désaffecte) une tâche à un employé. Réservé au chef de projet propriétaire.

- **Rôles autorisés :** `CHEF_PROJET` propriétaire du projet de la tâche.
- **Corps :**

```json
{ "employeId": "65a1f0c2e4b0a1a2b3c4d5e8" }
```

ou, pour désaffecter :

```json
{ "employeId": null }
```

**Règles métier :** l'employé doit exister **et** avoir le rôle `EMPLOYE` (sinon `422`). `null` désaffecte la tâche.

**Réponse 200 :** tâche mise à jour.

**Erreurs :**

| HTTP | Code | Cause |
|------|------|-------|
| 400 | `VALIDATION_ERROR` | `:id` invalide ou `employeId` invalide |
| 401 | `UNAUTHENTICATED` | Pas de jeton |
| 403 | `FORBIDDEN` | Non propriétaire |
| 404 | `TASK_NOT_FOUND` / `PROJECT_NOT_FOUND` | Tâche ou projet introuvable |
| 422 | `EMPLOYEE_NOT_FOUND` | `employeId` ne correspond à aucun utilisateur |
| 422 | `USER_NOT_EMPLOYEE` | L'utilisateur n'a pas le rôle `EMPLOYE` |

---

## 8. PATCH /api/tasks/:id/status

Modifie le statut d'une tâche.

- **Rôles autorisés :** `CHEF_PROJET` propriétaire du projet de la tâche **OU** `EMPLOYE` assigné à la tâche. (ADMIN : consultation seule → `403`.)
- **Corps :**

```json
{ "statut": "EN_COURS" }
```

`statut` parmi `NON_COMMENCEE` | `EN_COURS` | `TERMINEE`.

**Réponse 200 :** tâche mise à jour.

**Erreurs :**

| HTTP | Code | Cause |
|------|------|-------|
| 400 | `VALIDATION_ERROR` | `:id` invalide ou `statut` invalide |
| 401 | `UNAUTHENTICATED` | Pas de jeton |
| 403 | `FORBIDDEN` | Ni propriétaire, ni employé assigné |
| 404 | `TASK_NOT_FOUND` | Tâche introuvable |

---

## 9. PATCH /api/tasks/:id/priority

Modifie la priorité d'une tâche. Réservé au chef de projet propriétaire.

- **Rôles autorisés :** `CHEF_PROJET` propriétaire du projet de la tâche.
- **Corps :**

```json
{ "priorite": "HAUTE" }
```

`priorite` parmi `FAIBLE` | `MOYENNE` | `HAUTE`.

**Réponse 200 :** tâche mise à jour.

**Erreurs :**

| HTTP | Code | Cause |
|------|------|-------|
| 400 | `VALIDATION_ERROR` | `:id` invalide ou `priorite` invalide |
| 401 | `UNAUTHENTICATED` | Pas de jeton |
| 403 | `FORBIDDEN` | Non propriétaire (employé assigné, ADMIN, autre chef) |
| 404 | `TASK_NOT_FOUND` / `PROJECT_NOT_FOUND` | Tâche ou projet introuvable |

---

## Règles métier appliquées (sprint 2)

- Une tâche appartient à **un seul projet** (obligatoire). Un projet contient plusieurs tâches.
- Une tâche est affectée à **zéro ou un employé** existant et de rôle `EMPLOYE` (vérifié à l'affectation, `422` sinon).
- **Statuts** : `NON_COMMENCEE`, `EN_COURS`, `TERMINEE`. **Priorités** : `FAIBLE`, `MOYENNE`, `HAUTE`. Une nouvelle tâche a le statut `NON_COMMENCEE`.
- Le **statut est la seule source de vérité** : une tâche terminée a le statut `TERMINEE`.
- La **date limite** d'une tâche doit être **comprise entre la date de début et la date de fin du projet** (bornes incluses), à la création et à la modification → `422 DEADLINE_OUT_OF_PROJECT`.
- **Suppression d'un projet** : impossible s'il possède encore des tâches → `409 PROJECT_HAS_TASKS` (règle appliquée ce sprint dans `DELETE /api/projects/:id`).
- **Suppression d'un employé** : impossible s'il possède encore des tâches **actives** (non terminées : `NON_COMMENCEE` ou `EN_COURS`) → `409 EMPLOYEE_HAS_ACTIVE_TASKS` (règle appliquée ce sprint dans `DELETE /api/users/:id`).
- **Visibilité des projets pour EMPLOYE** (complétée ce sprint) : un employé voit et accède aux projets où il a au moins une tâche assignée.

## Modifications du contrat d'API (sprints précédents)

- `src/services/project.service.js` (modifié) :
  - `listProjects` : visibilité EMPLOYE complétée (projets où l'employé a des tâches).
  - `getProject` (`_checkVisibility` rendue asynchrone) : EMPLOYE autorisé s'il participe au projet.
  - `deleteProject` : blocage si le projet a des tâches (`409 PROJECT_HAS_TASKS`).
- `src/services/user.service.js` (modifié) : `deleteUser` bloque la suppression d'un employé ayant des tâches actives (`409 EMPLOYEE_HAS_ACTIVE_TASKS`).
- `src/routes/project.routes.js` (modifié) : ajout des routes imbriquées `POST/GET /:projectId/tasks`.
- `src/routes/index.js` (modifié) : enregistrement de `/api/tasks`.
- `README.md` (modifié) : progression sprint 2.

Les tests des sprints 0 et 1 continuent de passer.

## Comptes de test

Identiques au sprint 0 (voir `sprint-0.md`). Les tâches sont créées par les chefs de projet via l'API ; aucune tâche n'est ajoutée au script de seed au sprint 2.

## Variables d'environnement

Aucune variable nouvelle (voir `sprint-0.md`).

## Hypothèses

1. **Affectation à la création :** la création d'une tâche (`POST /api/projects/:projectId/tasks`) n'accepte pas `employeId` ; la tâche est créée non affectée, puis affectée via `PATCH /api/tasks/:id/assign`. Interprétation la plus simple étant donné l'endpoint d'affectation dédié.
2. **`statut` et `employe` ignorés dans PUT :** le `PUT /api/tasks/:id` ne modifie que `titre`, `description`, `priorite`, `dateLimite`. Le statut passe par `PATCH /status`, l'affectation par `PATCH /assign`.
3. **ADMIN en consultation seule sur les tâches :** ADMIN peut lire toutes les tâches mais ne peut ni créer, ni modifier, ni supprimer, ni changer statut/priorité (`403`). Conforme à « l'administrateur consulte les projets et les statistiques ».
4. **`PATCH /status` :** réservé au chef propriétaire **ou** à l'employé assigné. Un employé non assigné et l'ADMIN reçoivent `403`.
5. **« Tâches en cours » = tâches actives :** la règle `EMPLOYEE_HAS_ACTIVE_TASKS` bloque la suppression d'un employé ayant des tâches **non terminées** (`NON_COMMENCEE` ou `EN_COURS`). Un employé dont toutes les tâches sont `TERMINEE` peut être supprimé. Interprétation retenue car elle évite les tâches orphelines actives et correspond au code `EMPLOYEE_HAS_ACTIVE_TASKS`. À confirmer si « en cours » doit être strictement `EN_COURS`.
6. **Visibilité EMPLOYE des tâches d'un projet :** un employé accédant à `GET /api/projects/:projectId/tasks` sans aucune tâche assignée dans ce projet reçoit `403` (projet non visible), par cohérence avec `GET /api/projects/:id`.
7. **`GET /api/tasks/mine` pour non-employés :** renvoie une liste vide (un chef/admin n'a pas de tâche assignée).
8. **Comparaison des dates :** la cohérence de la date limite avec les dates du projet compare les horodatages complets (bornes incluses). Les dates envoyées sans heure sont interprétées à minuit UTC.

## Notes pour le sprint suivant (sprint 3)

- Ajouter `GET /api/tasks` avec recherche (titre), filtres combinables (projet, employé, statut, priorité, date limite), tri et pagination. `GET /api/tasks/mine` réutilisera le même moteur de filtres.
- Calculer et enregistrer automatiquement le **statut d'un projet** à partir de ses tâches (à chaque création, changement de statut, affectation ou suppression de tâche). Un projet sans tâche est `NON_COMMENCE`.
- Ajouter `GET /api/projects/:id/progress` (total, répartition par statut, % terminées) et le filtre `statut` sur `GET /api/projects` avec avancement résumé.
