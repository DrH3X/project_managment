require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const config = require('../src/config/env');
const User = require('../src/models/user.model');
const Project = require('../src/models/project.model');
const Task = require('../src/models/task.model');

/**
 * Données de démonstration (sprint 4) : utilisateurs de chaque rôle,
 * projets et tâches illustrant les différents statuts, priorités et
 * cas de retard. Utile pour tester le tableau de bord.
 *
 * Comptes (mêmes mots de passe que le seed de base) :
 *   ADMIN        : admin@plateforme.local        / Admin123!
 *   CHEF_PROJET  : chef@plateforme.local         / Chef123!
 *   EMPLOYE      : employe1@plateforme.local     / Employe123!
 *   EMPLOYE      : employe2@plateforme.local     / Employe123!
 */

const demoUsers = [
  { nom: 'Admin', prenom: 'Système', email: 'admin@plateforme.local', motDePasse: 'Admin123!', role: 'ADMIN' },
  { nom: 'Dupont', prenom: 'Marie', email: 'chef@plateforme.local', motDePasse: 'Chef123!', role: 'CHEF_PROJET' },
  { nom: 'Martin', prenom: 'Paul', email: 'employe1@plateforme.local', motDePasse: 'Employe123!', role: 'EMPLOYE' },
  { nom: 'Bernard', prenom: 'Sophie', email: 'employe2@plateforme.local', motDePasse: 'Employe123!', role: 'EMPLOYE' },
];

async function hashPassword(plain) {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(plain, salt);
}

async function run() {
  if (!config.mongodbUri) {
    console.error('Erreur : MONGODB_URI est manquant. Copiez .env.example en .env et configurez-le.');
    process.exit(1);
  }

  await mongoose.connect(config.mongodbUri);
  console.log('Connecté à MongoDB');

  // Nettoyage complet.
  await Promise.all([User.deleteMany({}), Project.deleteMany({}), Task.deleteMany({})]);

  // Utilisateurs.
  const users = {};
  for (const u of demoUsers) {
    const motDePasse = await hashPassword(u.motDePasse);
    users[u.role] = await User.create({ ...u, motDePasse });
  }
  const chef = users.CHEF_PROJET;
  const emp1 = users.EMPLOYE;

  const now = new Date();
  const past = (days) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
  const future = (days) => new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

  // Projets (propriétaire = chef).
  const p1 = await Project.create({
    nom: 'Refonte site web',
    description: 'Refonte complète du site vitrine',
    dateDebut: past(30),
    dateFin: future(60),
    statut: 'EN_COURS',
    chefProjet: chef._id,
  });
  const p2 = await Project.create({
    nom: 'Application mobile',
    description: 'Application mobile interne',
    dateDebut: past(10),
    dateFin: future(90),
    statut: 'EN_COURS',
    chefProjet: chef._id,
  });
  const p3 = await Project.create({
    nom: 'Migration base de données',
    description: 'Migration vers MongoDB 7',
    dateDebut: future(5),
    dateFin: future(40),
    statut: 'NON_COMMENCE',
    chefProjet: chef._id,
  });
  void p3; // projet de démonstration sans tâche (NON_COMMENCE)

  // Tâches du projet 1 (variété de statuts/priorités, une en retard).
  await Task.create({
    titre: 'Maquettes UX',
    description: 'Définir les maquettes',
    statut: 'TERMINEE',
    priorite: 'HAUTE',
    dateLimite: past(5),
    projet: p1._id,
    employe: emp1._id,
  });
  await Task.create({
    titre: 'Intégration HTML/CSS',
    description: 'Intégrer les pages',
    statut: 'EN_COURS',
    priorite: 'MOYENNE',
    dateLimite: future(20),
    projet: p1._id,
    employe: emp1._id,
  });
  await Task.create({
    titre: 'Tâche en retard',
    description: 'Date limite dépassée et non terminée',
    statut: 'EN_COURS',
    priorite: 'HAUTE',
    dateLimite: past(3), // en retard
    projet: p1._id,
    employe: emp1._id,
  });
  await Task.create({
    titre: 'Tests fonctionnels',
    description: 'Plan de tests',
    statut: 'NON_COMMENCEE',
    priorite: 'FAIBLE',
    dateLimite: future(45),
    projet: p1._id,
    employe: null,
  });

  // Tâches du projet 2.
  await Task.create({
    titre: 'API REST',
    description: 'Endpoints mobile',
    statut: 'EN_COURS',
    priorite: 'HAUTE',
    dateLimite: future(30),
    projet: p2._id,
    employe: emp1._id,
  });
  await Task.create({
    titre: 'Écran de connexion',
    description: 'Login mobile',
    statut: 'NON_COMMENCEE',
    priorite: 'MOYENNE',
    dateLimite: future(50),
    projet: p2._id,
    employe: null,
  });

  console.log('Données de démonstration insérées :');
  console.log(`  - ${await User.countDocuments()} utilisateurs`);
  console.log(`  - ${await Project.countDocuments()} projets`);
  console.log(`  - ${await Task.countDocuments()} tâches`);
  console.log('Comptes de test :');
  demoUsers.forEach((u) => console.log(`    ${u.role.padEnd(11)} ${u.email} / ${u.motDePasse}`));

  await mongoose.disconnect();
  process.exit(0);
}

run().catch((err) => {
  console.error('Erreur lors du seed de démonstration :', err.message);
  process.exit(1);
});
