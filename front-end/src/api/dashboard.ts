import { apiClient } from "./client";
import type { DashboardStatsResponse } from "@/types";

/**
 * GET /api/dashboard/stats — Statistiques globales pour le tableau de bord.
 * Réservé à l'ADMIN.
 */
export async function getDashboardStats(): Promise<DashboardStatsResponse["stats"]> {
  const { data } = await apiClient.get<DashboardStatsResponse>("/dashboard/stats");
  return data.stats;
}
