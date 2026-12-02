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

async function makeChef(email = 'chef@test.com') {
  return createUser({ email, motDePasse: 'Chef123!', role: 'CHEF_PROJET' });
}
async function makeAdmin() {
  return createUser({ email: 'admin@test.com', motDePasse: 'Admin123!', role: 'ADMIN' });
}
async function makeEmploye(email = 'emp@test.com') {
  return createUser({ email, motDePasse: 'Employe123!', role: 'EMPLOYE' });
}

describe('GET /api/tasks — recherche par titre', () => {
  it('recherche partielle insensible à la casse', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    await createTask({ projet: project._id, titre: 'Authentification JWT' });
    await createTask({ projet: project._id, titre: 'Création projet' });
    await createTask({ projet: project._id, titre: 'autre' });
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await request(app)
      .get('/api/tasks?search=AUTH')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].titre).toBe('Authentification JWT');
  });

  it('renvoie tous les résultats sans search', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    await createTask({ projet: project._id, titre: 'A' });
    await createTask({ projet: project._id, titre: 'B' });
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await request(app).get('/api/tasks').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(2);
    expect(res.body).toHaveProperty('page');
    expect(res.body).toHaveProperty('limit');
    expect(res.body).toHaveProperty('total', 2);
  });
});

describe('GET /api/tasks — filtres combinables', () => {
  it('filtre par projectId', async () => {
    const chef = await makeChef();
    const p1 = await createProject({ nom: 'P1', chefProjet: chef._id });
    const p2 = await createProject({ nom: 'P2', chefProjet: chef._id });
    await createTask({ projet: p1._id, titre: 'T1' });
    await createTask({ projet: p2._id, titre: 'T2' });
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await request(app)
      .get(`/api/tasks?projectId=${p1._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].titre).toBe('T1');
  });

  it('filtre par employeId', async () => {
    const chef = await makeChef();
    const e1 = await makeEmploye('e1@test.com');
    const e2 = await makeEmploye('e2@test.com');
    const project = await createProject({ chefProjet: chef._id });
    await createTask({ projet: project._id, titre: 'T1', employe: e1._id });
    await createTask({ projet: project._id, titre: 'T2', employe: e2._id });
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await request(app)
      .get(`/api/tasks?employeId=${e2._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].titre).toBe('T2');
  });

  it('filtre par statut', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    await createTask({ projet: project._id, titre: 'T1', statut: 'EN_COURS' });
    await createTask({ projet: project._id, titre: 'T2', statut: 'TERMINEE' });
    await createTask({ projet: project._id, titre: 'T3', statut: 'NON_COMMENCEE' });
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await request(app)
      .get('/api/tasks?statut=TERMINEE')
      .set('Authorization', `Bearer ${token}`);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].titre).toBe('T2');
  });

  it('filtre par priorite', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    await createTask({ projet: project._id, titre: 'T1', priorite: 'HAUTE' });
    await createTask({ projet: project._id, titre: 'T2', priorite: 'FAIBLE' });
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await request(app)
      .get('/api/tasks?priorite=HAUTE')
      .set('Authorization', `Bearer ${token}`);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].titre).toBe('T1');
  });

  it('filtre par dateLimiteAvant', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    await createTask({ projet: project._id, titre: 'T1', dateLimite: new Date('2025-03-01') });
    await createTask({ projet: project._id, titre: 'T2', dateLimite: new Date('2025-09-01') });
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await request(app)
      .get('/api/tasks?dateLimiteAvant=2025-06-01')
      .set('Authorization', `Bearer ${token}`);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].titre).toBe('T1');
  });

  it('filtre par dateLimiteApres', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    await createTask({ projet: project._id, titre: 'T1', dateLimite: new Date('2025-03-01') });
    await createTask({ projet: project._id, titre: 'T2', dateLimite: new Date('2025-09-01') });
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await request(app)
      .get('/api/tasks?dateLimiteApres=2025-06-01')
      .set('Authorization', `Bearer ${token}`);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].titre).toBe('T2');
  });

  it('combine plusieurs filtres', async () => {
    const chef = await makeChef();
    const e1 = await makeEmploye('e1@test.com');
    const e2 = await makeEmploye('e2@test.com');
    const project = await createProject({ chefProjet: chef._id });
    await createTask({
      projet: project._id,
      titre: 'API search',
      statut: 'EN_COURS',
      priorite: 'HAUTE',
      employe: e1._id,
    });
    await createTask({
      projet: project._id,
      titre: 'API search',
      statut: 'TERMINEE',
      priorite: 'HAUTE',
      employe: e2._id,
    });
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await request(app)
      .get(`/api/tasks?search=API&statut=EN_COURS&priorite=HAUTE&employeId=${e1._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].employe).toBe(e1._id.toString());
  });
});

describe('GET /api/tasks — tri', () => {
  it('trie par titre ascendant', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    await createTask({ projet: project._id, titre: 'Charlie' });
    await createTask({ projet: project._id, titre: 'Alpha' });
    await createTask({ projet: project._id, titre: 'Bravo' });
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await request(app)
      .get('/api/tasks?sort=titre&order=asc')
      .set('Authorization', `Bearer ${token}`);
    expect(res.body.data.map((t) => t.titre)).toEqual(['Alpha', 'Bravo', 'Charlie']);
  });

  it('trie par priorité ascendante (FAIBLE < MOYENNE < HAUTE)', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    await createTask({ projet: project._id, titre: 'H', priorite: 'HAUTE' });
    await createTask({ projet: project._id, titre: 'F', priorite: 'FAIBLE' });
    await createTask({ projet: project._id, titre: 'M', priorite: 'MOYENNE' });
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await request(app)
      .get('/api/tasks?sort=priorite&order=asc')
      .set('Authorization', `Bearer ${token}`);
    expect(res.body.data.map((t) => t.priorite)).toEqual(['FAIBLE', 'MOYENNE', 'HAUTE']);
  });

  it('trie par dateLimite descendant', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    await createTask({ projet: project._id, titre: 'A', dateLimite: new Date('2025-03-01') });
    await createTask({ projet: project._id, titre: 'B', dateLimite: new Date('2025-09-01') });
    await createTask({ projet: project._id, titre: 'C', dateLimite: new Date('2025-06-01') });
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await request(app)
      .get('/api/tasks?sort=dateLimite&order=desc')
      .set('Authorization', `Bearer ${token}`);
    expect(res.body.data.map((t) => t.titre)).toEqual(['B', 'C', 'A']);
  });
});

describe('GET /api/tasks — pagination', () => {
  it('pagine les résultats', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    for (let i = 0; i < 5; i += 1) {
      await createTask({ projet: project._id, titre: `T${i}` });
    }
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await request(app)
      .get('/api/tasks?page=2&limit=2&sort=titre&order=asc')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.page).toBe(2);
    expect(res.body.limit).toBe(2);
    expect(res.body.total).toBe(5);
    expect(res.body.data.length).toBe(2);
  });

  it('renvoie une page vide au-delà du total', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    await createTask({ projet: project._id, titre: 'T1' });
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await request(app)
      .get('/api/tasks?page=5&limit=10')
      .set('Authorization', `Bearer ${token}`);
    expect(res.body.data).toEqual([]);
    expect(res.body.total).toBe(1);
  });
});

describe('GET /api/tasks — visibilité par rôle', () => {
  it('ADMIN voit toutes les tâches', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    await createTask({ projet: project._id, titre: 'T1' });
    await createTask({ projet: project._id, titre: 'T2' });
    await makeAdmin();
    const token = await loginAs('admin@test.com', 'Admin123!');
    const res = await request(app).get('/api/tasks').set('Authorization', `Bearer ${token}`);
    expect(res.body.data.length).toBe(2);
  });

  it('CHEF_PROJET voit seulement les tâches de ses projets', async () => {
    const chef1 = await makeChef('chef1@test.com');
    await makeChef('chef2@test.com');
    const p1 = await createProject({ nom: 'P1', chefProjet: chef1._id });
    const p2 = await createProject({ nom: 'P2', chefProjet: chef1._id });
    await createTask({ projet: p1._id, titre: 'T1' });
    await createTask({ projet: p2._id, titre: 'T2' });
    const token = await loginAs('chef1@test.com', 'Chef123!');
    const res = await request(app).get('/api/tasks').set('Authorization', `Bearer ${token}`);
    expect(res.body.total).toBe(2);
  });

  it('EMPLOYE voit seulement ses tâches assignées', async () => {
    const chef = await makeChef();
    const emp = await makeEmploye();
    const other = await makeEmploye('other@test.com');
    const project = await createProject({ chefProjet: chef._id });
    await createTask({ projet: project._id, titre: 'T1', employe: emp._id });
    await createTask({ projet: project._id, titre: 'T2', employe: other._id });
    await createTask({ projet: project._id, titre: 'T3' });
    const token = await loginAs('emp@test.com', 'Employe123!');
    const res = await request(app).get('/api/tasks').set('Authorization', `Bearer ${token}`);
    expect(res.body.total).toBe(1);
    expect(res.body.data[0].titre).toBe('T1');
  });
});

describe('GET /api/tasks/mine — moteur de filtres (sprint 3)', () => {
  it('renvoie au format paginé', async () => {
    const chef = await makeChef();
    const emp = await makeEmploye();
    const project = await createProject({ chefProjet: chef._id });
    await createTask({ projet: project._id, titre: 'M1', employe: emp._id });
    const token = await loginAs('emp@test.com', 'Employe123!');
    const res = await request(app).get('/api/tasks/mine').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(1);
    expect(res.body.total).toBe(1);
    expect(res.body).toHaveProperty('page');
    expect(res.body).toHaveProperty('limit');
  });

  it('applique les filtres sur /mine', async () => {
    const chef = await makeChef();
    const emp = await makeEmploye();
    const project = await createProject({ chefProjet: chef._id });
    await createTask({ projet: project._id, titre: 'API truc', employe: emp._id, statut: 'EN_COURS' });
    await createTask({ projet: project._id, titre: 'API truc', employe: emp._id, statut: 'TERMINEE' });
    const token = await loginAs('emp@test.com', 'Employe123!');
    const res = await request(app)
      .get('/api/tasks/mine?search=API&statut=EN_COURS')
      .set('Authorization', `Bearer ${token}`);
    expect(res.body.data.length).toBe(1);
  });

  it('renvoie une page vide pour un chef', async () => {
    await makeChef();
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await request(app).get('/api/tasks/mine').set('Authorization', `Bearer ${token}`);
    expect(res.body.data).toEqual([]);
    expect(res.body.total).toBe(0);
  });
});
