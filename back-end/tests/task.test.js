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

describe('POST /api/projects/:projectId/tasks (création)', () => {
  it('le chef propriétaire crée une tâche (201)', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await request(app)
      .post(`/api/projects/${project._id}/tasks`)
      .set('Authorization', `Bearer ${token}`)
      .send({ titre: 'Tâche 1', description: 'Desc', priorite: 'HAUTE', dateLimite: '2025-06-15' });
    expect(res.status).toBe(201);
    expect(res.body.task.id).toBeDefined();
    expect(res.body.task.titre).toBe('Tâche 1');
    expect(res.body.task.statut).toBe('NON_COMMENCEE');
    expect(res.body.task.priorite).toBe('HAUTE');
    expect(res.body.task.projet).toBe(project._id.toString());
    expect(res.body.task.employe).toBeNull();
  });

  it('force le statut à NON_COMMENCEE même si un statut est envoyé', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await request(app)
      .post(`/api/projects/${project._id}/tasks`)
      .set('Authorization', `Bearer ${token}`)
      .send({ titre: 'T', dateLimite: '2025-06-15', statut: 'TERMINEE' });
    expect(res.status).toBe(201);
    expect(res.body.task.statut).toBe('NON_COMMENCEE');
  });

  it('ADMIN ne peut pas créer de tâche (403)', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    await makeAdmin();
    const token = await loginAs('admin@test.com', 'Admin123!');
    const res = await request(app)
      .post(`/api/projects/${project._id}/tasks`)
      .set('Authorization', `Bearer ${token}`)
      .send({ titre: 'T', dateLimite: '2025-06-15' });
    expect(res.status).toBe(403);
  });

  it('un autre chef de projet ne peut pas créer (403)', async () => {
    const chef1 = await makeChef('chef1@test.com');
    await makeChef('chef2@test.com');
    const project = await createProject({ chefProjet: chef1._id });
    const token = await loginAs('chef2@test.com', 'Chef123!');
    const res = await request(app)
      .post(`/api/projects/${project._id}/tasks`)
      .set('Authorization', `Bearer ${token}`)
      .send({ titre: 'T', dateLimite: '2025-06-15' });
    expect(res.status).toBe(403);
  });

  it('renvoie 422 DEADLINE_OUT_OF_PROJECT si dateLimite hors projet', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await request(app)
      .post(`/api/projects/${project._id}/tasks`)
      .set('Authorization', `Bearer ${token}`)
      .send({ titre: 'T', dateLimite: '2024-12-31' });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('DEADLINE_OUT_OF_PROJECT');
  });

  it('accepte dateLimite === dateDebut (borne incluse)', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await request(app)
      .post(`/api/projects/${project._id}/tasks`)
      .set('Authorization', `Bearer ${token}`)
      .send({ titre: 'T', dateLimite: '2025-01-01' });
    expect(res.status).toBe(201);
  });

  it('renvoie 404 si le projet n\'existe pas', async () => {
    await makeChef();
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await request(app)
      .post('/api/projects/64b7f8c2a1d3e4f5a6b7c8d9/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({ titre: 'T', dateLimite: '2025-06-15' });
    expect(res.status).toBe(404);
  });

  it('renvoie 400 si le titre est manquant', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await request(app)
      .post(`/api/projects/${project._id}/tasks`)
      .set('Authorization', `Bearer ${token}`)
      .send({ dateLimite: '2025-06-15' });
    expect(res.status).toBe(400);
  });
});

