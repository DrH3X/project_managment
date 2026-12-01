import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

// Mock du routeur Next.js.
const mockReplace = vi.fn();
const mockPush = vi.fn();
const mockRefresh = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: mockPush, refresh: mockRefresh }),
  usePathname: () => "/projects/p1/tasks/new",
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({ id: "p1" }),
}));

// Mock du toast.
const mockToast = vi.fn();
vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: mockToast }),
}));

// Mock de l'API projects (getProject) et tasks (createTask).
const mockGetProject = vi.fn();
const mockCreateTask = vi.fn();
vi.mock("@/api/projects", () => ({
  getProject: (...args: unknown[]) => mockGetProject(...args),
  listProjects: vi.fn(),
}));
vi.mock("@/api/tasks", () => ({
  createTask: (...args: unknown[]) => mockCreateTask(...args),
}));

import NewTaskPage from "@/app/(app)/projects/[id]/tasks/new/page";

const projectFixture = {
  id: "p1",
  nom: "Projet Alpha",
  description: "Refonte du site web",
  dateDebut: "2025-01-01T00:00:00.000Z",
  dateFin: "2025-12-31T00:00:00.000Z",
  statut: "NON_COMMENCE" as const,
  chefProjet: "chef1",
  createdAt: "2025-01-01T10:00:00.000Z",
  updatedAt: "2025-01-01T10:00:00.000Z",
};

function renderPage() {
  mockGetProject.mockResolvedValue(projectFixture);
  return render(<NewTaskPage />);
}

function setDateValue(label: RegExp, value: string) {
  const input = screen.getByLabelText(label);
  fireEvent.change(input, { target: { value } });
}

describe("Formulaire de création de tâche", () => {
  beforeEach(() => {
    mockGetProject.mockReset();
    mockCreateTask.mockReset();
    mockReplace.mockReset();
    mockPush.mockReset();
    mockRefresh.mockReset();
    mockToast.mockReset();
  });

  it("affiche les champs titre, description, priorité, date limite après chargement du projet", async () => {
    renderPage();
    expect(await screen.findByLabelText(/titre/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/description/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/priorité/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/date limite/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /créer la tâche/i }),
    ).toBeInTheDocument();
  });

  it("affiche des erreurs quand on soumet un formulaire vide", async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByLabelText(/titre/i);
    await user.click(screen.getByRole("button", { name: /créer la tâche/i }));
    expect(await screen.findByText(/le titre est obligatoire/i)).toBeInTheDocument();
    expect(
      await screen.findByText(/la date limite est obligatoire/i),
    ).toBeInTheDocument();
    expect(mockCreateTask).not.toHaveBeenCalled();
  });

  it("affiche une erreur si la date limite est hors des dates du projet", async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByLabelText(/titre/i);
    await user.type(screen.getByLabelText(/titre/i), "Nouvelle tâche");
    // dateLimite antérieure à dateDebut (2025-01-01).
    setDateValue(/date limite/i, "2024-12-31");
    await user.click(screen.getByRole("button", { name: /créer la tâche/i }));
    expect(
      await screen.findByText(
        /la date limite doit être comprise entre la date de début et la date de fin du projet/i,
      ),
    ).toBeInTheDocument();
    expect(mockCreateTask).not.toHaveBeenCalled();
  });

  it("appelle createTask avec les valeurs saisies quand le formulaire est valide", async () => {
    mockCreateTask.mockResolvedValueOnce({
      id: "t1",
      titre: "Analyse des besoins",
      description: "Desc",
      statut: "NON_COMMENCEE",
      priorite: "HAUTE",
      dateLimite: "2025-06-15T00:00:00.000Z",
      projet: "p1",
      employe: null,
      createdAt: "2025-01-01T10:00:00.000Z",
      updatedAt: "2025-01-01T10:00:00.000Z",
    });
    const user = userEvent.setup();
    renderPage();
    await screen.findByLabelText(/titre/i);
    await user.type(screen.getByLabelText(/titre/i), "Analyse des besoins");
    await user.type(screen.getByLabelText(/description/i), "Desc");
    setDateValue(/date limite/i, "2025-06-15");
    await user.click(screen.getByRole("button", { name: /créer la tâche/i }));

    await waitFor(() => {
      expect(mockCreateTask).toHaveBeenCalledTimes(1);
    });
    expect(mockCreateTask).toHaveBeenCalledWith("p1", {
      titre: "Analyse des besoins",
      description: "Desc",
      priorite: "MOYENNE",
      dateLimite: "2025-06-15",
    });
    // Redirection vers la page du projet après succès.
    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith("/projects/p1");
    });
  });

  it("affiche l'erreur DEADLINE_OUT_OF_PROJECT sous le champ date limite", async () => {
    const apiError = Object.assign(
      new Error("La date limite est hors des dates du projet."),
      { code: "DEADLINE_OUT_OF_PROJECT", status: 422 },
    );
    mockCreateTask.mockRejectedValueOnce(apiError);
    const user = userEvent.setup();
    renderPage();
    await screen.findByLabelText(/titre/i);
    await user.type(screen.getByLabelText(/titre/i), "Tâche test");
    setDateValue(/date limite/i, "2025-06-15");
    await user.click(screen.getByRole("button", { name: /créer la tâche/i }));

    expect(
      await screen.findByText(
        /la date limite doit être comprise entre la date de début et la date de fin du projet/i,
      ),
    ).toBeInTheDocument();
  });
});
