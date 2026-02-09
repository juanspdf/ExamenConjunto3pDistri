/**
 * Script de migración DDL para PostgreSQL.
 * Crea la tabla "bookings" si no existe.
 *
 * Ejecutar: node src/infrastructure/database/migrate.js
 */
const pool = require('./pool');

const CREATE_TABLE = `
CREATE TABLE IF NOT EXISTS bookings (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       VARCHAR(255) NOT NULL,
  fecha         TIMESTAMPTZ  NOT NULL,
  servicio      VARCHAR(255) NOT NULL,
  estado        VARCHAR(20)  NOT NULL DEFAULT 'activo'
                CHECK (estado IN ('activo', 'cancelada')),
  cancelada_en  TIMESTAMPTZ  DEFAULT NULL,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bookings_user_id ON bookings (user_id);
CREATE INDEX IF NOT EXISTS idx_bookings_estado  ON bookings (estado);
CREATE INDEX IF NOT EXISTS idx_bookings_fecha   ON bookings (fecha);
`;

async function migrate() {
  const client = await pool.connect();
  try {
    console.log('⏳ Ejecutando migración...');
    await client.query(CREATE_TABLE);
    console.log('✅ Migración completada – tabla "bookings" lista.');
  } catch (err) {
    console.error('❌ Error en migración:', err);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

migrate();
