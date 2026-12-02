const dashboardRepository = require('../repositories/dashboard.repository');

/**
 * Statistiques globales du tableau de bord (sprint 4), réservées à l'ADMIN.
 */
const dashboardService = {
  async getStats() {
    const [
      nbProjets,
      nbProjetsTermines,
      statuts,
      priorites,
      nbTachesEnRetard,
    ] = await Promise.all([
      dashboardRepository.countProjects(),
      dashboardRepository.countProjectsByStatut('TERMINE'),
      dashboardRepository.taskStatutBreakdown(),
      dashboardRepository.taskPrioriteBreakdown(),
      dashboardRepository.countLateTasks(new Date()),
    ]);

    return {
      nbProjets,
      nbTaches: statuts.total,
      nbTachesTerminees: statuts.terminee,
      nbTachesEnCours: statuts.enCours,
      nbTachesNonCommencees: statuts.nonCommencee,
      nbTachesEnRetard,
      nbProjetsTermines,
      repartitionStatuts: {
        NON_COMMENCEE: statuts.nonCommencee,
        EN_COURS: statuts.enCours,
        TERMINEE: statuts.terminee,
      },
      repartitionPriorites: {
        FAIBLE: priorites.faible,
        MOYENNE: priorites.moyenne,
        HAUTE: priorites.haute,
      },
    };
  },
};

module.exports = dashboardService;
