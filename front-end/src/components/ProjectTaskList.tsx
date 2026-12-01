"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { listProjectTasks, deleteTask, assignTask, updateTaskStatus, updateTaskPriority } from "@/api/tasks";
import { listEmployees } from "@/api/employees";
import type { ApiError, Project, Task, TaskPriorite, TaskStatut, User } from "@/types";
import { useToast } from "@/hooks/use-toast";
import { formatDate, taskStatusLabel, taskPriorityLabel } from "@/lib/format";

import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { TaskStatusBadge } from "@/components/TaskStatusBadge";
import { TaskPriorityBadge } from "@/components/TaskPriorityBadge";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { Plus, Pencil, Trash2, ListChecks } from "lucide-react";

const TASK_STATUSES: TaskStatut[] = ["NON_COMMENCEE", "EN_COURS", "TERMINEE"];
const TASK_PRIORITIES: TaskPriorite[] = ["FAIBLE", "MOYENNE", "HAUTE"];

/**
 * Liste des tâches d'un projet, affichée dans la page de détail du projet.
 *
 * Actions selon le rôle :
 * - CHEF_PROJET propriétaire : créer, modifier, supprimer, affecter/retirer
 *   l'employé, changer le statut, changer la priorité.
 * - EMPLOYE : voit seulement ses tâches assignées et ne peut changer que le
 *   statut.
 * - ADMIN : consultation seule (lecture).
 */
