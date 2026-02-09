/**
 * booking-service – Punto de entrada.
 *
 * Apollo Server 4 sobre Express, persistencia en PostgreSQL.
 * Arquitectura SOLID con capas: resolvers → services → repositories → adapters.
 */
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { ApolloServer } = require('@apollo/server');
const { expressMiddleware } = require('@apollo/server/express4');

const config = require('./config');
const pool = require('./infrastructure/database/pool');
const BookingRepository = require('./infrastructure/repositories/BookingRepository');
const UserClient = require('./infrastructure/adapters/UserClient');
const NotificationClient = require('./infrastructure/adapters/NotificationClient');
const BookingService = require('./services/BookingService');
const typeDefs = require('./graphql/typeDefs');
const createResolvers = require('./graphql/resolvers');
const createRestRouter = require('./infrastructure/routes/restCompat');

async function startServer() {
  /* ── 1. Ejecutar migración automática al arrancar ── */
  const client = await pool.connect();
  try {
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
    await client.query(CREATE_TABLE);
    console.log('✅ Migración/verificación de tabla "bookings" completada.');
  } finally {
    client.release();
  }

  /* ── 2. Inyección de dependencias (Composition Root) ── */
  const bookingRepo = new BookingRepository(pool);
  const userClient = new UserClient();
  const notificationClient = new NotificationClient();

  const bookingService = new BookingService({
    bookingRepository: bookingRepo,
    userClient,
    notificationClient,
  });

  const resolvers = createResolvers(bookingService);

  /* ── 3. Apollo Server ── */
  const apollo = new ApolloServer({
    typeDefs,
    resolvers,
    formatError: (formatted, error) => {
      console.error('GraphQL Error:', error);
      return formatted;
    },
  });

  await apollo.start();

  /* ── 4. Express ── */
  const app = express();
  app.use(cors());
  app.use(express.json());

  // Health-checks para Kubernetes
  app.get('/healthz', async (_req, res) => {
    try {
      await pool.query('SELECT 1');
      res.status(200).json({ status: 'ok' });
    } catch {
      res.status(503).json({ status: 'unhealthy' });
    }
  });

  app.get('/readyz', async (_req, res) => {
    try {
      await pool.query('SELECT 1');
      res.status(200).json({ status: 'ready' });
    } catch {
      res.status(503).json({ status: 'not ready' });
    }
  });

  // REST compatibility layer (para que el frontend existente siga funcionando)
  app.use('/', createRestRouter(bookingService));

  // GraphQL endpoint
  app.use(
    '/graphql',
    expressMiddleware(apollo, {
      context: async ({ req }) => ({ req }),
    })
  );

  app.listen(config.port, () => {
    console.log(`🚀 Booking Service (GraphQL) corriendo en puerto ${config.port}`);
    console.log(`   GraphQL Playground: http://localhost:${config.port}/graphql`);
  });
}

startServer().catch((err) => {
  console.error('❌ Error al iniciar booking-service:', err);
  process.exit(1);
});

