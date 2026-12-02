const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const config = require('./config/env');
const routes = require('./routes');
const { errorHandler, notFoundHandler } = require('./middlewares/error.middleware');

const app = express();

// Sécurité (sprint 4) : en-têtes HTTP de protection via helmet.
app.use(helmet());

// CORS strict : limité à l'origine du front-end uniquement.
app.use(cors({ origin: config.frontendUrl, credentials: true }));

// Parsing JSON avec taille des requêtes limitée.
app.use(express.json({ limit: '1mb' }));

// Routes API.
app.use('/api', routes);

// Gestion des routes inconnues et des erreurs.
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
