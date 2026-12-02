"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useTaskFilters } from "@/hooks/use-task-filters";
import { listMyTasks, updateTaskStatus } from "@/api/tasks";
import { listProjects } from "@/api/projects";
import type { ApiError, Project, TaskPageResponse, TaskStatut } from "@/types";
import { useToast } from "@/hooks/use-toast";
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
import { Button } from "@/components/ui/button";
import { TaskFilters } from "@/components/TaskFilters";
import { SortableHeader } from "@/components/SortableHeader";
import { TaskStatusBadge } from "@/components/TaskStatusBadge";
import { TaskPriorityBadge } from "@/components/TaskPriorityBadge";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { ListChecks, ChevronLeft, ChevronRight } from "lucide-react";

const TASK_STATUSES: TaskStatut[] = ["NON_COMMENCEE", "EN_COURS", "TERMINEE"];
const PAGE_SIZE = 10;

export default function MyTasksPage() {
  return (
    <Suspense fallback={<MyTasksLoading />}>
      <MyTasksContent />
    </Suspense>
  );
}

function MyTasksLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-32 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

function MyTasksContent() {
  const { query, update, reset, hasActiveFilters } = useTaskFilters();
  const { toast } = useToast();

  const [result, setResult] = useState<TaskPageResponse | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [statusLoading, setStatusLoading] = useState<Record<string, boolean>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const page = await listMyTasks({
        ...query,
        page: query.page ?? 1,
        limit: query.limit ?? PAGE_SIZE,
      });
      setResult(page);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    load();
  }, [load]);

  // Charge les projets pour afficher le nom et pour le filtre projet.
  useEffect(() => {
    listProjects()
      .then(setProjects)
      .catch(() => {});
  }, []);

  async function handleStatusChange(taskId: string, titre: string, statut: TaskStatut) {
    setStatusLoading((prev) => ({ ...prev, [taskId]: true }));
    try {
      const updated = await updateTaskStatus(taskId, { statut });
      setResult((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          data: prev.data.map((t) => (t.id === updated.id ? updated : t)),
        };
      });
      toast({
        title: "Statut mis à jour",
        description: `« ${titre} » → ${taskStatusLabel(updated.statut)}.`,
      });
    } catch (err) {
      toast({
        title: "Erreur",
        description: (err as ApiError).message,
        variant: "destructive",
      });
    } finally {
      setStatusLoading((prev) => ({ ...prev, [taskId]: false }));
    }
  }

  const tasks = result?.data ?? [];
  const total = result?.total ?? 0;
  const page = result?.page ?? 1;
  const limit = result?.limit ?? PAGE_SIZE;
  const totalPages = Math.max(1, Math.ceil(total / limit));

  const projectName = (id: string) =>
    projects.find((p) => p.id === id)?.nom ?? "Projet inconnu";

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Mes tâches</h1>
        <p className="text-sm text-muted-foreground">
          Vos tâches assignées. Vous pouvez modifier le statut de vos tâches.
        </p>
      </div>

      <TaskFilters
        query={query}
        onUpdate={update}
        onReset={reset}
        hasActiveFilters={hasActiveFilters}
        projects={projects}
        showEmployeFilter={false}
      />

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Tâches assignées</CardTitle>
          <CardDescription>
            {loading ? "Chargement…" : `${total} tâche${total > 1 ? "s" : ""}`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : error ? (
            <ErrorState error={error} onRetry={load} />
          ) : tasks.length === 0 ? (
            <EmptyState
              title="Aucune tâche"
              message={
                hasActiveFilters
                  ? "Aucune tâche ne correspond à vos critères de recherche."
                  : "Vous n'avez aucune tâche assignée pour le moment."
              }
              icon={<ListChecks className="h-6 w-6" aria-hidden="true" />}
            />
          ) : (
            <div className="overflow-x-auto rounded-md border border-border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>
                      <SortableHeader
                        label="Titre"
                        field="titre"
                        query={query}
                        onUpdate={update}
                      />
                    </TableHead>
                    <TableHead>Projet</TableHead>
                    <TableHead>
                      <SortableHeader
                        label="Statut"
                        field="statut"
                        query={query}
                        onUpdate={update}
                      />
                    </TableHead>
                    <TableHead>
                      <SortableHeader
                        label="Priorité"
                        field="priorite"
                        query={query}
                        onUpdate={update}
                      />
                    </TableHead>
                    <TableHead>
                      <SortableHeader
                        label="Date limite"
                        field="dateLimite"
                        query={query}
                        onUpdate={update}
                      />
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
                          disabled={!!statusLoading[t.id]}
                          onValueChange={(v) =>
                            handleStatusChange(t.id, t.titre, v as TaskStatut)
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
                      <TableCell>
                        <TaskPriorityBadge priority={t.priorite} />
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {formatDate(t.dateLimite)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {/* Pagination */}
          {!loading && !error && total > 0 ? (
            <div className="flex items-center justify-between gap-4 pt-4">
              <p className="text-sm text-muted-foreground">
                Page {page} sur {totalPages} — {total} tâche{total > 1 ? "s" : ""}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => update({ page: page - 1 })}
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  Précédent
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => update({ page: page + 1 })}
                >
                  Suivant
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
