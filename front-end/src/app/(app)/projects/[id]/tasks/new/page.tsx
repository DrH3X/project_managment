"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { getProject } from "@/api/projects";
import { createTask } from "@/api/tasks";
import type { ApiError, Project, TaskPriorite } from "@/types";
import { useToast } from "@/hooks/use-toast";
import { getErrorMessage, getFieldErrors, formatDate } from "@/lib/format";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ErrorState";
import { Loader2, Save, ArrowLeft } from "lucide-react";

// Schéma statique : la cohérence de la date limite avec les dates du projet
// est validée dans onSubmit (les dates du projet ne sont connues qu'après
// chargement, et le resolver ne peut pas être recréé dynamiquement).
const createSchema = z.object({
  titre: z.string().min(1, "Le titre est obligatoire."),
  description: z.string().optional(),
  priorite: z.enum(["FAIBLE", "MOYENNE", "HAUTE"]),
  dateLimite: z.string().min(1, "La date limite est obligatoire."),
});

type CreateFormData = {
  titre: string;
  description?: string;
  priorite: TaskPriorite;
  dateLimite: string;
};

export default function NewTaskPage() {
  const params = useParams<{ id: string }>();
  const projectId = params.id;
  const router = useRouter();
  const { toast } = useToast();

  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [submitting, setSubmitting] = useState(false);
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    control,
    formState: { errors },
  } = useForm<CreateFormData>({
    resolver: zodResolver(createSchema),
    defaultValues: {
      titre: "",
      description: "",
      priorite: "MOYENNE",
      dateLimite: "",
    },
  });

  const priorite = useWatch({ control, name: "priorite" });

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const p = await getProject(projectId);
      setProject(p);
    } catch (err) {
      setLoadError(err);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    load();
  }, [load]);

  async function onSubmit(values: CreateFormData) {
    setSubmitting(true);
    setServerErrors({});
    // Validation front de la cohérence de la date limite avec les dates du projet.
    if (project) {
      const limit = new Date(values.dateLimite).getTime();
      const start = new Date(project.dateDebut).getTime();
      const end = new Date(project.dateFin).getTime();
      if (limit < start || limit > end) {
        setError("dateLimite", {
          type: "manual",
          message:
            "La date limite doit être comprise entre la date de début et la date de fin du projet.",
        });
        setSubmitting(false);
        return;
      }
    }
    try {
      const created = await createTask(projectId, {
        titre: values.titre,
        description: values.description ?? "",
        priorite: values.priorite,
        dateLimite: values.dateLimite,
      });
      toast({
        title: "Tâche créée",
        description: `La tâche « ${created.titre} » a été ajoutée au projet.`,
      });
      router.push(`/projects/${projectId}`);
      router.refresh();
    } catch (err) {
      const e = err as ApiError;
      if (e.code === "DEADLINE_OUT_OF_PROJECT") {
        setServerErrors({
          dateLimite:
            "La date limite doit être comprise entre la date de début et la date de fin du projet.",
        });
      } else if (e.code === "PROJECT_NOT_FOUND") {
        toast({
          title: "Projet introuvable",
          description: "Ce projet n'existe plus.",
          variant: "destructive",
        });
        router.push("/projects");
      } else if (e.code === "VALIDATION_ERROR") {
        const fieldErrors = getFieldErrors(e);
        if (Object.keys(fieldErrors).length > 0) {
          setServerErrors(fieldErrors);
        } else {
          toast({
            title: "Données invalides",
            description: e.message,
            variant: "destructive",
          });
        }
      } else {
        toast({
          title: "Erreur",
          description: getErrorMessage(err),
          variant: "destructive",
        });
      }
      setSubmitting(false);
    }
  }

  // Bornes pour l'input date (format yyyy-mm-dd).
  const minDate = project ? project.dateDebut.split("T")[0] : undefined;
  const maxDate = project ? project.dateFin.split("T")[0] : undefined;

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      <div className="space-y-1">
        <Button asChild variant="ghost" size="sm" className="-ml-2 mb-1">
          <Link href={loading ? "/projects" : `/projects/${projectId}`}>
            <ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
            Retour au projet
          </Link>
        </Button>
        <h1 className="text-2xl font-bold tracking-tight">Créer une tâche</h1>
        <p className="text-sm text-muted-foreground">
          {project ? (
            <>
              Projet : <span className="font-medium">{project.nom}</span> — dates
              du {formatDate(project.dateDebut)} au {formatDate(project.dateFin)}.
            </>
          ) : (
            "Chargement du projet…"
          )}
        </p>
      </div>

      {loading ? (
        <Card>
          <CardContent className="space-y-4 py-6">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </CardContent>
        </Card>
      ) : loadError ? (
        <ErrorState error={loadError} onRetry={load} />
      ) : project ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Informations de la tâche</CardTitle>
            <CardDescription>
              La date limite doit être comprise dans les dates du projet. La
              tâche est créée non affectée ; vous pourrez l'affecter ensuite.
            </CardDescription>
          </CardHeader>
          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="titre">Titre</Label>
                <Input
                  id="titre"
                  placeholder="Implémenter l'authentification"
                  aria-invalid={!!errors.titre || !!serverErrors.titre}
                  {...register("titre")}
                />
                {errors.titre || serverErrors.titre ? (
                  <p className="text-sm text-destructive">
                    {serverErrors.titre ?? errors.titre?.message}
                  </p>
                ) : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">
                  Description{" "}
                  <span className="text-muted-foreground">(optionnelle)</span>
                </Label>
                <Textarea
                  id="description"
                  rows={4}
                  placeholder="Décrivez l'objectif de la tâche…"
                  {...register("description")}
                />
                {serverErrors.description ? (
                  <p className="text-sm text-destructive">
                    {serverErrors.description}
                  </p>
                ) : null}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="priorite">Priorité</Label>
                  <Select
                    value={priorite}
                    onValueChange={(v) =>
                      setValue("priorite", v as TaskPriorite, {
                        shouldValidate: true,
                      })
                    }
                  >
                    <SelectTrigger id="priorite" aria-label="Priorité">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="FAIBLE">Faible</SelectItem>
                      <SelectItem value="MOYENNE">Moyenne</SelectItem>
                      <SelectItem value="HAUTE">Haute</SelectItem>
                    </SelectContent>
                  </Select>
                  {serverErrors.priorite ? (
                    <p className="text-sm text-destructive">
                      {serverErrors.priorite}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="dateLimite">Date limite</Label>
                  <Input
                    id="dateLimite"
                    type="date"
                    min={minDate}
                    max={maxDate}
                    aria-invalid={
                      !!errors.dateLimite || !!serverErrors.dateLimite
                    }
                    {...register("dateLimite")}
                  />
                  {errors.dateLimite || serverErrors.dateLimite ? (
                    <p className="text-sm text-destructive">
                      {serverErrors.dateLimite ?? errors.dateLimite?.message}
                    </p>
                  ) : null}
                </div>
              </div>
            </CardContent>
            <CardFooter className="flex justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => router.push(`/projects/${projectId}`)}
                disabled={submitting}
              >
                Annuler
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                    Création…
                  </>
                ) : (
                  <>
                    <Save className="mr-2 h-4 w-4" aria-hidden="true" />
                    Créer la tâche
                  </>
                )}
              </Button>
            </CardFooter>
          </form>
        </Card>
      ) : null}
    </div>
  );
}
