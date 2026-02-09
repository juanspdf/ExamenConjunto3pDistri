# 📆 Booking Service – GraphQL + PostgreSQL

Microservicio de reservas migrado de **REST + MongoDB** a **GraphQL (Apollo Server 4) + PostgreSQL**, con arquitectura **SOLID por capas** y despliegue en **Kubernetes**.

---

## 📁 Estructura del proyecto

```plaintext
booking-service/
├── src/
│   ├── app.js                              # Punto de entrada (Express + Apollo Server)
│   ├── config/
│   │   └── index.js                        # Configuración centralizada (env vars)
│   ├── graphql/
│   │   ├── typeDefs.js                     # Schema GraphQL (Types, Queries, Mutations)
│   │   └── resolvers.js                    # Resolvers (capa de presentación)
│   ├── services/
│   │   └── BookingService.js               # Lógica de negocio / casos de uso
│   └── infrastructure/
│       ├── database/
│       │   ├── pool.js                     # Pool de conexiones PostgreSQL
│       │   └── migrate.js                  # Script de migración DDL
│       ├── repositories/
│       │   └── BookingRepository.js        # Capa de persistencia (queries SQL)
│       └── adapters/
│           ├── UserClient.js               # Adaptador HTTP → user-service
│           └── NotificationClient.js       # Adaptador HTTP → notification-service
├── tests/
│   ├── bookingService.test.js              # Tests unitarios del servicio
│   ├── bookingRepository.test.js           # Tests del repositorio (mock de pool)
│   ├── maxCancelled.test.js                # Test regla de negocio: máx 5 canceladas
│   └── resolvers.test.js                   # Tests de los resolvers GraphQL
├── k8s/                                    # → Manifiestos en /k8s (raíz del proyecto)
├── insomnia_collection.json                # Colección Insomnia para pruebas manuales
├── .env.example                            # Variables de entorno de ejemplo
├── Dockerfile
└── package.json
```

### Principios SOLID aplicados

| Capa | Principio | Descripción |
|------|-----------|-------------|
| `resolvers` | SRP | Solo traduce peticiones GraphQL a llamadas del servicio |
| `BookingService` | SRP + DIP | Orquesta lógica de negocio. Recibe dependencias por constructor |
| `BookingRepository` | SRP + OCP | Solo acceso a datos. Extensible sin modificar el servicio |
| `UserClient` / `NotificationClient` | ISP + DIP | Adaptadores HTTP encapsulados, desacoplados |

---

## ⚙️ Variables de entorno

| Variable | Descripción | Valor por defecto |
|----------|-------------|-------------------|
| `PORT` | Puerto del servicio | `5000` |
| `DB_HOST` | Host PostgreSQL | `localhost` |
| `DB_PORT` | Puerto PostgreSQL | `5432` |
| `DB_NAME` | Nombre de la base de datos | `bookingdb` |
| `DB_USER` | Usuario PostgreSQL | `postgres` |
| `DB_PASSWORD` | Contraseña PostgreSQL | `postgres` |
| `JWT_SECRET` | Secreto JWT (compartido con auth-service) | `supersecretkey` |
| `USER_SERVICE_URL` | URL de user-service | `http://user-service:5003` |
| `NOTIFICATION_SERVICE_URL` | URL de notification-service | `http://notification-service:5002` |

---

## 🚀 Ejecución local

### Opción 1: Docker Compose (recomendado)

Desde la raíz del proyecto (`app-reservas/`):

```bash
# Construir e iniciar todos los servicios (incluye PostgreSQL)
docker-compose up --build
```

El servicio estará disponible en: **http://localhost:5000/graphql**

### Opción 2: Solo booking-service + PostgreSQL

```bash
# 1. Iniciar PostgreSQL (si no lo tienes)
docker run -d --name pg-booking \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=bookingdb \
  -p 5432:5432 postgres:16-alpine

# 2. Copiar y ajustar variables de entorno
cp .env.example .env

# 3. Instalar dependencias
cd booking-service
npm install

# 4. Ejecutar migración (opcional, se ejecuta al arrancar)
npm run migrate

# 5. Iniciar el servicio
npm run dev
```

### Ejecutar tests

```bash
cd booking-service
npm test
```

---

## 🗄️ Esquema relacional (PostgreSQL)

```sql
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

-- Índices para rendimiento
CREATE INDEX IF NOT EXISTS idx_bookings_user_id ON bookings (user_id);
CREATE INDEX IF NOT EXISTS idx_bookings_estado  ON bookings (estado);
CREATE INDEX IF NOT EXISTS idx_bookings_fecha   ON bookings (fecha);
```

La migración se ejecuta **automáticamente** al arrancar el servicio, y también puede ejecutarse manualmente: `npm run migrate`.

---

## 📡 Operaciones GraphQL

### Schema

```graphql
type Booking {
  id: ID!
  userId: String!
  fecha: String!
  servicio: String!
  estado: String!
  canceladaEn: String
  fechaFormateada: String!
  createdAt: String!
  updatedAt: String!
}

type BookingResponse {
  message: String!
  booking: Booking
}

type Query {
  bookings: [Booking!]!
  upcomingBookings: [Booking!]!
}

type Mutation {
  createBooking(fecha: String!, servicio: String!): BookingResponse!
  cancelBooking(bookingId: ID!): BookingResponse!
  deleteBooking(bookingId: ID!): BookingResponse!
}
```

### Ejemplos de operaciones

