import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, renderHook } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

// Mock next/navigation avec useSearchParams et useRouter contrôlables.
const mockPush = vi.fn();
let mockSearchParams = new URLSearchParams();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/tasks",
  useSearchParams: () => mockSearchParams,
  useParams: () => ({}),
  redirect: vi.fn(),
}));

import { useTaskFilters } from "@/hooks/use-task-filters";
import { TaskFilters } from "@/components/TaskFilters";
import type { TaskListQuery } from "@/types";

// Composant de test qui expose l'état du hook.
function HookProbe({ onQuery }: { onQuery: (q: TaskListQuery) => void }) {
  const { query, hasActiveFilters } = useTaskFilters();
  onQuery(query);
  return (
    <div>
      <span data-testid="has-filters">{String(hasActiveFilters)}</span>
    </div>
  );
}

describe("useTaskFilters — synchronisation avec l'URL", () => {
  beforeEach(() => {
    mockPush.mockReset();
    mockSearchParams = new URLSearchParams();
  });

  it("lit les paramètres de filtre depuis l'URL", () => {
    mockSearchParams = new URLSearchParams(
      "search=auth&statut=EN_COURS&sort=dateLimite&order=asc&page=2",
    );
    let captured: TaskListQuery = {};
    render(<HookProbe onQuery={(q) => (captured = q)} />);
    expect(captured.search).toBe("auth");
    expect(captured.statut).toBe("EN_COURS");
    expect(captured.sort).toBe("dateLimite");
    expect(captured.order).toBe("asc");
    expect(captured.page).toBe(2);
  });

  it("détecte les filtres actifs", () => {
    mockSearchParams = new URLSearchParams("search=test");
    render(<HookProbe onQuery={() => {}} />);
    expect(screen.getByTestId("has-filters").textContent).toBe("true");
  });

  it("détecte l'absence de filtres actifs", () => {
    render(<HookProbe onQuery={() => {}} />);
    expect(screen.getByTestId("has-filters").textContent).toBe("false");
  });

  it("update met à jour l'URL et remet la page à 1", () => {
    mockSearchParams = new URLSearchParams("page=3");
    const { result } = renderHook(() => useTaskFilters());
    result.current.update({ search: "projet" });
    expect(mockPush).toHaveBeenCalledTimes(1);
    const pushed = mockPush.mock.calls[0][0];
    // Le paramètre search doit être présent, et page doit avoir été remis à 1 (supprimé).
    expect(pushed).toContain("search=projet");
    expect(pushed).not.toContain("page=3");
  });

  it("reset efface tous les filtres", () => {
    mockSearchParams = new URLSearchParams("search=test&statut=EN_COURS&page=2");
    const { result } = renderHook(() => useTaskFilters());
    result.current.reset();
    expect(mockPush).toHaveBeenCalledWith("?");
  });
});

describe("TaskFilters — composant panneau de filtres", () => {
  const defaultProps = {
    query: {} as TaskListQuery,
    onUpdate: vi.fn(),
    onReset: vi.fn(),
    hasActiveFilters: false,
    projects: [],
    employees: [],
  };

  beforeEach(() => {
    defaultProps.onUpdate.mockReset();
    defaultProps.onReset.mockReset();
  });

  it("affiche tous les contrôles de filtre", () => {
    render(<TaskFilters {...defaultProps} showEmployeFilter={true} />);
    expect(screen.getByLabelText(/recherche par titre/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^projet$/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^employé$/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^statut$/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^priorité$/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/date limite à partir du/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/date limite jusqu'au/i)).toBeInTheDocument();
  });

  it("masque le filtre employé quand showEmployeFilter est false", () => {
    render(<TaskFilters {...defaultProps} showEmployeFilter={false} />);
    expect(screen.queryByLabelText(/^employé$/i)).not.toBeInTheDocument();
  });

  it("affiche le bouton de réinitialisation quand des filtres sont actifs", () => {
    render(
      <TaskFilters {...defaultProps} hasActiveFilters={true} />,
    );
    expect(
      screen.getByRole("button", { name: /réinitialiser/i }),
    ).toBeInTheDocument();
  });

  it("ne pas afficher le bouton de réinitialisation sans filtre actif", () => {
    render(<TaskFilters {...defaultProps} hasActiveFilters={false} />);
    expect(screen.queryByRole("button", { name: /réinitialiser/i })).not.toBeInTheDocument();
  });

  it("appelle onReset au clic sur le bouton de réinitialisation", async () => {
    const user = userEvent.setup();
    const onReset = vi.fn();
    render(
      <TaskFilters
        {...defaultProps}
        onReset={onReset}
        hasActiveFilters={true}
      />,
    );
    await user.click(screen.getByRole("button", { name: /réinitialiser/i }));
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it("appelle onUpdate avec la date limite après modification", () => {
    const onUpdate = vi.fn();
    render(<TaskFilters {...defaultProps} onUpdate={onUpdate} />);
    const input = screen.getByLabelText(/date limite à partir du/i);
    fireEvent.change(input, { target: { value: "2025-06-01" } });
    expect(onUpdate).toHaveBeenCalledWith({ dateLimiteApres: "2025-06-01" });
  });

  it("la recherche est débouncée avant d'appeler onUpdate", async () => {
    const onUpdate = vi.fn();
    render(<TaskFilters {...defaultProps} onUpdate={onUpdate} />);
    const input = screen.getByLabelText(/recherche par titre/i);
    await userEvent.type(input, "auth");
    // Immédiatement, onUpdate n'a pas encore été appelé (debounce 400 ms).
    expect(onUpdate).not.toHaveBeenCalled();
    // Après le délai, onUpdate est appelé avec la valeur débouncée.
    await waitFor(
      () => {
        expect(onUpdate).toHaveBeenCalledWith({ search: "auth" });
      },
      { timeout: 2000 },
    );
  });
});