describe('GET /api/projects/:projectId/tasks (liste)', () => {
  it('le propriétaire voit toutes les tâches du projet', async () => {
    const chef = await makeChef();
    const emp = await makeEmploye();
    const project = await createProject({ chefProjet: chef._id });
    await createTask({ projet: project._id, titre: 'T1' });
    await createTask({ projet: project._id, titre: 'T2', employe: emp._id });
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await request(app)
      .get(`/api/projects/${project._id}/tasks`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(2);
  });

  it('ADMIN voit toutes les tâches du projet', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    await createTask({ projet: project._id, titre: 'T1' });
    await makeAdmin();
    const token = await loginAs('admin@test.com', 'Admin123!');
    const res = await request(app)
      .get(`/api/projects/${project._id}/tasks`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(1);
  });

  it('EMPLOYE voit seulement ses tâches dans le projet', async () => {
    const chef = await makeChef();
    const emp = await makeEmploye('emp1@test.com');
    const other = await makeEmploye('emp2@test.com');
    const project = await createProject({ chefProjet: chef._id });
    await createTask({ projet: project._id, titre: 'T1', employe: emp._id });
    await createTask({ projet: project._id, titre: 'T2', employe: other._id });
    const token = await loginAs('emp1@test.com', 'Employe123!');
    const res = await request(app)
      .get(`/api/projects/${project._id}/tasks`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].titre).toBe('T1');
  });

  it('EMPLOYE sans tâche dans le projet reçoit 403', async () => {
    const chef = await makeChef();
    await makeEmploye();
    const project = await createProject({ chefProjet: chef._id });
    await createTask({ projet: project._id, titre: 'T1' });
    const token = await loginAs('emp@test.com', 'Employe123!');
    const res = await request(app)
      .get(`/api/projects/${project._id}/tasks`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
  });
});

describe('GET /api/tasks/mine', () => {
  it('renvoie les tâches de l\'employé connecté', async () => {
    const chef = await makeChef();
    const emp = await makeEmploye();
    const other = await makeEmploye('emp2@test.com');
    const project = await createProject({ chefProjet: chef._id });
    await createTask({ projet: project._id, titre: 'M1', employe: emp._id });
    await createTask({ projet: project._id, titre: 'M2', employe: emp._id });
    await createTask({ projet: project._id, titre: 'O1', employe: other._id });
    const token = await loginAs('emp@test.com', 'Employe123!');
    const res = await request(app).get('/api/tasks/mine').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(2);
    expect(res.body.data.every((t) => t.employe === emp._id.toString())).toBe(true);
  });

  it('renvoie une liste vide pour un employé sans tâche', async () => {
    await makeEmploye();
    const token = await loginAs('emp@test.com', 'Employe123!');
    const res = await request(app).get('/api/tasks/mine').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });

  it('renvoie une liste vide pour un chef de projet', async () => {
    await makeChef();
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await request(app).get('/api/tasks/mine').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });
});

describe('GET /api/tasks/:id', () => {
  it('le propriétaire voit la tâche', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    const task = await createTask({ projet: project._id });
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await request(app)
      .get(`/api/tasks/${task._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.task.id).toBe(task._id.toString());
  });

  it('ADMIN voit la tâche', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    const task = await createTask({ projet: project._id });
    await makeAdmin();
    const token = await loginAs('admin@test.com', 'Admin123!');
    const res = await request(app)
      .get(`/api/tasks/${task._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('l\'employé assigné voit sa tâche', async () => {
    const chef = await makeChef();
    const emp = await makeEmploye();
    const project = await createProject({ chefProjet: chef._id });
    const task = await createTask({ projet: project._id, employe: emp._id });
    const token = await loginAs('emp@test.com', 'Employe123!');
    const res = await request(app)
      .get(`/api/tasks/${task._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('un employé non assigné n\'y a pas accès (403)', async () => {
    const chef = await makeChef();
    await makeEmploye();
    const project = await createProject({ chefProjet: chef._id });
    const task = await createTask({ projet: project._id });
    const token = await loginAs('emp@test.com', 'Employe123!');
    const res = await request(app)
      .get(`/api/tasks/${task._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
  });

  it('renvoie 404 si introuvable', async () => {
    await makeChef();
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await request(app)
      .get('/api/tasks/64b7f8c2a1d3e4f5a6b7c8d9')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(404);
  });
});

describe('PUT /api/tasks/:id', () => {
  it('le propriétaire modifie la tâche', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    const task = await createTask({ projet: project._id });
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await request(app)
      .put(`/api/tasks/${task._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ titre: 'Renommée', priorite: 'HAUTE' });
    expect(res.status).toBe(200);
    expect(res.body.task.titre).toBe('Renommée');
    expect(res.body.task.priorite).toBe('HAUTE');
  });

  it('renvoie 422 si la nouvelle dateLimite sort du projet', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    const task = await createTask({ projet: project._id });
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await request(app)
      .put(`/api/tasks/${task._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ dateLimite: '2026-01-01' });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('DEADLINE_OUT_OF_PROJECT');
  });

  it('ADMIN ne peut pas modifier (403)', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    const task = await createTask({ projet: project._id });
    await makeAdmin();
    const token = await loginAs('admin@test.com', 'Admin123!');
    const res = await request(app)
      .put(`/api/tasks/${task._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ titre: 'X' });
    expect(res.status).toBe(403);
  });

  it('l\'employé assigné ne peut pas modifier (403)', async () => {
    const chef = await makeChef();
    const emp = await makeEmploye();
    const project = await createProject({ chefProjet: chef._id });
    const task = await createTask({ projet: project._id, employe: emp._id });
    const token = await loginAs('emp@test.com', 'Employe123!');
    const res = await request(app)
      .put(`/api/tasks/${task._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ titre: 'X' });
    expect(res.status).toBe(403);
  });

  it('renvoie 400 si aucun champ fourni', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    const task = await createTask({ projet: project._id });
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await request(app)
      .put(`/api/tasks/${task._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(res.status).toBe(400);
  });
});

describe('DELETE /api/tasks/:id', () => {
  it('le propriétaire supprime la tâche (204)', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    const task = await createTask({ projet: project._id });
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await request(app)
      .delete(`/api/tasks/${task._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(204);
  });

  it('ADMIN ne peut pas supprimer (403)', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    const task = await createTask({ projet: project._id });
    await makeAdmin();
    const token = await loginAs('admin@test.com', 'Admin123!');
    const res = await request(app)
      .delete(`/api/tasks/${task._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
  });
});

describe('PATCH /api/tasks/:id/assign', () => {
  it('le propriétaire affecte un employé', async () => {
    const chef = await makeChef();
    const emp = await makeEmploye();
    const project = await createProject({ chefProjet: chef._id });
    const task = await createTask({ projet: project._id });
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await request(app)
      .patch(`/api/tasks/${task._id}/assign`)
      .set('Authorization', `Bearer ${token}`)
      .send({ employeId: emp._id.toString() });
    expect(res.status).toBe(200);
    expect(res.body.task.employe).toBe(emp._id.toString());
  });

  it('le propriétaire désaffecte avec null', async () => {
    const chef = await makeChef();
    const emp = await makeEmploye();
    const project = await createProject({ chefProjet: chef._id });
    const task = await createTask({ projet: project._id, employe: emp._id });
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await request(app)
      .patch(`/api/tasks/${task._id}/assign`)
      .set('Authorization', `Bearer ${token}`)
      .send({ employeId: null });
    expect(res.status).toBe(200);
    expect(res.body.task.employe).toBeNull();
  });

  it('renvoie 422 si l\'employé n\'existe pas', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    const task = await createTask({ projet: project._id });
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await request(app)
      .patch(`/api/tasks/${task._id}/assign`)
      .set('Authorization', `Bearer ${token}`)
      .send({ employeId: '64b7f8c2a1d3e4f5a6b7c8d9' });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('EMPLOYEE_NOT_FOUND');
  });

  it('renvoie 422 si l\'utilisateur n\'est pas un employé', async () => {
    const chef = await makeChef();
    const otherChef = await makeChef('chef2@test.com');
    const project = await createProject({ chefProjet: chef._id });
    const task = await createTask({ projet: project._id });
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await request(app)
      .patch(`/api/tasks/${task._id}/assign`)
      .set('Authorization', `Bearer ${token}`)
      .send({ employeId: otherChef._id.toString() });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('USER_NOT_EMPLOYEE');
  });

  it('un autre chef ne peut pas affecter (403)', async () => {
    const chef1 = await makeChef('chef1@test.com');
    await makeChef('chef2@test.com');
    const emp = await makeEmploye();
    const project = await createProject({ chefProjet: chef1._id });
    const task = await createTask({ projet: project._id });
    const token = await loginAs('chef2@test.com', 'Chef123!');
    const res = await request(app)
      .patch(`/api/tasks/${task._id}/assign`)
      .set('Authorization', `Bearer ${token}`)
      .send({ employeId: emp._id.toString() });
    expect(res.status).toBe(403);
  });
});

describe('PATCH /api/tasks/:id/status', () => {
  it('le propriétaire change le statut', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    const task = await createTask({ projet: project._id });
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await request(app)
      .patch(`/api/tasks/${task._id}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ statut: 'EN_COURS' });
    expect(res.status).toBe(200);
    expect(res.body.task.statut).toBe('EN_COURS');
  });

  it('l\'employé assigné change le statut de sa tâche', async () => {
    const chef = await makeChef();
    const emp = await makeEmploye();
    const project = await createProject({ chefProjet: chef._id });
    const task = await createTask({ projet: project._id, employe: emp._id });
    const token = await loginAs('emp@test.com', 'Employe123!');
    const res = await request(app)
      .patch(`/api/tasks/${task._id}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ statut: 'TERMINEE' });
    expect(res.status).toBe(200);
    expect(res.body.task.statut).toBe('TERMINEE');
  });

  it('un employé non assigné ne peut pas changer le statut (403)', async () => {
    const chef = await makeChef();
    await makeEmploye();
    const project = await createProject({ chefProjet: chef._id });
    const task = await createTask({ projet: project._id });
    const token = await loginAs('emp@test.com', 'Employe123!');
    const res = await request(app)
      .patch(`/api/tasks/${task._id}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ statut: 'EN_COURS' });
    expect(res.status).toBe(403);
  });

  it('ADMIN ne peut pas changer le statut (403, consultation seule)', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    const task = await createTask({ projet: project._id });
    await makeAdmin();
    const token = await loginAs('admin@test.com', 'Admin123!');
    const res = await request(app)
      .patch(`/api/tasks/${task._id}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ statut: 'EN_COURS' });
    expect(res.status).toBe(403);
  });

  it('renvoie 400 pour un statut invalide', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    const task = await createTask({ projet: project._id });
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await request(app)
      .patch(`/api/tasks/${task._id}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ statut: 'INVALIDE' });
    expect(res.status).toBe(400);
  });
});