> **Todas las operaciones requieren el header:**
> ```
> Authorization: Bearer <JWT_TOKEN>
> ```

#### 1. Crear reserva

```graphql
mutation {
  createBooking(fecha: "2026-04-15T10:00:00", servicio: "Hotel Quito") {
    message
    booking {
      id
      userId
      servicio
      estado
      fechaFormateada
    }
  }
}
```

#### 2. Listar reservas del usuario

```graphql
query {
  bookings {
    id
    userId
    fecha
    servicio
    estado
    canceladaEn
    fechaFormateada
    createdAt
    updatedAt
  }
}
```

#### 3. Cancelar reserva

```graphql
mutation {
  cancelBooking(bookingId: "uuid-de-la-reserva") {
    message
    booking {
      id
      estado
      canceladaEn
      fechaFormateada
    }
  }
}
```

#### 4. Eliminar reserva

```graphql
mutation {
  deleteBooking(bookingId: "uuid-de-la-reserva") {
    message
    booking {
      id
      servicio
    }
  }
}
```

#### 5. Próximas reservas activas (top 5)

```graphql
query {
  upcomingBookings {
    id
    servicio
    fecha
    estado
    fechaFormateada
  }
}
```

---

## 🔐 Validación de usuario con user-service

El booking-service **NO usa JWT directamente** para autorizar (opcionalmente configurable). En su lugar:

1. Cada operación GraphQL extrae el `Bearer token` del header `Authorization`.
2. El `UserClient` (adaptador HTTP) envía una petición `GET /users/me` al **user-service** con ese mismo token.
3. El user-service verifica el JWT y retorna los datos del usuario (`_id`, `nombre`, `email`).
4. Si user-service responde `401/403` → se rechaza la operación con `UNAUTHORIZED`.
5. Si user-service responde `404` → se rechaza con `USER_NOT_FOUND`.
6. Si user-service no responde → se rechaza con `USER_SERVICE_UNAVAILABLE`.

**Flujo simplificado:**

```
Cliente → [Authorization: Bearer JWT] → booking-service (GraphQL)
              ↓
         UserClient → GET /users/me → user-service
              ↓
         user-service verifica JWT → retorna { _id, nombre, email }
              ↓
         booking-service usa _id como userId para todas las operaciones
```

Esto garantiza que **solo usuarios válidos** (registrados y con sesión activa) pueden operar sobre reservas.

---

## ☸️ Despliegue en Kubernetes

Los manifiestos se encuentran en la carpeta `/k8s` de la raíz del proyecto.

### Archivos

| Archivo | Contenido |
|---------|-----------|
| `namespace.yaml` | Namespace `reservas-ec` |
| `configmap.yaml` | Variables no sensibles (PORT, DB_HOST, URLs de servicios) |
| `secret.yaml` | Credenciales (DB_USER, DB_PASSWORD, JWT_SECRET) en base64 |
| `postgres.yaml` | StatefulSet + PVC + Service headless para PostgreSQL |
| `booking-deployment.yaml` | Deployment (2 réplicas) + Service ClusterIP |

### Desplegar

```bash
# 1. Construir la imagen Docker
docker build -t booking-service:latest ./booking-service

# 2. (Opcional) Subir a registry
docker tag booking-service:latest <tu-registry>/booking-service:v2
docker push <tu-registry>/booking-service:v2

# 3. Aplicar manifiestos en orden
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/configmap.yaml
kubectl apply -f k8s/secret.yaml
kubectl apply -f k8s/postgres.yaml
kubectl apply -f k8s/booking-deployment.yaml

# 4. Verificar estado
kubectl get all -n reservas-ec

# 5. Ver logs del booking-service
kubectl logs -n reservas-ec deployment/booking-service

# 6. Port-forward para acceso local
kubectl port-forward -n reservas-ec svc/booking-service 5000:5000
```

### Healthchecks

| Endpoint | Tipo | Propósito |
|----------|------|-----------|
| `GET /healthz` | Liveness | Verifica que el servicio y la DB están vivos |
| `GET /readyz` | Readiness | Verifica que el servicio puede recibir tráfico |

Ambos endpoints ejecutan `SELECT 1` contra PostgreSQL y retornan `200 OK` o `503`.

---

## 🧪 Tests

```bash
cd booking-service
npm test
```

### Cobertura de tests

| Archivo | Cobertura |
|---------|-----------|
| `bookingService.test.js` | Crear, listar, cancelar, eliminar, próximas reservas |
| `bookingRepository.test.js` | CRUD, transacción ACID (BEGIN/COMMIT/ROLLBACK) |
| `maxCancelled.test.js` | Regla de negocio: máximo 5 canceladas (OFFSET 5 en purga) |
| `resolvers.test.js` | Todos los resolvers (queries + mutations) |

### Colección Insomnia

Importar `insomnia_collection.json` en Insomnia para pruebas manuales de todas las operaciones GraphQL.

---

## 🔄 Transacción ACID – Cancelación

La cancelación de una reserva se ejecuta en una **transacción PostgreSQL**:

```
BEGIN
  → UPDATE booking SET estado='cancelada', cancelada_en=NOW()
  → DELETE canceladas excedentes (mantener solo 5 más recientes, OFFSET 5)
COMMIT
```

Si cualquier paso falla → `ROLLBACK` automático. Esto garantiza consistencia: nunca se cancela una reserva sin aplicar la regla de negocio del límite.
