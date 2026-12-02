# Documentation API — Plateforme de gestion de projets et tâches

API REST (Node.js / Express / MongoDB). Préfixe `/api`, port 4000, JSON, authentification Bearer JWT (sauf `/api/auth/login` et `/api/health`).

## Sommaire des endpoints

### Santé
| Méthode | URL | Rôles | Description |
|---------|-----|-------|-------------|
| GET | `/api/health` | public | État de l'API |

### Authentification
| Méthode | URL | Rôles | Description |
|---------|-----|-------|-------------|
| POST | `/api/auth/login` | public | Connexion (renvoie jeton + utilisateur) |
| GET | `/api/auth/me` | connecté | Profil de l'utilisateur connecté |
| POST | `/api/auth/logout` | public | Déconnexion (204, front supprime le jeton) |

### Utilisateurs
| Méthode | URL | Rôles | Description |
|---------|-----|-------|-------------|
| GET | `/api/users` | ADMIN | Liste (filtre `?role=`) |
| GET | `/api/users/:id` | ADMIN | Détail |
| POST | `/api/users` | ADMIN | Création |
| PUT | `/api/users/:id` | ADMIN | Modification |
| DELETE | `/api/users/:id` | ADMIN | Suppression (bloquée si tâches actives) |

### Employés
| Méthode | URL | Rôles | Description |
|---------|-----|-------|-------------|
| GET | `/api/employees` | ADMIN, CHEF_PROJET | Liste des employés (rôle EMPLOYE) |

### Projets
| Méthode | URL | Rôles | Description |
|---------|-----|-------|-------------|
| POST | `/api/projects` | CHEF_PROJET | Création (statut forcé NON_COMMENCE) |
| GET | `/api/projects` | connecté | Liste (filtre `?statut=`, avancement résumé) |
| GET | `/api/projects/:id` | connecté (visibilité) | Détail |
| GET | `/api/projects/:id/progress` | connecté (visibilité) | Avancement (total, par statut, %) |
| PUT | `/api/projects/:id` | CHEF_PROJET propriétaire | Modification (statut ignoré) |
| DELETE | `/api/projects/:id` | CHEF_PROJET propriétaire | Suppression (bloquée si tâches) |
| POST | `/api/projects/:projectId/tasks` | CHEF_PROJET propriétaire | Création d'une tâche |
| GET | `/api/projects/:projectId/tasks` | connecté (visibilité) | Tâches du projet |

### Tâches
| Méthode | URL | Rôles | Description |
|---------|-----|-------|-------------|
| GET | `/api/tasks` | connecté (visibilité) | Liste paginée (recherche, filtres, tri) |
| GET | `/api/tasks/mine` | connecté | Tâches de l'employé (paginé, filtres) |
| GET | `/api/tasks/:id` | connecté (visibilité) | Détail |
| PUT | `/api/tasks/:id` | CHEF_PROJET propriétaire | Modification (titre, desc, priorité, date limite) |
| DELETE | `/api/tasks/:id` | CHEF_PROJET propriétaire | Suppression |
| PATCH | `/api/tasks/:id/assign` | CHEF_PROJET propriétaire | Affectation (employeId ou null) |
| PATCH | `/api/tasks/:id/status` | CHEF_PROJET propriétaire **ou** EMPLOYE assigné | Changement de statut |
| PATCH | `/api/tasks/:id/priority` | CHEF_PROJET propriétaire | Changement de priorité |

### Tableau de bord
| Méthode | URL | Rôles | Description |
|---------|-----|-------|-------------|
| GET | `/api/dashboard/stats` | ADMIN | Statistiques globales |

---

## Matrice des droits par rôle

| Action | ADMIN | CHEF_PROJET | EMPLOYE |
|--------|:-----:|:-----------:|:-------:|
| Se connecter / déconnecter | ✅ | ✅ | ✅ |
| Consulter son profil (`/me`) | ✅ | ✅ | ✅ |
| Gérer les utilisateurs (CRUD) | ✅ | ❌ | ❌ |
| Lister les employés | ✅ | ✅ | ❌ |
| Créer un projet | ❌ | ✅ | ❌ |
| Consulter tous les projets | ✅ | les siens | ceux où il participe |
| Consulter le détail/avancement d'un projet | ✅ | les siens | ceux où il participe |
| Modifier / supprimer un projet | ❌ | les siens | ❌ |
| Créer une tâche | ❌ | ✅ (ses projets) | ❌ |
| Consulter les tâches d'un projet | ✅ | les siennes | les siennes |
| Lister/rechercher toutes les tâches | ✅ | de ses projets | les siennes |
| Consulter `GET /api/tasks/:id` | ✅ | de ses projets | assignées |
| `GET /api/tasks/mine` | vide | vide | ✅ ses tâches |
| Modifier / supprimer une tâche | ❌ | ✅ (ses projets) | ❌ |
| Affecter une tâche | ❌ | ✅ (ses projets) | ❌ |
| Changer le statut d'une tâche | ❌ | ✅ (ses projets) | ✅ (ses tâches) |
| Changer la priorité d'une tâche | ❌ | ✅ (ses projets) | ❌ |
| Consulter le tableau de bord (`/stats`) | ✅ | ❌ | ❌ |

