"use client";

import { useCallback, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { TaskListQuery, TaskPriorite, TaskStatut } from "@/types";

/**
 * Gère les filtres/tri/pagination des tâches synchronisés avec l'URL
 * (useSearchParams), pour pouvoir partager ou recharger la vue.
 *
 * Lecture : les paramètres sont lus depuis l'URL.
 * Écriture : `update` remplace un paramètre et remet la page à 1 ;
 * `reset` supprime tous les filtres.
 */
export function useTaskFilters() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const query = useMemo<TaskListQuery>(() => {
    const q: TaskListQuery = {};
    const search = searchParams.get("search");
    if (search) q.search = search;
    const projectId = searchParams.get("projectId");
    if (projectId) q.projectId = projectId;
    const employeId = searchParams.get("employeId");
    if (employeId) q.employeId = employeId;
    const statut = searchParams.get("statut");
    if (statut) q.statut = statut as TaskStatut;
    const priorite = searchParams.get("priorite");
    if (priorite) q.priorite = priorite as TaskPriorite;
    const dateLimiteAvant = searchParams.get("dateLimiteAvant");
    if (dateLimiteAvant) q.dateLimiteAvant = dateLimiteAvant;
    const dateLimiteApres = searchParams.get("dateLimiteApres");
    if (dateLimiteApres) q.dateLimiteApres = dateLimiteApres;
    const sort = searchParams.get("sort");
    if (sort) q.sort = sort as TaskListQuery["sort"];
    const order = searchParams.get("order");
    if (order) q.order = order as "asc" | "desc";
    const page = searchParams.get("page");
    if (page) q.page = Math.max(1, parseInt(page, 10) || 1);
    const limit = searchParams.get("limit");
    if (limit) q.limit = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    return q;
  }, [searchParams]);

  /**
   * Met à jour un ou plusieurs paramètres dans l'URL.
   * Passer `undefined` ou "" supprime le paramètre.
   * Mettre à jour un filtre remet la page à 1 (sauf si on modifie `page`).
   */
  const update = useCallback(
    (patch: Partial<TaskListQuery>) => {
      const params = new URLSearchParams(searchParams.toString());
      const resetsPage = Object.keys(patch).some((k) => k !== "page" && k !== "limit");
      for (const [key, value] of Object.entries(patch)) {
        if (value === undefined || value === null || value === "") {
          params.delete(key);
        } else {
          params.set(key, String(value));
        }
      }
      if (resetsPage) params.delete("page");
      const qs = params.toString();
      router.push(qs ? `?${qs}` : "?");
    },
    [router, searchParams],
  );

  /** Réinitialise tous les filtres (garde juste l'URL de base). */
  const reset = useCallback(() => {
    router.push("?");
  }, [router]);

  /** Indique si au moins un filtre (hors pagination/tri) est actif. */
  const hasActiveFilters = useMemo(() => {
    return !!(
      query.search ||
      query.projectId ||
      query.employeId ||
      query.statut ||
      query.priorite ||
      query.dateLimiteAvant ||
      query.dateLimiteApres
    );
  }, [query]);

  return { query, update, reset, hasActiveFilters };
}
