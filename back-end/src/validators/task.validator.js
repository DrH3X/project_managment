const { z } = require('zod');

const statusEnum = z.enum(['NON_COMMENCEE', 'EN_COURS', 'TERMINEE']);
const priorityEnum = z.enum(['FAIBLE', 'MOYENNE', 'HAUTE']);
const objectIdRegex = /^[0-9a-fA-F]{24}$/;

/**
 * Création d'une tâche : le statut est forcé à NON_COMMENCEE (absent du schéma),
 * l'employé n'est pas affecté à la création (via PATCH /assign).
 */
const createTaskBodySchema = z.object({
  titre: z.string().min(1, 'Le titre est requis').trim(),
  description: z.string().trim().default(''),
  priorite: priorityEnum.default('MOYENNE'),
  dateLimite: z.coerce.date(),
});

/**
 * Modification d'une tâche (PUT) : titre, description, priorité, date limite.
 * Le statut se modifie via PATCH /status, l'affectation via PATCH /assign.
 */
const updateTaskBodySchema = z
  .object({
    titre: z.string().min(1).trim().optional(),
    description: z.string().trim().optional(),
    priorite: priorityEnum.optional(),
    dateLimite: z.coerce.date().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Au moins un champ doit être fourni',
  });

/**
 * Affectation : employeId (chaîne ObjectId) ou null (désaffectation).
 */
const assignBodySchema = z.object({
  employeId: z.union([z.string().regex(objectIdRegex, 'Identifiant invalide'), z.null()]),
});

const statusBodySchema = z.object({
  statut: statusEnum,
});

const priorityBodySchema = z.object({
  priorite: priorityEnum,
});

const projectIdParamsSchema = z.object({
  projectId: z.string().regex(objectIdRegex, 'Identifiant projet invalide'),
});

/**
 * Filtres combinables de la liste des tâches (sprint 3).
 * Tous les champs sont optionnels. `search` est une recherche partielle,
 * insensible à la casse, sur le titre.
 */
const taskListQuerySchema = z.object({
  search: z.string().trim().optional(),
  projectId: z.string().regex(objectIdRegex, 'Identifiant projet invalide').optional(),
  employeId: z.string().regex(objectIdRegex, 'Identifiant employé invalide').optional(),
  statut: statusEnum.optional(),
  priorite: priorityEnum.optional(),
  dateLimiteAvant: z.coerce.date().optional(),
  dateLimiteApres: z.coerce.date().optional(),
  sort: z.enum(['titre', 'dateLimite', 'priorite', 'statut']).optional(),
  order: z.enum(['asc', 'desc']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

module.exports = {
  createTaskBodySchema,
  updateTaskBodySchema,
  assignBodySchema,
  statusBodySchema,
  priorityBodySchema,
  projectIdParamsSchema,
  taskListQuerySchema,
  statusEnum,
  priorityEnum,
};
