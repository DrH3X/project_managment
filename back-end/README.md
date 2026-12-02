# Back-end — Plateforme de gestion de projets et tâches

API REST (Node.js / Express / MongoDB) pour la gestion des projets et des tâches.

## Stack

- Node.js LTS + Express
- MongoDB + Mongoose
- JWT (authentification), bcrypt (hash des mots de passe)
- Zod (validation des entrées), CORS limité au front-end
- Jest + Supertest + mongodb-memory-server (tests)
- ESLint (flat config)

## Structure (architecture en couches)

```
back-end/
├── src/
│   ├── app.js                 # Application Express (middlewares + routes)
│   ├── server.js              # Démarrage (connexion MongoDB + écoute)
│   ├── config/env.js          # Configuration par variables d'environnement
│   ├── models/                # Modèles Mongoose
│   ├── middlewares/           # auth, role, validate, error
│   ├── validators/            # Schémas Zod
│   ├── repositories/          # Accès aux données (Mongoose)
│   ├── services/              # Logique métier
│   ├── controllers/           # Contrôleurs HTTP
│   ├── routes/                # Définition des routes API
│   └── utils/                 # ApiError, asyncHandler, serializers
├── scripts/seed.js            # Données de départ (utilisateurs)
├── scripts/seed-demo.js      # Données de démonstration (projets + tâches)
├── tests/                     # Tests Jest + Supertest
├── docs/api/                  # Contrats d'API par sprint + README final
├── Dockerfile                # Conteneurisation (sprint 4)
├── docker-compose.yml        # API + MongoDB
├── .env.example
├── eslint.config.js
└── jest.config.js
```

## Installation

```bash
cd back-end
cp .env.example .env       # puis éditer .env (MONGODB_URI, JWT_SECRET, FRONTEND_URL)
npm install
```

## Données de départ

```bash
npm run seed          # utilisateurs uniquement (admin, chef, 2 employés)
# ou
npm run seed:demo     # utilisateurs + projets + tâches (jeu de démonstration complet)
```

Comptes : voir `docs/api/README.md`.

## Lancement

```bash
npm run dev     # développement (redémarrage auto)
# ou
npm start       # production
```

L'API écoute sur le port **4000** (variable `PORT`). Le front-end Next.js tourne sur le port **3000`.

## Tests

```bash
npm test        # Jest + Supertest (base MongoDB en mémoire)
```

## Linter

```bash
npm run lint
```

## Documentation API

- `docs/api/README.md` — **documentation finale** : tous les endpoints, matrice des droits, codes d'erreur, règles métier.
- `docs/api/sprint-0.md` — contrat détaillé du sprint 0 (fondations, authentification, utilisateurs).
- `docs/api/sprint-1.md` — contrat détaillé du sprint 1 (gestion des projets).
- `docs/api/sprint-2.md` — contrat détaillé du sprint 2 (gestion des tâches, affectation, règles de suppression).
- `docs/api/sprint-3.md` — contrat détaillé du sprint 3 (recherche, filtrage, tri, statut des projets).
- `docs/api/sprint-4.md` — contrat détaillé du sprint 4 (tableau de bord, sécurité, finalisation).

## Docker

```bash
docker compose up --build   # API sur http://localhost:4000 + MongoDB sur localhost:27017
```

Variables surchargeables : `JWT_SECRET`, `FRONTEND_URL`.

## Variables d'environnement

| Variable | Description |
|----------|-------------|
| `PORT` | Port d'écoute (4000) |
| `MONGODB_URI` | URI MongoDB |
| `JWT_SECRET` | Secret JWT (obligatoire en production) |
| `JWT_EXPIRES_IN` | Durée de validité du jeton (`8h`) |
| `FRONTEND_URL` | Origine autorisée par CORS (port 3000) |
| `NODE_ENV` | `development` / `production` |

## Avancement

- **Sprint 0 ✅** — Fondations, authentification, utilisateurs, employés.
- **Sprint 1 ✅** — Gestion des projets (CRUD, unicité du nom insensible à la casse, visibilité par rôle, statut non modifiable).
- **Sprint 2 ✅** — Gestion des tâches, affectation, statut/priorité, règles de suppression (projet/employé), visibilité des projets pour les employés.
- **Sprint 3 ✅** — Recherche, filtrage, tri et pagination des tâches ; statut du projet calculé automatiquement ; avancement des projets.
- **Sprint 4 ✅** — Tableau de bord (statistiques), sécurité (helmet, rate-limit, CORS, index), données de démonstration, Docker, documentation finale, tests E2E.

## Sécurité (sprint 4)

- `helmet` (en-têtes HTTP), CORS strict (`FRONTEND_URL`), rate limiting sur `/api/auth/login` (5/15 min), taille des requêtes limitée (1 Mo), mots de passe hachés (bcrypt), JWT (8 h), index MongoDB.
