const mongoose = require('mongoose');

const TASK_STATUSES = ['NON_COMMENCEE', 'EN_COURS', 'TERMINEE'];
const TASK_PRIORITIES = ['FAIBLE', 'MOYENNE', 'HAUTE'];

const taskSchema = new mongoose.Schema(
  {
    titre: {
      type: String,
      required: [true, 'Le titre est requis'],
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    statut: {
      type: String,
      enum: TASK_STATUSES,
      default: 'NON_COMMENCEE',
    },
    priorite: {
      type: String,
      enum: TASK_PRIORITIES,
      default: 'MOYENNE',
    },
    dateLimite: {
      type: Date,
      required: [true, 'La date limite est requise'],
    },
    // Projet propriétaire (obligatoire). Une tâche appartient à un seul projet.
    projet: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
    },
    // Employé assigné (facultatif : zéro ou un employé).
    employe: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

// Index sur les champs de référence (visibilité, comptages, suppressions)
// et de recherche/filtrage (sprint 4).
taskSchema.index({ projet: 1 });
taskSchema.index({ employe: 1 });
taskSchema.index({ titre: 'text' }); // recherche partielle par titre
taskSchema.index({ statut: 1 });
taskSchema.index({ priorite: 1 });
taskSchema.index({ dateLimite: 1 });

module.exports = mongoose.model('Task', taskSchema);
module.exports.TASK_STATUSES = TASK_STATUSES;
module.exports.TASK_PRIORITIES = TASK_PRIORITIES;
