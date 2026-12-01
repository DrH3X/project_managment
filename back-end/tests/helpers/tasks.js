const Task = require('../../src/models/task.model');

let counter = 0;
function uniqueTitle(prefix = 'Tâche') {
  counter += 1;
  return `${prefix} ${counter}`;
}

/**
 * Crée une tâche directement en base (pour les tests).
 * `projet` est obligatoire (passé dans overrides).
 * Par défaut : statut NON_COMMENCEE, priorité MOYENNE, dateLimite 2025-06-15.
 */
async function createTask(overrides = {}) {
  const { titre, description, statut, priorite, dateLimite, projet, employe } = overrides;
  return Task.create({
    titre: titre ?? uniqueTitle(),
    description: description ?? '',
    statut: statut ?? 'NON_COMMENCEE',
    priorite: priorite ?? 'MOYENNE',
    dateLimite: dateLimite ?? new Date('2025-06-15'),
    projet,
    employe: employe ?? null,
  });
}

module.exports = { createTask, uniqueTitle };
