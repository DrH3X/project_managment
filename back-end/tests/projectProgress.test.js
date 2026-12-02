const request = require('supertest');
const app = require('../src/app');
const { connect, clear, disconnect } = require('./helpers/db');
const { createUser } = require('./helpers/users');
const { createProject } = require('./helpers/projects');

beforeAll(connect);
afterEach(clear);
afterAll(disconnect);

async function loginAs(email, password) {
  const res = await request(app).post('/api/auth/login').send({ email, motDePasse: password });
  return res.body.token;
}

async function makeChef(email = 'chef@test.com') {
  return createUser({ email, motDePasse: 'Chef123!', role: 'CHEF_PROJET' });
}
async function makeEmploye(email = 'emp@test.com') {
  return createUser({ email, motDePasse: 'Employe123!', role: 'EMPLOYE' });
}

/**
 * Crée une tâche via l'API (déclenche le recalcul du statut projet).
 */
async function apiCreateTask(token, projectId, overrides = {}) {
  return request(app)
    .post(`/api/projects/${projectId}/tasks`)
    .set('Authorization', `Bearer ${token}`)
    .send({ titre: 'T', dateLimite: '2025-06-15', ...overrides });
}
async function apiPatchStatus(token, taskId, statut) {
  return request(app)
    .patch(`/api/tasks/${taskId}/status`)
    .set('Authorization', `Bearer ${token}`)
    .send({ statut });
}
async function getProject(token, projectId) {
  return request(app)
    .get(`/api/projects/${projectId}`)
    .set('Authorization', `Bearer ${token}`);
}

describe('Statut du projet calculé à partir des tâches', () => {
  it('un projet sans tâche est NON_COMMENCE', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await getProject(token, project._id);
    expect(res.body.project.statut).toBe('NON_COMMENCE');
  });

  it('reste NON_COMMENCE si toutes les tâches sont NON_COMMENCEE', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    const token = await loginAs('chef@test.com', 'Chef123!');
    await apiCreateTask(token, project._id);
    await apiCreateTask(token, project._id);
    const res = await getProject(token, project._id);
    expect(res.body.project.statut).toBe('NON_COMMENCE');
  });

  it('passe à EN_COURS si au moins une tâche est EN_COURS', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    const token = await loginAs('chef@test.com', 'Chef123!');
    const t1 = await apiCreateTask(token, project._id);
    const t2 = await apiCreateTask(token, project._id);
    await apiPatchStatus(token, t1.body.task.id, 'EN_COURS');
    const res = await getProject(token, project._id);
    expect(res.body.project.statut).toBe('EN_COURS');
    // t2 reste NON_COMMENCEE
    expect(t2.body.task.id).toBeDefined();
  });

  it('passe à TERMINE si toutes les tâches sont TERMINEE', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    const token = await loginAs('chef@test.com', 'Chef123!');
    const t1 = await apiCreateTask(token, project._id);
    const t2 = await apiCreateTask(token, project._id);
    await apiPatchStatus(token, t1.body.task.id, 'TERMINEE');
    await apiPatchStatus(token, t2.body.task.id, 'TERMINEE');
    const res = await getProject(token, project._id);
    expect(res.body.project.statut).toBe('TERMINE');
  });

  it('hypothèse : TERMINEE + NON_COMMENCEE sans EN_COURS -> EN_COURS', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    const token = await loginAs('chef@test.com', 'Chef123!');
    const t1 = await apiCreateTask(token, project._id);
    await apiCreateTask(token, project._id); // reste NON_COMMENCEE
    await apiPatchStatus(token, t1.body.task.id, 'TERMINEE');
    const res = await getProject(token, project._id);
    expect(res.body.project.statut).toBe('EN_COURS');
  });

  it('recalcule après suppression d\'une tâche', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    const token = await loginAs('chef@test.com', 'Chef123!');
    const t1 = await apiCreateTask(token, project._id);
    await apiPatchStatus(token, t1.body.task.id, 'TERMINEE');
    // statut = TERMINE
    let res = await getProject(token, project._id);
    expect(res.body.project.statut).toBe('TERMINE');
    // on supprime l'unique tâche -> retour à NON_COMMENCE
    await request(app)
      .delete(`/api/tasks/${t1.body.task.id}`)
      .set('Authorization', `Bearer ${token}`);
    res = await getProject(token, project._id);
    expect(res.body.project.statut).toBe('NON_COMMENCE');
  });
});

