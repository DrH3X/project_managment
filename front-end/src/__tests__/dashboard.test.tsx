import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";

// Mock du contexte d'authentification : on contrôle le rôle.
const mockUseAuth = vi.fn();
vi.mock("@/context/AuthContext", () => ({
  useAuth: () => mockUseAuth(),
}));

// Mock du routeur Next.js.
const mockReplace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/stats",
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
}));

// Mock de l'API dashboard.
const mockGetDashboardStats = vi.fn();
vi.mock("@/api/dashboard", () => ({
  getDashboardStats: (...args: unknown[]) => mockGetDashboardStats(...args),
}));

// Mock recharts (les SVG ne se rendent pas bien en jsdom).
vi.mock("recharts", () => ({
  PieChart: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="pie-chart">{children}</div>
  ),
  Pie: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="pie">{children}</div>
  ),
  Cell: ({ fill }: { fill: string }) => <div data-testid="cell" data-fill={fill} />,
  BarChart: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="bar-chart">{children}</div>
  ),
  Bar: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="bar">{children}</div>
  ),
  XAxis: () => <div data-testid="x-axis" />,
  YAxis: () => <div data-testid="y-axis" />,
  CartesianGrid: () => <div data-testid="grid" />,
  Tooltip: () => <div data-testid="tooltip" />,
  Legend: () => <div data-testid="legend" />,
  ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="responsive-container">{children}</div>
  ),
}));

import StatsPage from "@/app/(app)/stats/page";
import type { DashboardStatsResponse } from "@/types";

const adminUser = {
  id: "u1",
  nom: "Système",
  prenom: "Admin",
  email: "admin@plateforme.local",
  role: "ADMIN" as const,
  createdAt: "",
  updatedAt: "",
};

const statsFixture: DashboardStatsResponse["stats"] = {
  nbProjets: 3,
  nbTaches: 6,
  nbTachesTerminees: 1,
  nbTachesEnCours: 3,
  nbTachesNonCommencees: 2,
  nbTachesEnRetard: 1,
  nbProjetsTermines: 0,
  repartitionStatuts: {
    NON_COMMENCEE: 2,
    EN_COURS: 3,
    TERMINEE: 1,
  },
  repartitionPriorites: {
    FAIBLE: 1,
    MOYENNE: 3,
    HAUTE: 2,
  },
};

function renderStats(role: "ADMIN" | "CHEF_PROJET" | "EMPLOYE" = "ADMIN") {
  const user = { ...adminUser, role };
  mockUseAuth.mockReturnValue({ user, loading: false });
  mockGetDashboardStats.mockResolvedValue(statsFixture);
  return render(<StatsPage />);
}

describe("Page Statistiques (tableau de bord ADMIN)", () => {
  beforeEach(() => {
    mockGetDashboardStats.mockReset();
    mockReplace.mockReset();
  });

  it("affiche les 7 cartes de chiffres après chargement", async () => {
    renderStats("ADMIN");
    // Attend que les cartes soient rendues (la première valeur apparaît).
    expect(await screen.findByText("Projets")).toBeInTheDocument();
    // Vérifie la présence des libellés des 7 cartes.
    expect(screen.getByText("Tâches")).toBeInTheDocument();
    expect(screen.getByText("Tâches terminées")).toBeInTheDocument();
    expect(screen.getByText("Tâches en cours")).toBeInTheDocument();
    expect(screen.getByText("Tâches non commencées")).toBeInTheDocument();
    expect(screen.getByText("Tâches en retard")).toBeInTheDocument();
    expect(screen.getByText("Projets terminés")).toBeInTheDocument();
  });

  it("appelle getDashboardStats au montage", async () => {
    renderStats("ADMIN");
    await waitFor(() => {
      expect(mockGetDashboardStats).toHaveBeenCalledTimes(1);
    });
  });

  it("affiche les graphiques (statuts + priorités) quand il y a des tâches", async () => {
    renderStats("ADMIN");
    expect(await screen.findByTestId("pie-chart")).toBeInTheDocument();
    expect(screen.getByTestId("bar-chart")).toBeInTheDocument();
  });

  it("affiche l'état d'erreur en cas d'échec du chargement", async () => {
    mockUseAuth.mockReturnValue({ user: adminUser, loading: false });
    mockGetDashboardStats.mockRejectedValueOnce(
      Object.assign(new Error("Droits insuffisants."), {
        code: "FORBIDDEN",
        status: 403,
      }),
    );
    render(<StatsPage />);
    expect(await screen.findByText(/une erreur est survenue/i)).toBeInTheDocument();
    expect(screen.getByText(/droits insuffisants/i)).toBeInTheDocument();
  });

  it("redirige vers /forbidden si l'utilisateur n'est pas ADMIN", async () => {
    renderStats("CHEF_PROJET");
    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/forbidden");
    });
  });

  it("redirige vers /login si l'utilisateur n'est pas authentifié", async () => {
    mockUseAuth.mockReturnValue({ user: null, loading: false });
    render(<StatsPage />);
    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/login");
    });
  });

  it("affiche le message 'Aucune tâche' quand il n'y a pas de tâche", async () => {
    mockUseAuth.mockReturnValue({ user: adminUser, loading: false });
    mockGetDashboardStats.mockResolvedValueOnce({
      ...statsFixture,
      nbTaches: 0,
      repartitionStatuts: { NON_COMMENCEE: 0, EN_COURS: 0, TERMINEE: 0 },
      repartitionPriorites: { FAIBLE: 0, MOYENNE: 0, HAUTE: 0 },
    });
    render(<StatsPage />);
    // Deux messages "Aucune tâche à afficher" (pie + bar).
    const emptyMsgs = await screen.findAllByText(/aucune tâche à afficher/i);
    expect(emptyMsgs.length).toBe(2);
  });
});
