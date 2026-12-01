import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";

// Mock du routeur Next.js.
const mockPush = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/projects/p1",
  useSearchParams: () => new URLSearchParams(),
}));

// Mock du toast.
vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

// Mock des API tâches et employés.
const mockListProjectTasks = vi.fn();
const mockListEmployees = vi.fn();
vi.mock("@/api/tasks", () => ({
  listProjectTasks: (...args: unknown[]) => mockListProjectTasks(...args),
  deleteTask: vi.fn(),
  assignTask: vi.fn(),
  updateTaskStatus: vi.fn(),
  updateTaskPriority: vi.fn(),
  listMyTasks: vi.fn(),
}));
vi.mock("@/api/employees", () => ({
  listEmployees: (...args: unknown[]) => mockListEmployees(...args),
}));

import { ProjectTaskList } from "@/components/ProjectTaskList";
import type { Project, User } from "@/types";

const project: Project = {
  id: "p1",
  nom: "Projet Alpha",
  description: "Refonte",
  dateDebut: "2025-01-01T00:00:00.000Z",
  dateFin: "2025-12-31T00:00:00.000Z",
  statut: "NON_COMMENCE",
  chefProjet: "chef1",
  createdAt: "2025-01-01T10:00:00.000Z",
  updatedAt: "2025-01-01T10:00:00.000Z",
};

const chefUser: User = {
  id: "chef1",
  nom: "Dupont",
  prenom: "Camille",
  email: "chef@plateforme.local",
  role: "CHEF_PROJET",
  createdAt: "",
  updatedAt: "",
};

const adminUser: User = { ...chefUser, id: "admin1", role: "ADMIN" };
const employeUser: User = {
  ...chefUser,
  id: "emp1",
  role: "EMPLOYE",
  email: "employe1@plateforme.local",
};

const task1 = {
  id: "t1",
  titre: "Analyse des besoins",
  description: "Recueillir les besoins",
  statut: "NON_COMMENCEE" as const,
  priorite: "HAUTE" as const,
  dateLimite: "2025-03-15T00:00:00.000Z",
  projet: "p1",
  employe: "emp1",
  createdAt: "",
  updatedAt: "",
};

const task2 = {
  ...task1,
  id: "t2",
  titre: "Conception de la base",
  employe: null,
  priorite: "MOYENNE" as const,
};

beforeEach(() => {
  mockListProjectTasks.mockReset();
  mockListEmployees.mockReset();
  mockPush.mockReset();
});

describe("ProjectTaskList — droits d'affichage selon le rôle", () => {
  it("le chef propriétaire voit le bouton Créer et les actions modifier/supprimer", async () => {
    mockListProjectTasks.mockResolvedValue([task1, task2]);
    mockListEmployees.mockResolvedValue([
      { id: "emp1", nom: "Martin", prenom: "Paul", email: "e1@x.local", role: "EMPLOYE", createdAt: "", updatedAt: "" },
    ]);
    render(<ProjectTaskList project={project} user={chefUser} />);

    // Bouton « Créer une tâche » visible.
    expect(await screen.findByRole("button", { name: /créer une tâche/i })).toBeInTheDocument();
    // Boutons d'action (modifier + supprimer) pour chaque tâche.
    expect(
      screen.getByRole("link", { name: /modifier la tâche analyse des besoins/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /supprimer la tâche analyse des besoins/i }),
    ).toBeInTheDocument();
    // Le chef a demandé la liste des employés (pour l'affectation).
    expect(mockListEmployees).toHaveBeenCalled();
  });

  it("l'administrateur consulte en lecture seule (aucun bouton d'action, badges statiques)", async () => {
    mockListProjectTasks.mockResolvedValue([task1, task2]);
    render(<ProjectTaskList project={project} user={adminUser} />);

    // Pas de bouton « Créer une tâche ».
    await waitFor(() => expect(mockListProjectTasks).toHaveBeenCalled());
    expect(screen.queryByRole("button", { name: /créer une tâche/i })).not.toBeInTheDocument();
    // Pas de boutons modifier/supprimer.
    expect(screen.queryByRole("link", { name: /modifier la tâche/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /supprimer la tâche/i })).not.toBeInTheDocument();
    // Pas de liste d'employés chargée (lecture seule).
    expect(mockListEmployees).not.toHaveBeenCalled();
    // Les statuts sont affichés en badges (texte « Non commencée »).
    const badges = await screen.findAllByText(/non commencée/i);
    expect(badges.length).toBeGreaterThan(0);
    // Message d'information sur la consultation.
    const adminMsgs = screen.getAllByText(/en tant qu'administrateur.*lecture seule/i);
    expect(adminMsgs.length).toBeGreaterThan(0);
  });

  it("l'employé voit ses tâches assignées et ne peut changer que le statut", async () => {
    // L'employé ne voit que task1 (qui lui est assignée).
    mockListProjectTasks.mockResolvedValue([task1]);
    render(<ProjectTaskList project={project} user={employeUser} />);

    await waitFor(() => expect(mockListProjectTasks).toHaveBeenCalled());
    // Pas de bouton « Créer une tâche ».
    expect(screen.queryByRole("button", { name: /créer une tâche/i })).not.toBeInTheDocument();
    // Pas de boutons modifier/supprimer.
    expect(screen.queryByRole("link", { name: /modifier la tâche/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /supprimer la tâche/i })).not.toBeInTheDocument();
    // Le titre de la tâche assignée est visible.
    expect(await screen.findByText(/analyse des besoins/i)).toBeInTheDocument();
    // Pas de liste d'employés chargée (l'employé n'a pas accès à l'affectation).
    expect(mockListEmployees).not.toHaveBeenCalled();
  });

  it("affiche l'état vide quand le projet n'a pas de tâche (chef)", async () => {
    mockListProjectTasks.mockResolvedValue([]);
    mockListEmployees.mockResolvedValue([]);
    render(<ProjectTaskList project={project} user={chefUser} />);
    // L'état vide affiche un titre « Aucune tâche » (correspondance exacte).
    expect(await screen.findByText("Aucune tâche")).toBeInTheDocument();
  });
});