describe('GET /api/projects/:id/progress', () => {
  it('renvoie total, répartition par statut et pourcentage', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    const token = await loginAs('chef@test.com', 'Chef123!');
    const t1 = await apiCreateTask(token, project._id);
    const t2 = await apiCreateTask(token, project._id);
    await apiCreateTask(token, project._id); // reste NON_COMMENCEE
    await apiPatchStatus(token, t1.body.task.id, 'TERMINEE');
    await apiPatchStatus(token, t2.body.task.id, 'EN_COURS');
    const res = await request(app)
      .get(`/api/projects/${project._id}/progress`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.progress.total).toBe(3);
    expect(res.body.progress.parStatut.TERMINEE).toBe(1);
    expect(res.body.progress.parStatut.EN_COURS).toBe(1);
    expect(res.body.progress.parStatut.NON_COMMENCEE).toBe(1);
    expect(res.body.progress.pourcentageTerminees).toBe(33);
  });

  it('projet sans tâche : total 0, pourcentage 0', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await request(app)
      .get(`/api/projects/${project._id}/progress`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.body.progress.total).toBe(0);
    expect(res.body.progress.pourcentageTerminees).toBe(0);
  });

  it('renvoie 404 si le projet n\'existe pas', async () => {
    await makeChef();
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await request(app)
      .get('/api/projects/64b7f8c2a1d3e4f5a6b7c8d9/progress')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(404);
  });

  it('EMPLOYE non participant reçoit 403', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    await makeEmploye();
    const token = await loginAs('emp@test.com', 'Employe123!');
    const res = await request(app)
      .get(`/api/projects/${project._id}/progress`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
  });
});

describe('GET /api/projects — filtre statut + avancement résumé', () => {
  it('filtre par statut=TERMINE', async () => {
    const chef = await makeChef();
    const p1 = await createProject({ nom: 'P1', chefProjet: chef._id });
    const p2 = await createProject({ nom: 'P2', chefProjet: chef._id });
    const token = await loginAs('chef@test.com', 'Chef123!');
    // P1 terminé (1 tâche terminée)
    const t1 = await apiCreateTask(token, p1._id);
    await apiPatchStatus(token, t1.body.task.id, 'TERMINEE');
    // P2 non commencé (1 tâche non commencée)
    await apiCreateTask(token, p2._id);
    const res = await request(app)
      .get('/api/projects?statut=TERMINE')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].nom).toBe('P1');
  });

  it('filtre par statut=NON_COMMENCE', async () => {
    const chef = await makeChef();
    const p1 = await createProject({ nom: 'P1', chefProjet: chef._id });
    const p2 = await createProject({ nom: 'P2', chefProjet: chef._id });
    const token = await loginAs('chef@test.com', 'Chef123!');
    const t1 = await apiCreateTask(token, p1._id);
    await apiPatchStatus(token, t1.body.task.id, 'TERMINEE');
    await apiCreateTask(token, p2._id);
    const res = await request(app)
      .get('/api/projects?statut=NON_COMMENCE')
      .set('Authorization', `Bearer ${token}`);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].nom).toBe('P2');
  });

  it('chaque projet contient un avancement résumé', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    const token = await loginAs('chef@test.com', 'Chef123!');
    const t1 = await apiCreateTask(token, project._id);
    await apiCreateTask(token, project._id);
    await apiPatchStatus(token, t1.body.task.id, 'TERMINEE');
    const res = await request(app).get('/api/projects').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    const p = res.body.data[0];
    expect(p.avancement).toBeDefined();
    expect(p.avancement.total).toBe(2);
    expect(p.avancement.terminee).toBe(1);
    expect(p.avancement.nonCommencee).toBe(1);
    expect(p.avancement.enCours).toBe(0);
    expect(p.avancement.pourcentageTerminees).toBe(50);
  });

  it('renvoie 400 pour un statut invalide', async () => {
    await makeChef();
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await request(app)
      .get('/api/projects?statut=INVALIDE')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });
});
