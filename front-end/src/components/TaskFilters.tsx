"use client";

import { useEffect, useState } from "react";
import { useDebounce } from "@/hooks/use-debounce";
import type { Project, TaskListQuery, TaskPriorite, TaskStatut, User } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Search, X, Filter } from "lucide-react";

const ALL = "__all__";

/**
 * Panneau de filtres pour la liste des tâches.
 * - Recherche par titre (avec debounce) synchronisée avec l'URL.
 * - Filtres combinables : projet, employé, statut, priorité, dates limite.
 * - Bouton de réinitialisation.
 *
 * `onUpdate` met à jour un paramètre de l'URL ; `onReset` les efface tous.
 * `showEmployeFilter` masque le filtre employé sur « Mes tâches ».
 */
export function TaskFilters({
  query,
  onUpdate,
  onReset,
  hasActiveFilters,
  projects = [],
  employees = [],
  showEmployeFilter = true,
}: {
  query: TaskListQuery;
  onUpdate: (patch: Partial<TaskListQuery>) => void;
  onReset: () => void;
  hasActiveFilters: boolean;
  projects?: Project[];
  employees?: User[];
  showEmployeFilter?: boolean;
}) {
  return (
    <div className="space-y-4 rounded-lg border border-border bg-card p-4">
      <div className="flex items-center gap-2">
        <Filter className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
        <span className="text-sm font-medium">Filtres</span>
        {hasActiveFilters ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="ml-auto"
            onClick={onReset}
          >
            <X className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
            Réinitialiser
          </Button>
        ) : null}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="sm:col-span-2 lg:col-span-3">
          <DebouncedSearch
            value={query.search ?? ""}
            onChange={(v) => onUpdate({ search: v || undefined })}
          />
        </div>

        <FilterSelect
          id="filter-project"
          label="Projet"
          placeholder="Tous les projets"
          value={query.projectId}
          options={projects.map((p) => ({ value: p.id, label: p.nom }))}
          onChange={(v) => onUpdate({ projectId: v || undefined })}
        />

        {showEmployeFilter ? (
          <FilterSelect
            id="filter-employe"
            label="Employé"
            placeholder="Tous les employés"
            value={query.employeId}
            options={employees.map((e) => ({
              value: e.id,
              label: `${e.prenom} ${e.nom}`,
            }))}
            onChange={(v) => onUpdate({ employeId: v || undefined })}
          />
        ) : null}

        <FilterSelect
          id="filter-statut"
          label="Statut"
          placeholder="Tous les statuts"
          value={query.statut}
          options={[
            { value: "NON_COMMENCEE", label: "Non commencée" },
            { value: "EN_COURS", label: "En cours" },
            { value: "TERMINEE", label: "Terminée" },
          ]}
          onChange={(v) =>
            onUpdate({ statut: (v || undefined) as TaskStatut | undefined })
          }
        />

        <FilterSelect
          id="filter-priorite"
          label="Priorité"
          placeholder="Toutes les priorités"
          value={query.priorite}
          options={[
            { value: "FAIBLE", label: "Faible" },
            { value: "MOYENNE", label: "Moyenne" },
            { value: "HAUTE", label: "Haute" },
          ]}
          onChange={(v) =>
            onUpdate({ priorite: (v || undefined) as TaskPriorite | undefined })
          }
        />

        <div className="space-y-1.5">
          <Label htmlFor="filter-apres" className="text-xs">
            Date limite à partir du
          </Label>
          <Input
            id="filter-apres"
            type="date"
            value={query.dateLimiteApres ?? ""}
            onChange={(e) =>
              onUpdate({ dateLimiteApres: e.target.value || undefined })
            }
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="filter-avant" className="text-xs">
            Date limite jusqu'au
          </Label>
          <Input
            id="filter-avant"
            type="date"
            value={query.dateLimiteAvant ?? ""}
            onChange={(e) =>
              onUpdate({ dateLimiteAvant: e.target.value || undefined })
            }
          />
        </div>
      </div>
    </div>
  );
}

/** Champ de recherche par titre avec debounce (400 ms). */
function DebouncedSearch({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const [input, setInput] = useState(value);
  const debounced = useDebounce(input, 400);

  // Synchronise le champ si la valeur externe change (ex: réinitialisation).
  useEffect(() => {
    setInput(value);
  }, [value]);

  // Notifie le parent quand la valeur débouncée change.
  useEffect(() => {
    if (debounced !== value) {
      onChange(debounced);
    }
  }, [debounced, value, onChange]);

  return (
    <div className="space-y-1.5">
      <Label htmlFor="search" className="text-xs">
        Recherche par titre
      </Label>
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          id="search"
          placeholder="Rechercher un titre…"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className="pl-9"
        />
      </div>
    </div>
  );
}

/** Select de filtre générique avec option "tous". */
function FilterSelect({
  id,
  label,
  placeholder,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  placeholder: string;
  value?: string;
  options: Array<{ value: string; label: string }>;
  onChange: (v: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-xs">
        {label}
      </Label>
      <Select
        value={value ?? ALL}
        onValueChange={(v) => onChange(v === ALL ? "" : v)}
      >
        <SelectTrigger id={id} className="w-full">
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>{placeholder}</SelectItem>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
