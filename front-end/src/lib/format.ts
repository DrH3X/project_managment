import type { ProjectStatus, Role, TaskPriorite, TaskStatut } from "@/types";

/** Libellés français des rôles. */
export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: "Administrateur",
  CHEF_PROJET: "Chef de projet",
  EMPLOYE: "Employé",
};

/** Libellés français des statuts de projet. */
export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  NON_COMMENCE: "Non commencé",
  EN_COURS: "En cours",
  TERMINE: "Terminé",
};

/** Renvoie le libellé français d'un statut de projet. */
export function projectStatusLabel(status: ProjectStatus): string {
  return PROJECT_STATUS_LABELS[status] ?? status;
}

/** Libellés français des statuts de tâche. */
export const TASK_STATUS_LABELS: Record<TaskStatut, string> = {
  NON_COMMENCEE: "Non commencée",
  EN_COURS: "En cours",
  TERMINEE: "Terminée",
};

/** Renvoie le libellé français d'un statut de tâche. */
export function taskStatusLabel(status: TaskStatut): string {
  return TASK_STATUS_LABELS[status] ?? status;
}

/** Libellés français des priorités de tâche. */
export const TASK_PRIORITY_LABELS: Record<TaskPriorite, string> = {
  FAIBLE: "Faible",
  MOYENNE: "Moyenne",
  HAUTE: "Haute",
};

/** Renvoie le libellé français d'une priorité de tâche. */
export function taskPriorityLabel(priority: TaskPriorite): string {
  return TASK_PRIORITY_LABELS[priority] ?? priority;
}

/** Renvoie le libellé français d'un rôle. */
export function roleLabel(role: Role): string {
  return ROLE_LABELS[role] ?? role;
}

/** Formate une date ISO en chaîne française lisible (jj/mm/aaaa hh:mm). */
export function formatDateTime(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Formate une date ISO en chaîne française courte (jj/mm/aaaa). */
export function formatDate(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

/**
 * Extrait un message d'erreur lisible d'une erreur inconnue.
 * Gère ApiError (erreur API normalisée) et Error standard.
 */
export function getErrorMessage(error: unknown): string {
  if (error && typeof error === "object" && "message" in error) {
    const msg = (error as { message: unknown }).message;
    if (typeof msg === "string" && msg.length > 0) return msg;
  }
  return "Une erreur inattendue est survenue.";
}

/**
 * Extrait les erreurs de validation par champ depuis une erreur API.
 * Renvoie une map { champ: message } quand details contient des objets
 * avec un champ `field`. Utilisé pour afficher les erreurs sous chaque champ.
 */
export function getFieldErrors(
  error: unknown,
): Record<string, string> {
  if (
    error &&
    typeof error === "object" &&
    "details" in error &&
    Array.isArray((error as { details?: unknown }).details)
  ) {
    const details = (error as { details: Array<{ field?: string; message?: string } | string> }).details;
    const map: Record<string, string> = {};
    for (const item of details) {
      if (typeof item === "object" && item.field && item.message) {
        map[item.field] = item.message;
      }
    }
    return map;
  }
  return {};
}
