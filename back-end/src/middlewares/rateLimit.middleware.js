const rateLimit = require('express-rate-limit');
const config = require('../config/env');

/**
 * Limitation du nombre de tentatives de connexion (sprint 4).
 * 5 tentatives par fenêtre de 15 minutes par adresse IP.
 * Au-delà, renvoie 429 au format d'erreur normalisé.
 * Désactivé en environnement de test (les suites font de nombreuses connexions).
 */
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => config.nodeEnv === 'test',
  handler: (req, res) => {
    res.status(429).json({
      error: {
        code: 'TOO_MANY_REQUESTS',
        message: 'Trop de tentatives de connexion. Réessayez plus tard.',
        details: [],
      },
    });
  },
});

module.exports = { loginLimiter };
