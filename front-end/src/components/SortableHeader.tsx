"use client";

import { ArrowUp, ArrowDown, ChevronsUpDown } from "lucide-react";
import type { TaskListQuery } from "@/types";
import { cn } from "@/lib/utils";

/**
 * En-tête de colonne triable pour la table des tâches.
 * Au clic, bascule l'ordre (asc/desc) ou définit le tri.
 * L'état du tri est synchronisé avec l'URL via `onUpdate`.
 */
export function SortableHeader({
  label,
  field,
  query,
  onUpdate,
  className,
}: {
  label: string;
  field: NonNullable<TaskListQuery["sort"]>;
  query: TaskListQuery;
  onUpdate: (patch: Partial<TaskListQuery>) => void;
  className?: string;
}) {
  const isActive = query.sort === field;
  const isAsc = isActive && query.order === "asc";

  function handleClick() {
    if (!isActive) {
      // Premier clic : tri ascendant par ce champ.
      onUpdate({ sort: field, order: "asc" });
    } else if (isAsc) {
      // Second clic : tri descendant.
      onUpdate({ sort: field, order: "desc" });
    } else {
      // Troisième clic : retour au tri par défaut (on efface sort/order).
      onUpdate({ sort: undefined, order: undefined });
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className={cn(
        "inline-flex items-center gap-1 text-left font-medium transition-colors hover:text-foreground",
        isActive ? "text-foreground" : "text-muted-foreground",
        className,
      )}
      aria-label={`Trier par ${label}`}
    >
      {label}
      {isActive ? (
        isAsc ? (
          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
        )
      ) : (
        <ChevronsUpDown className="h-3.5 w-3.5 opacity-50" aria-hidden="true" />
      )}
    </button>
  );
}