> **ADMIN** est en consultation seule sur les projets et les tâches : il lit tout mais ne crée/modifie/supprime rien (conforme à l'étude de cas : « consulter les projets et les statistiques »).

---

## Codes d'erreur

Format unique : `{ "error": { "code": "CODE_EN_MAJUSCULES", "message": "...", "details": [] } }`

| HTTP | Code | Cas |
|------|------|-----|
| 400 | `VALIDATION_ERROR` | Données invalides (Zod) |
| 401 | `UNAUTHENTICATED` / `INVALID_TOKEN` / `TOKEN_EXPIRED` | Authentification |
| 403 | `FORBIDDEN` | Rôle insuffisant / accès non autorisé |
| 404 | `NOT_FOUND` / `USER_NOT_FOUND` / `PROJECT_NOT_FOUND` / `TASK_NOT_FOUND` / `EMPLOYEE_NOT_FOUND` | Introuvable |
| 409 | `EMAIL_TAKEN` / `PROJECT_NAME_TAKEN` / `CANNOT_DELETE_SELF` / `PROJECT_HAS_TASKS` / `EMPLOYEE_HAS_ACTIVE_TASKS` | Conflit / suppression interdite |
| 422 | `DATE_RANGE_INVALID` / `DEADLINE_OUT_OF_PROJECT` / `USER_NOT_EMPLOYEE` | Règle métier |
| 429 | `TOO_MANY_REQUESTS` | Trop de tentatives de connexion |
| 500 | `INTERNAL_ERROR` | Erreur interne |

---

## Règles métier principales

- **Utilisateurs** : email unique ; mot de passe haché (bcrypt) ; un admin ne peut pas se supprimer ; un employé avec tâches actives ne peut pas être supprimé.
- **Projets** : nom unique (insensible à la casse) ; `dateFin >= dateDebut` ; statut initial `NON_COMMENCE`, **calculé automatiquement** à partir des tâches ; non supprimable s'il a des tâches.
- **Tâches** : appartiennent à un seul projet ; affectées à zéro ou un employé de rôle `EMPLOYE` ; `dateLimite` dans les dates du projet (bornes incluses) ; statuts `NON_COMMENCEE`/`EN_COURS`/`TERMINEE`, priorités `FAIBLE`/`MOYENNE`/`HAUTE`.
- **Statut projet** : `NON_COMMENCE` (aucune tâche ou toutes non commencées), `EN_COURS` (au moins une en cours, ou mélange terminées + non commencées), `TERMINE` (toutes terminées).
- **Retard** : une tâche est en retard si sa `dateLimite` est dépassée et qu'elle n'est pas `TERMINEE`.

## Sécurité (sprint 4)

- `helmet` (en-têtes HTTP de protection).
- CORS strict limité à `FRONTEND_URL`.
- Limitation des tentatives de connexion (5 / 15 min / IP, `429 TOO_MANY_REQUESTS`).
- Taille des requêtes limitée (1 Mo).
- Mots de passe hachés (bcrypt), jetons JWT (8 h).
- Index MongoDB sur les champs de référence et de recherche.

## Comptes de test (`npm run seed` ou `npm run seed:demo`)

| Rôle | Email | Mot de passe |
|------|-------|--------------|
| ADMIN | `admin@plateforme.local` | `Admin123!` |
| CHEF_PROJET | `chef@plateforme.local` | `Chef123!` |
| EMPLOYE | `employe1@plateforme.local` | `Employe123!` |
| EMPLOYE | `employe2@plateforme.local` | `Employe123!` |

## Variables d'environnement

`PORT`, `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `FRONTEND_URL`, `NODE_ENV`.

## Contrats détaillés par sprint

- `sprint-0.md` — Fondations, authentification, utilisateurs.
- `sprint-1.md` — Gestion des projets.
- `sprint-2.md` — Gestion des tâches, affectation, règles de suppression.
- `sprint-3.md` — Recherche, filtrage, tri, statut des projets.
- `sprint-4.md` — Tableau de bord, sécurité, finalisation.
