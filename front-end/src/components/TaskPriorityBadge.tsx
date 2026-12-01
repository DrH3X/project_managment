import { taskPriorityLabel } from "@/lib/format";
import type { TaskPriorite } from "@/types";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

const PRIORITY_BADGE_STYLES: Record<TaskPriorite, string> = {
  FAIBLE:
    "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-900/60 dark:text-slate-300 dark:border-slate-700",
  MOYENNE:
    "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
  HAUTE:
    "bg-red-100 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800",
};

/** Badge coloré affichant le libellé français d'une priorité de tâche. */
export function TaskPriorityBadge({
  priority,
  className,
}: {
  priority: TaskPriorite;
  className?: string;
}) {
  return (
    <Badge
      variant="outline"
      className={cn("font-medium", PRIORITY_BADGE_STYLES[priority], className)}
    >
      {taskPriorityLabel(priority)}
    </Badge>
  );
}
