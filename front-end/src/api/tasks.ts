import { apiClient } from "./client";
import type {
  AssignTaskPayload,
  CreateTaskPayload,
  Task,
  TaskListQuery,
  TaskListResponse,
  TaskPageResponse,
  TaskResponse,
  UpdateTaskPayload,
  UpdateTaskPriorityPayload,
  UpdateTaskStatusPayload,
} from "@/types";

/**
 * Construit les paramètres de requête URL à partir d'un TaskListQuery,
 * en omettant les valeurs vides/non définies.
 */
function toParams(query: TaskListQuery): Record<string, string> {
  const params: Record<string, string> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    params[key] = String(value);
  }
  return params;
}

/**
 * GET /api/tasks — Liste paginée, filtrable et triable des tâches (Sprint 3).
 * La visibilité par rôle s'applique (ADMIN = toutes, CHEF_PROJET = ses projets,
 * EMPLOYE = ses tâches assignées).
 */
export async function listTasks(
  query: TaskListQuery = {},
): Promise<TaskPageResponse> {
  const { data } = await apiClient.get<TaskPageResponse>("/tasks", {
    params: toParams(query),
  });
  return data;
}

/**
 * GET /api/tasks/mine — Tâches de l'utilisateur connecté (Sprint 3 : paginé).
 * Accepte les mêmes filtres/tri/pagination que GET /api/tasks.
 */
export async function listMyTasks(
  query: TaskListQuery = {},
): Promise<TaskPageResponse> {
  const { data } = await apiClient.get<TaskPageResponse>("/tasks/mine", {
    params: toParams(query),
  });
  return data;
}

/**
 * GET /api/projects/:projectId/tasks — Liste les tâches d'un projet
 * selon la visibilité (ADMIN/chef propriétaire : toutes ; EMPLOYE : les siennes).
 */
export async function listProjectTasks(projectId: string): Promise<Task[]> {
  const { data } = await apiClient.get<TaskListResponse>(
    `/projects/${projectId}/tasks`,
  );
  return data.data;
}

/**
 * GET /api/tasks/:id — Renvoie une tâche par son identifiant.
 */
export async function getTask(id: string): Promise<Task> {
  const { data } = await apiClient.get<TaskResponse>(`/tasks/${id}`);
  return data.task;
}

/**
 * POST /api/projects/:projectId/tasks — Crée une tâche dans un projet.
 * Réservé au chef de projet propriétaire. Le statut est forcé à NON_COMMENCEE
 * et la tâche est créée non affectée.
 */
export async function createTask(
  projectId: string,
  payload: CreateTaskPayload,
): Promise<Task> {
  const { data } = await apiClient.post<TaskResponse>(
    `/projects/${projectId}/tasks`,
    payload,
  );
  return data.task;
}

/**
 * PUT /api/tasks/:id — Modifie une tâche (titre, description, priorité, date limite).
 * Réservé au chef de projet propriétaire. Le statut et l'employé ne se modifient pas ici.
 */
export async function updateTask(
  id: string,
  payload: UpdateTaskPayload,
): Promise<Task> {
  const { data } = await apiClient.put<TaskResponse>(`/tasks/${id}`, payload);
  return data.task;
}

/**
 * DELETE /api/tasks/:id — Supprime une tâche.
 * Réservé au chef de projet propriétaire.
 */
export async function deleteTask(id: string): Promise<void> {
  await apiClient.delete(`/tasks/${id}`);
}

/**
 * PATCH /api/tasks/:id/assign — Affecte (ou désaffecte avec null) une tâche à un employé.
 * Réservé au chef de projet propriétaire.
 */
export async function assignTask(
  id: string,
  payload: AssignTaskPayload,
): Promise<Task> {
  const { data } = await apiClient.patch<TaskResponse>(
    `/tasks/${id}/assign`,
    payload,
  );
  return data.task;
}

/**
 * PATCH /api/tasks/:id/status — Modifie le statut d'une tâche.
 * Réservé au chef de projet propriétaire OU à l'employé assigné.
 */
export async function updateTaskStatus(
  id: string,
  payload: UpdateTaskStatusPayload,
): Promise<Task> {
  const { data } = await apiClient.patch<TaskResponse>(
    `/tasks/${id}/status`,
    payload,
  );
  return data.task;
}

/**
 * PATCH /api/tasks/:id/priority — Modifie la priorité d'une tâche.
 * Réservé au chef de projet propriétaire.
 */
export async function updateTaskPriority(
  id: string,
  payload: UpdateTaskPriorityPayload,
): Promise<Task> {
  const { data } = await apiClient.patch<TaskResponse>(
    `/tasks/${id}/priority`,
    payload,
  );
  return data.task;
}
