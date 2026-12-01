"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { listMyTasks } from "@/api/tasks";
import { listProjects } from "@/api/projects";
import type { ApiError, Project, Task, TaskStatut } from "@/types";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/context/AuthContext";
import { formatDate, taskStatusLabel } from "@/lib/format";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import { TaskStatusBadge } from "@/components/TaskStatusBadge";
import { TaskPriorityBadge } from "@/components/TaskPriorityBadge";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { updateTaskStatus } from "@/api/tasks";
import { ListChecks } from "lucide-react";

const TASK_STATUSES: TaskStatut[] = ["NON_COMMENCEE", "EN_COURS", "TERMINEE"];

/**
 * Page « Mes tâches » — réservée à l'EMPLOYE.
 * Liste ses tâches assignées (avec le nom du projet) et ne permet qu'un seul
 * changement : celui du statut (PATCH /api/tasks/:id/status).
 */
export default function MyTasksPage() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Map<string, Project>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [actionLoading, setActionLoading] = useState<Record<string, boolean>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [taskList, projectList] = await Promise.all([
        listMyTasks(),
        listProjects(),
      ]);
      setTasks(taskList);
      const map = new Map<string, Project>();
      for (const p of projectList) map.set(p.id, p);
      setProjects(map);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleStatusChange(task: Task, statut: TaskStatut) {
    if (statut === task.statut) return;
    setActionLoading((prev) => ({ ...prev, [task.id]: true }));
    try {
      const updated = await updateTaskStatus(task.id, { statut });
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      toast({
        title: "Statut mis à jour",
        description: `« ${updated.titre} » → ${taskStatusLabel(updated.statut)}.`,
      });
    } catch (err) {
      toast({
        title: "Erreur",
        description: (err as ApiError).message,
        variant: "destructive",
      });
    } finally {
      setActionLoading((prev) => ({ ...prev, [task.id]: false }));
    }
  }

  const projectName = (id: string): string =>
    projects.get(id)?.nom ?? "Projet inconnu";

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Mes tâches</h1>
        <p className="text-sm text-muted-foreground">
          {user
            ? `Tâches assignées à ${user.prenom} ${user.nom}. Vous pouvez modifier le statut de vos tâches.`
            : "Vos tâches assignées."}
        </p>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Tâches assignées</CardTitle>
          <CardDescription>
            {loading ? "Chargement…" : `${tasks.length} tâche${tasks.length > 1 ? "s" : ""}`}
          </CardDescription>
        </CardHeader>
        <CardContent>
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
              message="Vous n'avez aucune tâche assignée pour le moment."
              icon={<ListChecks className="h-6 w-6" aria-hidden="true" />}
            />
          ) : (
            <div className="overflow-x-auto rounded-md border border-border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Titre</TableHead>
                    <TableHead>Projet</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead className="hidden md:table-cell">
                      Priorité
                    </TableHead>
                    <TableHead className="hidden md:table-cell">
                      Date limite
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tasks.map((t) => (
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
                      <TableCell className="text-sm">
                        <Link
                          href={`/projects/${t.projet}`}
                          className="text-primary hover:underline"
                        >
                          {projectName(t.projet)}
                        </Link>
                      </TableCell>
                      <TableCell>
                        {/* Seul changement possible pour l'employé : le statut. */}
                        <Select
                          value={t.statut}
                          disabled={!!actionLoading[t.id]}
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
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        <TaskPriorityBadge priority={t.priorite} />
                      </TableCell>
                      <TableCell className="hidden text-sm text-muted-foreground md:table-cell">
                        {formatDate(t.dateLimite)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
