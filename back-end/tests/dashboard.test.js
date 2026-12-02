const request = require('supertest');
const app = require('../src/app');
const { connect, clear, disconnect } = require('./helpers/db');
const { createUser } = require('./helpers/users');
const { createProject } = require('./helpers/projects');
const { createTask } = require('./helpers/tasks');

beforeAll(connect);
afterEach(clear);
afterAll(disconnect);

async function loginAs(email, password) {
  const res = await request(app).post('/api/auth/login').send({ email, motDePasse: password });
  return res.body.token;
}
async function makeAdmin() {
  return createUser({ email: 'admin@test.com', motDePasse: 'Admin123!', role: 'ADMIN' });
}
async function makeChef() {
  return createUser({ email: 'chef@test.com', motDePasse: 'Chef123!', role: 'CHEF_PROJET' });
}
async function makeEmploye() {
  return createUser({ email: 'emp@test.com', motDePasse: 'Employe123!', role: 'EMPLOYE' });
}

describe('Accès au tableau de bord', () => {
  it('renvoie 401 sans authentification', async () => {
    const res = await request(app).get('/api/dashboard/stats');
    expect(res.status).toBe(401);
  });

  it('renvoie 403 pour un chef de projet', async () => {
    await makeChef();
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
  });

  it('renvoie 403 pour un employé', async () => {
    await makeEmploye();
    const token = await loginAs('emp@test.com', 'Employe123!');
    const res = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
  });
});

describe('GET /api/dashboard/stats', () => {
  it('renvoie des compteurs nuls sur une base vide', async () => {
    await makeAdmin();
    const token = await loginAs('admin@test.com', 'Admin123!');
    const res = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.stats).toEqual({
      nbProjets: 0,
      nbTaches: 0,
      nbTachesTerminees: 0,
      nbTachesEnCours: 0,
      nbTachesNonCommencees: 0,
      nbTachesEnRetard: 0,
      nbProjetsTermines: 0,
      repartitionStatuts: { NON_COMMENCEE: 0, EN_COURS: 0, TERMINEE: 0 },
      repartitionPriorites: { FAIBLE: 0, MOYENNE: 0, HAUTE: 0 },
    });
  });

  it('calcule correctement les compteurs et répartitions', async () => {
    const chef = await makeChef();
    const emp = await makeEmploye();
    await makeAdmin();
    const p1 = await createProject({ nom: 'P1', chefProjet: chef._id }); // EN_COURS via tâches
    const p2 = await createProject({
      nom: 'P2',
      chefProjet: chef._id,
      statut: 'TERMINE',
    });

    const now = new Date();
    const past = new Date(now.getTime() - 3 * 86400000); // il y a 3 jours
    const fut = new Date(now.getTime() + 30 * 86400000); // dans 30 jours

    await createTask({ projet: p1._id, titre: 'T1', statut: 'TERMINEE', priorite: 'HAUTE', dateLimite: fut, employe: emp._id });
    await createTask({ projet: p1._id, titre: 'T2', statut: 'EN_COURS', priorite: 'MOYENNE', dateLimite: fut, employe: emp._id });
    await createTask({
      projet: p1._id,
      titre: 'T3',
      statut: 'EN_COURS',
      priorite: 'FAIBLE',
      dateLimite: past, // en retard
      employe: emp._id,
    });
    await createTask({ projet: p2._id, titre: 'T4', statut: 'NON_COMMENCEE', priorite: 'HAUTE', dateLimite: fut });

    const token = await loginAs('admin@test.com', 'Admin123!');
    const res = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    const s = res.body.stats;
    expect(s.nbProjets).toBe(2);
    expect(s.nbTaches).toBe(4);
    expect(s.nbTachesTerminees).toBe(1);
    expect(s.nbTachesEnCours).toBe(2);
    expect(s.nbTachesNonCommencees).toBe(1);
    expect(s.nbTachesEnRetard).toBe(1); // T3
    expect(s.nbProjetsTermines).toBe(1); // P2
    expect(s.repartitionStatuts).toEqual({ NON_COMMENCEE: 1, EN_COURS: 2, TERMINEE: 1 });
    expect(s.repartitionPriorites).toEqual({ FAIBLE: 1, MOYENNE: 1, HAUTE: 2 });
  });

  it('ne compte pas comme en retard une tâche terminée dont la date est dépassée', async () => {
    const chef = await makeChef();
    await makeAdmin();
    const project = await createProject({ chefProjet: chef._id });
    const past = new Date(new Date().getTime() - 5 * 86400000);
    await createTask({ projet: project._id, statut: 'TERMINEE', dateLimite: past });

    const token = await loginAs('admin@test.com', 'Admin123!');
    const res = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${token}`);
    expect(res.body.stats.nbTachesEnRetard).toBe(0);
  });
});
