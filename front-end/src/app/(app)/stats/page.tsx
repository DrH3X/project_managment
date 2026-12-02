"use client";

import { useCallback, useEffect, useState } from "react";
import { getDashboardStats } from "@/api/dashboard";
import type { DashboardStatsResponse } from "@/types";
import { useAuth } from "@/context/AuthContext";
import { AuthGuard } from "@/components/AuthGuard";
import { ErrorState } from "@/components/ErrorState";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  FolderKanban,
  ListChecks,
  CheckCircle2,
  Loader2,
  Circle,
  AlertTriangle,
  FolderCheck,
} from "lucide-react";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";

const STATUT_COLORS: Record<string, string> = {
  NON_COMMENCEE: "#94a3b8", // slate-400
  EN_COURS: "#3b82f6", // blue-500
  TERMINEE: "#10b981", // emerald-500
};

const PRIORITE_COLORS: Record<string, string> = {
  FAIBLE: "#94a3b8", // slate-400
  MOYENNE: "#f59e0b", // amber-500
  HAUTE: "#ef4444", // red-500
};

export default function StatsPage() {
  return (
    <AuthGuard roles={["ADMIN"]}>
      <StatsContent />
    </AuthGuard>
  );
}

function StatsContent() {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStatsResponse["stats"] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const s = await getDashboardStats();
      setStats(s);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-6">
        <div>
          <Skeleton className="h-8 w-64" />
          <Skeleton className="mt-2 h-4 w-96" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 7 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-80 w-full" />
          <Skeleton className="h-80 w-full" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Tableau de bord</h1>
          <p className="text-sm text-muted-foreground">
            Statistiques globales de l'entreprise.
          </p>
        </div>
        <ErrorState error={error} onRetry={load} />
      </div>
    );
  }

  if (!stats) return null;

  const statutData = [
    {
      name: "Non commencées",
      key: "NON_COMMENCEE",
      value: stats.repartitionStatuts.NON_COMMENCEE,
    },
    {
      name: "En cours",
      key: "EN_COURS",
      value: stats.repartitionStatuts.EN_COURS,
    },
    {
      name: "Terminées",
      key: "TERMINEE",
      value: stats.repartitionStatuts.TERMINEE,
    },
  ];
  const prioriteData = [
    { name: "Faible", key: "FAIBLE", value: stats.repartitionPriorites.FAIBLE },
    {
      name: "Moyenne",
      key: "MOYENNE",
      value: stats.repartitionPriorites.MOYENNE,
    },
    { name: "Haute", key: "HAUTE", value: stats.repartitionPriorites.HAUTE },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Tableau de bord</h1>
        <p className="text-sm text-muted-foreground">
          {user ? `Vue globale — ${user.prenom} ${user.nom}` : "Statistiques globales de l'entreprise."}
        </p>
      </div>

      {/* 7 cartes de chiffres */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Projets"
          value={stats.nbProjets}
          icon={<FolderKanban className="h-5 w-5" aria-hidden="true" />}
          color="text-amber-600"
          bg="bg-amber-100 dark:bg-amber-950/60"
        />
        <StatCard
          label="Tâches"
          value={stats.nbTaches}
          icon={<ListChecks className="h-5 w-5" aria-hidden="true" />}
          color="text-sky-600"
          bg="bg-sky-100 dark:bg-sky-950/60"
        />
        <StatCard
          label="Tâches terminées"
          value={stats.nbTachesTerminees}
          icon={<CheckCircle2 className="h-5 w-5" aria-hidden="true" />}
          color="text-emerald-600"
          bg="bg-emerald-100 dark:bg-emerald-950/60"
        />
        <StatCard
          label="Tâches en cours"
          value={stats.nbTachesEnCours}
          icon={<Loader2 className="h-5 w-5" aria-hidden="true" />}
          color="text-blue-600"
          bg="bg-blue-100 dark:bg-blue-950/60"
        />
        <StatCard
          label="Tâches non commencées"
          value={stats.nbTachesNonCommencees}
          icon={<Circle className="h-5 w-5" aria-hidden="true" />}
          color="text-slate-600"
          bg="bg-slate-100 dark:bg-slate-900/60"
        />
        <StatCard
          label="Tâches en retard"
          value={stats.nbTachesEnRetard}
          icon={<AlertTriangle className="h-5 w-5" aria-hidden="true" />}
          color="text-red-600"
          bg="bg-red-100 dark:bg-red-950/60"
        />
        <StatCard
          label="Projets terminés"
          value={stats.nbProjetsTermines}
          icon={<FolderCheck className="h-5 w-5" aria-hidden="true" />}
          color="text-emerald-600"
          bg="bg-emerald-100 dark:bg-emerald-950/60"
        />
      </div>

      {/* Graphiques */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Graphique circulaire des statuts */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Répartition des tâches par statut</CardTitle>
            <CardDescription>
              {stats.nbTaches} tâche{stats.nbTaches > 1 ? "s" : ""} au total.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {stats.nbTaches === 0 ? (
              <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
                Aucune tâche à afficher.
              </div>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statutData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={80}
                      label={(entry) =>
                        entry.value > 0 ? `${entry.name}: ${entry.value}` : ""
                      }
                    >
                      {statutData.map((entry) => (
                        <Cell key={entry.key} fill={STATUT_COLORS[entry.key]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Histogramme des priorités */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Répartition des tâches par priorité</CardTitle>
            <CardDescription>
              Nombre de tâches pour chaque niveau de priorité.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {stats.nbTaches === 0 ? (
              <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
                Aucune tâche à afficher.
              </div>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={prioriteData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="name" tickLine={false} axisLine={false} />
                    <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
                    <Tooltip />
                    <Bar dataKey="value" name="Tâches" radius={[4, 4, 0, 0]}>
                      {prioriteData.map((entry) => (
                        <Cell key={entry.key} fill={PRIORITE_COLORS[entry.key]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

/** Carte de statistique avec icône, libellé et valeur. */
function StatCard({
  label,
  value,
  icon,
  color,
  bg,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  color: string;
  bg: string;
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-4 p-5">
        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-lg ${bg} ${color}`}
        >
          {icon}
        </div>
        <div className="min-w-0">
          <p className="text-2xl font-bold leading-tight text-foreground">
            {value}
          </p>
          <p className="truncate text-sm text-muted-foreground">{label}</p>
        </div>
      </CardContent>
    </Card>
  );
}