describe('PATCH /api/tasks/:id/priority', () => {
  it('le propriétaire change la priorité', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    const task = await createTask({ projet: project._id });
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await request(app)
      .patch(`/api/tasks/${task._id}/priority`)
      .set('Authorization', `Bearer ${token}`)
      .send({ priorite: 'HAUTE' });
    expect(res.status).toBe(200);
    expect(res.body.task.priorite).toBe('HAUTE');
  });

  it('l\'employé assigné ne peut pas changer la priorité (403)', async () => {
    const chef = await makeChef();
    const emp = await makeEmploye();
    const project = await createProject({ chefProjet: chef._id });
    const task = await createTask({ projet: project._id, employe: emp._id });
    const token = await loginAs('emp@test.com', 'Employe123!');
    const res = await request(app)
      .patch(`/api/tasks/${task._id}/priority`)
      .set('Authorization', `Bearer ${token}`)
      .send({ priorite: 'HAUTE' });
    expect(res.status).toBe(403);
  });

  it('ADMIN ne peut pas changer la priorité (403)', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    const task = await createTask({ projet: project._id });
    await makeAdmin();
    const token = await loginAs('admin@test.com', 'Admin123!');
    const res = await request(app)
      .patch(`/api/tasks/${task._id}/priority`)
      .set('Authorization', `Bearer ${token}`)
      .send({ priorite: 'HAUTE' });
    expect(res.status).toBe(403);
  });
});

