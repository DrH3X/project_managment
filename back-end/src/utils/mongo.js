const mongoose = require('mongoose');

/**
 * Convertit une chaîne hexadécimale 24 caractères en ObjectId Mongoose.
 * Retourne la valeur inchangée si c'est déjà un ObjectId.
 * Lève si la chaîne n'est pas un ObjectId valide (utilisé pour les pipelines
 * d'agrégation qui ne castent pas automatiquement).
 */
function toObjectId(value) {
  if (value instanceof mongoose.Types.ObjectId) return value;
  return new mongoose.Types.ObjectId(value);
}

module.exports = { toObjectId };
