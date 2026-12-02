"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useTaskFilters } from "@/hooks/use-task-filters";
import { listTasks } from "@/api/tasks";
import { listProjects } from "@/api/projects";
import { listEmployees } from "@/api/employees";
import type { Project, Task, TaskPageResponse, User } from "@/types";
import { useAuth } from "@/context/AuthContext";
import { formatDate } from "@/lib/format";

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
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { TaskFilters } from "@/components/TaskFilters";
import { SortableHeader } from "@/components/SortableHeader";
import { TaskStatusBadge } from "@/components/TaskStatusBadge";
import { TaskPriorityBadge } from "@/components/TaskPriorityBadge";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { ListChecks, ChevronLeft, ChevronRight } from "lucide-react";

const PAGE_SIZE = 10;

export default function TasksPage() {
  return (
    <Suspense fallback={<TasksLoading />}>
      <TasksContent />
    </Suspense>
  );
}

function TasksLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-32 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

function TasksContent() {
  const { user } = useAuth();
  const { query, update, reset, hasActiveFilters } = useTaskFilters();

  const [result, setResult] = useState<TaskPageResponse | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [employees, setEmployees] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const showEmployeFilter = user?.role === "ADMIN";

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const page = await listTasks({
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

  // Charge les tâches à chaque changement de filtre/tri/page.
  useEffect(() => {
    load();
  }, [load]);

  // Charge les projets et employés pour les filtres (une seule fois).
  useEffect(() => {
    async function loadFilters() {
      try {
        const [projs, emps] = await Promise.all([
          listProjects(),
          showEmployeFilter ? listEmployees() : Promise.resolve([]),
        ]);
        setProjects(projs);
        setEmployees(emps);
      } catch {
        // Les filtres sont optionnels ; on ignore l'erreur silencieusement.
      }
    }
    loadFilters();
  }, [showEmployeFilter]);

  const tasks = result?.data ?? [];
  const total = result?.total ?? 0;
  const page = result?.page ?? 1;
  const limit = result?.limit ?? PAGE_SIZE;
  const totalPages = Math.max(1, Math.ceil(total / limit));

  const projectName = (id: string) =>
    projects.find((p) => p.id === id)?.nom ?? "—";
  const employeeName = (id: string | null) => {
    if (!id) return "Non affecté";
    return employees.find((e) => e.id === id)?.nom ?? "Employé inconnu";
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Tâches</h1>
        <p className="text-sm text-muted-foreground">
          {user?.role === "ADMIN"
            ? "Toutes les tâches de l'entreprise."
            : user?.role === "CHEF_PROJET"
              ? "Tâches de vos projets."
              : "Vos tâches assignées."}
        </p>
      </div>

      <TaskFilters
        query={query}
        onUpdate={update}
        onReset={reset}
        hasActiveFilters={hasActiveFilters}
        projects={projects}
        employees={employees}
        showEmployeFilter={showEmployeFilter}
      />

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Liste des tâches</CardTitle>
          <CardDescription>
            {loading ? "Chargement…" : `${total} tâche${total > 1 ? "s" : ""}`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-2">
              {Array.from({ length: 5 }).map((_, i) => (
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
                  : "Aucune tâche à afficher."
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
                    {showEmployeFilter ? (
                      <TableHead>Employé</TableHead>
                    ) : null}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tasks.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell className="font-medium">
                        <Link
                          href={`/projects/${t.projet}`}
                          className="text-primary hover:underline"
                        >
                          {t.titre}
                        </Link>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {projectName(t.projet)}
                      </TableCell>
                      <TableCell>
                        <TaskStatusBadge status={t.statut} />
                      </TableCell>
                      <TableCell>
                        <TaskPriorityBadge priority={t.priorite} />
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {formatDate(t.dateLimite)}
                      </TableCell>
                      {showEmployeFilter ? (
                        <TableCell className="text-sm text-muted-foreground">
                          {employeeName(t.employe)}
                        </TableCell>
                      ) : null}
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