describe('Règle de suppression : projet avec tâches (PROJECT_HAS_TASKS)', () => {
  it('bloque la suppression d\'un projet ayant des tâches (409)', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    await createTask({ projet: project._id });
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await request(app)
      .delete(`/api/projects/${project._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('PROJECT_HAS_TASKS');
  });

  it('autorise la suppression d\'un projet sans tâche (204)', async () => {
    const chef = await makeChef();
    const project = await createProject({ chefProjet: chef._id });
    const token = await loginAs('chef@test.com', 'Chef123!');
    const res = await request(app)
      .delete(`/api/projects/${project._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(204);
  });
});

describe('Règle de suppression : employé avec tâches actives (EMPLOYEE_HAS_ACTIVE_TASKS)', () => {
  it('bloque la suppression d\'un employé avec tâche NON_COMMENCEE (409)', async () => {
    const chef = await makeChef();
    const emp = await makeEmploye();
    const project = await createProject({ chefProjet: chef._id });
    await createTask({ projet: project._id, employe: emp._id, statut: 'NON_COMMENCEE' });
    await makeAdmin();
    const token = await loginAs('admin@test.com', 'Admin123!');
    const res = await request(app)
      .delete(`/api/users/${emp._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMPLOYEE_HAS_ACTIVE_TASKS');
  });

  it('bloque la suppression d\'un employé avec tâche EN_COURS (409)', async () => {
    const chef = await makeChef();
    const emp = await makeEmploye();
    const project = await createProject({ chefProjet: chef._id });
    await createTask({ projet: project._id, employe: emp._id, statut: 'EN_COURS' });
    await makeAdmin();
    const token = await loginAs('admin@test.com', 'Admin123!');
    const res = await request(app)
      .delete(`/api/users/${emp._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(409);
  });

  it('autorise la suppression d\'un employé dont toutes les tâches sont TERMINEE', async () => {
    const chef = await makeChef();
    const emp = await makeEmploye();
    const project = await createProject({ chefProjet: chef._id });
    await createTask({ projet: project._id, employe: emp._id, statut: 'TERMINEE' });
    await makeAdmin();
    const token = await loginAs('admin@test.com', 'Admin123!');
    const res = await request(app)
      .delete(`/api/users/${emp._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(204);
  });
});

describe('Visibilité des projets pour EMPLOYE (complétée au sprint 2)', () => {
  it('l\'employé voit les projets où il a une tâche assignée', async () => {
    const chef = await makeChef();
    const emp = await makeEmploye();
    const p1 = await createProject({ nom: 'P1', chefProjet: chef._id });
    await createProject({ nom: 'P2', chefProjet: chef._id });
    await createTask({ projet: p1._id, employe: emp._id });
    const token = await loginAs('emp@test.com', 'Employe123!');
    const res = await request(app).get('/api/projects').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].nom).toBe('P1');
  });

  it('l\'employé accède au détail d\'un projet où il participe', async () => {
    const chef = await makeChef();
    const emp = await makeEmploye();
    const project = await createProject({ chefProjet: chef._id });
    await createTask({ projet: project._id, employe: emp._id });
    const token = await loginAs('emp@test.com', 'Employe123!');
    const res = await request(app)
      .get(`/api/projects/${project._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  it('l\'employé n\'accède pas au détail d\'un projet sans tâche (403)', async () => {
    const chef = await makeChef();
    await makeEmploye();
    const project = await createProject({ chefProjet: chef._id });
    const token = await loginAs('emp@test.com', 'Employe123!');
    const res = await request(app)
      .get(`/api/projects/${project._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
  });
});
