import { apiClient } from "./client";
import type {
  AssignTaskPayload,
  CreateTaskPayload,
  Task,
  TaskListResponse,
  TaskResponse,
  UpdateTaskPayload,
  UpdateTaskPriorityPayload,
  UpdateTaskStatusPayload,
} from "@/types";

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
 * GET /api/tasks/mine — Renvoie les tâches de l'utilisateur connecté.
 */
export async function listMyTasks(): Promise<Task[]> {
  const { data } = await apiClient.get<TaskListResponse>("/tasks/mine");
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