export function ProjectTaskList({
  project,
  user,
}: {
  project: Project;
  user: User;
}) {
  const { toast } = useToast();
  const router = useRouter();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [employees, setEmployees] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [toDelete, setToDelete] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState(false);
  // Map taskId -> loading pour les actions inline (statut, priorité, affectation).
  const [actionLoading, setActionLoading] = useState<Record<string, boolean>>({});

  const isOwner = user.id === project.chefProjet;
  const isAdmin = user.role === "ADMIN";
  const isEmployee = user.role === "EMPLOYE";

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [taskList, empList] = await Promise.all([
        listProjectTasks(project.id),
        // Seul le chef propriétaire a besoin de la liste des employés pour
        // l'affectation. L'employé n'a pas accès à cet endpoint de toute façon.
        isOwner ? listEmployees() : Promise.resolve([]),
      ]);
      setTasks(taskList);
      setEmployees(empList);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [project.id, isOwner]);

  useEffect(() => {
    load();
  }, [load]);

  function setAction(taskId: string, loading: boolean) {
    setActionLoading((prev) => ({ ...prev, [taskId]: loading }));
  }

  // PATCH /api/tasks/:id/status — chef propriétaire OU employé assigné.
  async function handleStatusChange(task: Task, statut: TaskStatut) {
    if (statut === task.statut) return;
    setAction(task.id, true);
    try {
      const updated = await updateTaskStatus(task.id, { statut });
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      toast({ title: "Statut mis à jour", description: `« ${updated.titre} » → ${taskStatusLabel(updated.statut)}.` });
    } catch (err) {
      toast({ title: "Erreur", description: (err as ApiError).message, variant: "destructive" });
    } finally {
      setAction(task.id, false);
    }
  }

  // PATCH /api/tasks/:id/priority — chef propriétaire seulement.
  async function handlePriorityChange(task: Task, priorite: TaskPriorite) {
    if (priorite === task.priorite) return;
    setAction(task.id, true);
    try {
      const updated = await updateTaskPriority(task.id, { priorite });
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      toast({ title: "Priorité mise à jour", description: `« ${updated.titre} » → ${taskPriorityLabel(updated.priorite)}.` });
    } catch (err) {
      toast({ title: "Erreur", description: (err as ApiError).message, variant: "destructive" });
    } finally {
      setAction(task.id, false);
    }
  }

  // PATCH /api/tasks/:id/assign — chef propriétaire seulement.
  async function handleAssignChange(task: Task, employeId: string) {
    setAction(task.id, true);
    // "__none__" → null (désaffectation). On utilise un sentinel car Radix
    // Select n'accepte pas de valeur vide pour un SelectItem.
    const payload = employeId === "__none__" ? null : employeId;
    try {
      const updated = await assignTask(task.id, { employeId: payload });
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      toast({
        title: updated.employe ? "Tâche affectée" : "Tâche désaffectée",
        description: `« ${updated.titre} ».`,
      });
    } catch (err) {
      const e = err as ApiError;
      const desc =
        e.code === "EMPLOYEE_NOT_FOUND"
          ? "Aucun employé ne correspond à cet identifiant."
          : e.code === "USER_NOT_EMPLOYEE"
            ? "Cet utilisateur n'est pas un employé."
            : e.message;
      toast({ title: "Affectation impossible", description: desc, variant: "destructive" });
    } finally {
      setAction(task.id, false);
    }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await deleteTask(toDelete.id);
      setTasks((prev) => prev.filter((t) => t.id !== toDelete.id));
      toast({ title: "Tâche supprimée", description: `« ${toDelete.titre} » a été supprimée.` });
      setToDelete(null);
    } catch (err) {
      toast({ title: "Suppression impossible", description: (err as ApiError).message, variant: "destructive" });
    } finally {
      setDeleting(false);
    }
  }

  const employeeName = (id: string | null): string => {
    if (!id) return "Non affecté";
    const emp = employees.find((e) => e.id === id);
    return emp ? `${emp.prenom} ${emp.nom}` : "Employé inconnu";
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold">Tâches du projet</h2>
          <p className="text-sm text-muted-foreground">
            {loading
              ? "Chargement…"
              : `${tasks.length} tâche${tasks.length > 1 ? "s" : ""}`}
          </p>
        </div>
        {isOwner ? (
          <Button
            onClick={() => router.push(`/projects/${project.id}/tasks/new`)}
            size="sm"
          >
            <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
            Créer une tâche
          </Button>
        ) : null}
      </div>

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : error ? (
        <ErrorState error={error} onRetry={load} />
      ) : tasks.length === 0 ? (
        <EmptyState
          title="Aucune tâche"
          message={
            isOwner
              ? "Ce projet ne contient encore aucune tâche. Créez-en une pour commencer le suivi."
              : isEmployee
                ? "Vous n'avez aucune tâche assignée dans ce projet."
                : "Ce projet ne contient aucune tâche."
          }
          icon={<ListChecks className="h-6 w-6" aria-hidden="true" />}
          action={
            isOwner ? (
              <Button
                onClick={() => router.push(`/projects/${project.id}/tasks/new`)}
                size="sm"
              >
                <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
                Créer une tâche
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-md border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Titre</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead>Priorité</TableHead>
                <TableHead className="hidden md:table-cell">
                  Date limite
                </TableHead>
                <TableHead>Employé</TableHead>
                {isOwner ? (
                  <TableHead className="text-right">Actions</TableHead>
                ) : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {tasks.map((t) => {
                const loading = !!actionLoading[t.id];
                return (
                  <TableRow key={t.id}>
                    <TableCell className="font-medium">
                      <div>
                        <p>{t.titre}</p>
                        {t.description ? (
                          <p className="line-clamp-1 text-xs text-muted-foreground">
                            {t.description}
                          </p>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell>
                      {/* Statut : modifiable par le chef propriétaire ou l'employé assigné. */}
                      {isOwner ||
                      (isEmployee && t.employe === user.id) ? (
                        <Select
                          value={t.statut}
                          disabled={loading}
                          onValueChange={(v) =>
                            handleStatusChange(t, v as TaskStatut)
                          }
                        >
                          <SelectTrigger
                            className="h-8 w-36"
                            aria-label={`Statut de la tâche ${t.titre}`}
                          >
                            <SelectValue>
                              <TaskStatusBadge status={t.statut} />
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            {TASK_STATUSES.map((s) => (
                              <SelectItem key={s} value={s}>
                                {taskStatusLabel(s)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <TaskStatusBadge status={t.statut} />
                      )}
                    </TableCell>
                    <TableCell>
                      {/* Priorité : modifiable par le chef propriétaire seulement. */}
                      {isOwner ? (
                        <Select
                          value={t.priorite}
                          disabled={loading}
                          onValueChange={(v) =>
                            handlePriorityChange(t, v as TaskPriorite)
                          }
                        >
                          <SelectTrigger
                            className="h-8 w-32"
                            aria-label={`Priorité de la tâche ${t.titre}`}
                          >
                            <SelectValue>
                              <TaskPriorityBadge priority={t.priorite} />
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            {TASK_PRIORITIES.map((p) => (
                              <SelectItem key={p} value={p}>
                                {taskPriorityLabel(p)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <TaskPriorityBadge priority={t.priorite} />
                      )}
                    </TableCell>
                    <TableCell className="hidden text-sm text-muted-foreground md:table-cell">
                      {formatDate(t.dateLimite)}
                    </TableCell>
                    <TableCell>
                      {/* Employé : affectation modifiable par le chef propriétaire seulement. */}
                      {isOwner ? (
                        <Select
                          value={t.employe ?? "__none__"}
                          disabled={loading}
                          onValueChange={(v) => handleAssignChange(t, v)}
                        >
                          <SelectTrigger
                            className="h-8 w-40"
                            aria-label={`Employé assigné à la tâche ${t.titre}`}
                          >
                            <SelectValue placeholder="Non affecté">
                              {t.employe
                                ? employeeName(t.employe)
                                : "Non affecté"}
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__none__">Non affecté</SelectItem>
                            {employees.map((e) => (
                              <SelectItem key={e.id} value={e.id}>
                                {e.prenom} {e.nom}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <span className="text-sm text-muted-foreground">
                          {t.employe ? employeeName(t.employe) : "Non affecté"}
                        </span>
                      )}
                    </TableCell>
                    {isOwner ? (
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            asChild
                            variant="ghost"
                            size="icon"
                            aria-label={`Modifier la tâche ${t.titre}`}
                          >
                            <Link
                              href={`/projects/${project.id}/tasks/${t.id}/edit`}
                            >
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                            </Link>
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Supprimer la tâche ${t.titre}`}
                            onClick={() => setToDelete(t)}
                            disabled={loading}
                          >
                            <Trash2
                              className="h-4 w-4 text-destructive"
                              aria-hidden="true"
                            />
                          </Button>
                        </div>
                      </TableCell>
                    ) : null}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* L'ADMIN ne voit aucune action : message d'information. */}
      {isAdmin && tasks.length > 0 ? (
        <p className="text-xs text-muted-foreground">
          En tant qu'administrateur, vous consultez les tâches en lecture seule.
        </p>
      ) : null}

      <AlertDialog
        open={!!toDelete}
        onOpenChange={(open) => {
          if (!open) setToDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmer la suppression</AlertDialogTitle>
            <AlertDialogDescription>
              Êtes-vous sûr de vouloir supprimer la tâche{" "}
              <strong>« {toDelete?.titre} »</strong> ? Cette action est
              irréversible.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                confirmDelete();
              }}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? "Suppression…" : "Supprimer"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
