const request = require('supertest');
const app = require('../src/app');
const { connect, clear, disconnect } = require('./helpers/db');
const { createUser } = require('./helpers/users');

beforeAll(connect);
afterEach(clear);
afterAll(disconnect);

async function login(email, password) {
  const res = await request(app).post('/api/auth/login').send({ email, motDePasse: password });
  return { token: res.body.token, user: res.body.user };
}

/**
 * Test de bout en bout du scénario complet (sprint 4) :
 * connexion, projet, tâche, affectation, changement de statut, statistiques.
 */
describe('Scénario de bout en bout', () => {
  it('parcourt le flux complet administrateur / chef / employé', async () => {
    // --- Préparation des comptes ---
    await createUser({
      email: 'admin@plateforme.local',
      motDePasse: 'Admin123!',
      role: 'ADMIN',
    });
    await createUser({
      email: 'chef@plateforme.local',
      motDePasse: 'Chef123!',
      role: 'CHEF_PROJET',
    });
    const emp = await createUser({
      email: 'employe1@plateforme.local',
      motDePasse: 'Employe123!',
      role: 'EMPLOYE',
    });

    // --- 1. Connexion (chef de projet) ---
    const chefLogin = await login('chef@plateforme.local', 'Chef123!');
    expect(chefLogin.token).toBeDefined();
    expect(chefLogin.user.role).toBe('CHEF_PROJET');
    const chefToken = chefLogin.token;

    // --- 2. Création d'un projet ---
    const projectRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${chefToken}`)
      .send({
        nom: 'Projet E2E',
        description: 'Scénario de test',
        dateDebut: '2025-01-01',
        dateFin: '2025-12-31',
      });
    expect(projectRes.status).toBe(201);
    const projectId = projectRes.body.project.id;
    expect(projectRes.body.project.statut).toBe('NON_COMMENCE');

    // --- 3. Création d'une tâche dans le projet ---
    const taskRes = await request(app)
      .post(`/api/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${chefToken}`)
      .send({ titre: 'Tâche E2E', dateLimite: '2025-06-15', priorite: 'HAUTE' });
    expect(taskRes.status).toBe(201);
    const taskId = taskRes.body.task.id;
    expect(taskRes.body.task.statut).toBe('NON_COMMENCEE');
    expect(taskRes.body.task.employe).toBeNull();

    // Le projet reste NON_COMMENCE (tâche non commencée).
    const projAfterTask = await request(app)
      .get(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${chefToken}`);
    expect(projAfterTask.body.project.statut).toBe('NON_COMMENCE');

    // --- 4. Affectation de la tâche à l'employé ---
    const assignRes = await request(app)
      .patch(`/api/tasks/${taskId}/assign`)
      .set('Authorization', `Bearer ${chefToken}`)
      .send({ employeId: emp._id.toString() });
    expect(assignRes.status).toBe(200);
    expect(assignRes.body.task.employe).toBe(emp._id.toString());

    // --- 5. Connexion employé et consultation de ses tâches ---
    const empLogin = await login('employe1@plateforme.local', 'Employe123!');
    const empToken = empLogin.token;
    const mineRes = await request(app)
      .get('/api/tasks/mine')
      .set('Authorization', `Bearer ${empToken}`);
    expect(mineRes.status).toBe(200);
    expect(mineRes.body.data.length).toBe(1);
    expect(mineRes.body.data[0].id).toBe(taskId);

    // --- 6. L'employé change le statut de sa tâche ---
    const statusRes = await request(app)
      .patch(`/api/tasks/${taskId}/status`)
      .set('Authorization', `Bearer ${empToken}`)
      .send({ statut: 'EN_COURS' });
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.task.statut).toBe('EN_COURS');

    // Le projet passe à EN_COURS (recalcul automatique).
    const projInProgress = await request(app)
      .get(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${chefToken}`);
    expect(projInProgress.body.project.statut).toBe('EN_COURS');

    // --- 7. L'employé termine sa tâche ---
    const doneRes = await request(app)
      .patch(`/api/tasks/${taskId}/status`)
      .set('Authorization', `Bearer ${empToken}`)
      .send({ statut: 'TERMINEE' });
    expect(doneRes.status).toBe(200);
    expect(doneRes.body.task.statut).toBe('TERMINEE');

    // Le projet passe à TERMINE (toutes les tâches terminées).
    const projDone = await request(app)
      .get(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${chefToken}`);
    expect(projDone.body.project.statut).toBe('TERMINE');

    // --- 8. Avancement du projet ---
    const progressRes = await request(app)
      .get(`/api/projects/${projectId}/progress`)
      .set('Authorization', `Bearer ${chefToken}`);
    expect(progressRes.status).toBe(200);
    expect(progressRes.body.progress.total).toBe(1);
    expect(progressRes.body.progress.pourcentageTerminees).toBe(100);

    // --- 9. Statistiques globales (administrateur) ---
    const adminLogin = await login('admin@plateforme.local', 'Admin123!');
    const statsRes = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${adminLogin.token}`);
    expect(statsRes.status).toBe(200);
    const s = statsRes.body.stats;
    expect(s.nbProjets).toBe(1);
    expect(s.nbTaches).toBe(1);
    expect(s.nbTachesTerminees).toBe(1);
    expect(s.nbProjetsTermines).toBe(1);
    expect(s.nbTachesEnRetard).toBe(0);
    expect(s.repartitionStatuts.TERMINEE).toBe(1);
    expect(s.repartitionPriorites.HAUTE).toBe(1);

    // --- 10. Contrôle d'accès : l'employé ne peut pas voir les statistiques ---
    const empStatsRes = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${empToken}`);
    expect(empStatsRes.status).toBe(403);
  });

  it('vérifie le scénario de retard dans les statistiques', async () => {
    await createUser({
      email: 'chef@plateforme.local',
      motDePasse: 'Chef123!',
      role: 'CHEF_PROJET',
    });
    await createUser({ email: 'admin@plateforme.local', motDePasse: 'Admin123!', role: 'ADMIN' });

    const chefToken = (await login('chef@plateforme.local', 'Chef123!')).token;
    const project = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${chefToken}`)
      .send({ nom: 'P Retard', dateDebut: '2024-01-01', dateFin: '2025-12-31' });

    // Tâche en retard (date limite passée, non terminée).
    await request(app)
      .post(`/api/projects/${project.body.project.id}/tasks`)
      .set('Authorization', `Bearer ${chefToken}`)
      .send({ titre: 'En retard', dateLimite: '2024-06-01' });

    const adminToken = (await login('admin@plateforme.local', 'Admin123!')).token;
    const statsRes = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(statsRes.body.stats.nbTachesEnRetard).toBe(1);
  });
});
