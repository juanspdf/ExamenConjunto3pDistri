/**
 * Pool de conexiones PostgreSQL (Singleton).
 * Principio: Inversión de Dependencias – el pool se inyecta donde haga falta.
 */
const { Pool } = require('pg');
const config = require('../../config');

const pool = new Pool({
  host: config.db.host,
  port: config.db.port,
  database: config.db.name,
  user: config.db.user,
  password: config.db.password,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

pool.on('error', (err) => {
  console.error('❌ Error inesperado en el pool de PostgreSQL:', err);
});

module.exports = pool;
