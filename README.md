# 📆 ReservasEC

**ReservasEC** es una plataforma fullstack de gestión de reservas desarrollada con una arquitectura de microservicios. Permite a los usuarios registrarse, iniciar sesión, gestionar su perfil, crear y cancelar reservas, y recibir notificaciones. El sistema usa Docker Compose para la mayoría de servicios y **Kubernetes (minikube)** para el booking-service.

## 🚀 Tecnologías principales

- **Frontend:** Next.js + Tailwind CSS
- **Backend (Microservicios):**
  - Auth Service (Node.js + Express + MongoDB)
  - Booking Service (Node.js + Apollo GraphQL + PostgreSQL) — **desplegado en Kubernetes**
  - User Service (Node.js + Express + MongoDB)
  - Notification Service (Node.js + Express + Nodemailer)
- **Bases de datos:** MongoDB (auth, user) · PostgreSQL (booking)
- **Autenticación:** JSON Web Tokens (JWT)
- **Contenedores:** Docker Compose + Kubernetes (minikube)

---

## 🏗️ Arquitectura

```
┌─────────────────────────────────────────────┐
│           Docker Compose                    │
│                                             │
│  frontend :3000                             │
│  auth-service :4000  ──► MongoDB :27017     │
│  user-service :5003  ──► MongoDB :27017     │
│  notification-service :5002                 │
└──────────────┬──────────────────────────────┘
               │ host.minikube.internal
┌──────────────▼──────────────────────────────┐
│           Kubernetes (minikube)              │
│           namespace: reservas-ec            │
│                                             │
│  booking-service :5000 (2 réplicas)         │
│  PostgreSQL :5432 (StatefulSet + PVC)       │
│  Ingress (booking.local)                    │
└─────────────────────────────────────────────┘
```

---

## 📁 Estructura de carpetas

```plaintext
/app-reservas
├── frontend/              # Next.js App
├── auth-service/          # Servicio de autenticación
├── user-service/          # Servicio de usuarios
├── booking-service/       # Servicio de reservas (GraphQL + REST)
├── notification-service/  # Servicio de notificaciones por email
├── k8s/                   # Manifiestos de Kubernetes
│   ├── namespace.yaml     # Namespace reservas-ec
│   ├── secret.yaml        # Credenciales (DB, JWT)
│   ├── configmap.yaml     # Configuración no sensible
│   ├── postgres.yaml      # PostgreSQL StatefulSet + Service
│   ├── booking-deployment.yaml  # Deployment + Service del booking
│   └── ingress.yaml       # Ingress para acceso externo
├── docker-compose.yml     # Orquestación de servicios Docker
└── postman_collection.json # Colección de Postman para pruebas
```

---

## ⚙️ Configuración del entorno

### 1. Clonar el repositorio

```bash
git clone https://github.com/tu-usuario/app-reservas.git
cd app-reservas
```

### 2. Requisitos previos

- [Docker Desktop](https://www.docker.com/products/docker-desktop)
- [minikube](https://minikube.sigs.k8s.io/docs/start/)
- [kubectl](https://kubernetes.io/docs/tasks/tools/)

### 3. Variables de entorno

**Frontend** (`frontend/.env.production.local`):

```bash
NEXT_PUBLIC_API_URL=/api/auth
NEXT_PUBLIC_BOOKING_URL=/api/bookings
NEXT_PUBLIC_USER_URL=/api/users
```

**Backend:** Las variables se configuran en `docker-compose.yml` y en los manifiestos K8s (`k8s/configmap.yaml` y `k8s/secret.yaml`).

---

## 🐳 Levantar servicios con Docker Compose

```bash
# Construir y levantar todos los servicios (excepto booking)
docker compose up -d

# Detener solo booking-service y postgres de Compose (se usan los de K8s)
docker compose stop booking-service postgres
docker compose rm -f booking-service postgres
```

El frontend estará disponible en **http://localhost:3000**

---

## ☸️ Desplegar booking-service en Kubernetes

### 1. Iniciar minikube

```bash
minikube start
```

### 2. Construir la imagen Docker dentro de minikube

```powershell
# PowerShell
minikube docker-env --shell powershell | Invoke-Expression
docker build -t booking-service:latest ./booking-service
```

```bash
# Bash / macOS / Linux
eval $(minikube docker-env)
docker build -t booking-service:latest ./booking-service
```

### 3. Aplicar los manifiestos de Kubernetes

```bash
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/secret.yaml
kubectl apply -f k8s/configmap.yaml
kubectl apply -f k8s/postgres.yaml
kubectl apply -f k8s/booking-deployment.yaml
kubectl apply -f k8s/ingress.yaml
```

### 4. Verificar el despliegue

```bash
# Ver todos los recursos
kubectl get all -n reservas-ec

# Ver logs del booking-service
kubectl logs -l app=booking-service -n reservas-ec --tail=20

# Esperar a que los pods estén listos
kubectl wait --for=condition=ready pod -l app=booking-service -n reservas-ec --timeout=90s
```

### 5. Acceder al booking-service

**Opción A — Port Forward (más simple):**

```bash
kubectl port-forward svc/booking-service 5000:5000 -n reservas-ec
```

Accede en: `http://localhost:5000/graphql`

**Opción B — Ingress (acceso por dominio):**

```bash
# Obtener la IP de minikube
minikube ip

# Agregar al archivo hosts (como administrador)
# Windows: C:\Windows\System32\drivers\etc\hosts
# Linux/Mac: /etc/hosts
# Agregar la línea:
#   <minikube-ip>  booking.local

# Iniciar el tunnel (necesario con Docker driver)
minikube tunnel
```

Accede en: `http://booking.local/graphql`

---

## 🧪 Probar la API

### Importar colección de Postman

1. Abre Postman → **Import** → selecciona `postman_collection.json`
2. Ejecuta **Login** primero (guarda el token automáticamente)
3. Luego ejecuta cualquier request REST o GraphQL

### Flujo de prueba recomendado

```
1. Auth: Register  →  Crea un usuario
2. Auth: Login     →  Obtiene JWT (se guarda en {{TOKEN}})
3. Booking: Crear Reserva (REST o GraphQL)
4. Booking: Listar Reservas
5. Booking: Cancelar Reserva
```

### Endpoints REST (booking-service)

| Método | Endpoint | Descripción |
|--------|----------|-------------|
| `POST` | `/bookings` | Crear reserva |
| `GET` | `/bookings` | Listar reservas del usuario |
| `DELETE` | `/bookings/:id` | Eliminar reserva |
| `PUT` | `/reservas/:id/cancelar` | Cancelar reserva |
| `GET` | `/reservas/proximas` | Próximas reservas activas |
| `GET` | `/healthz` | Health check |
| `GET` | `/readyz` | Readiness check |

### Queries y Mutations GraphQL

```graphql
# Listar reservas
query {
  bookings { id fecha servicio estado fechaFormateada }
}

# Próximas reservas
query {
  upcomingBookings { id fecha servicio estado fechaFormateada }
}

# Crear reserva
mutation {
  createBooking(fecha: "2026-03-15T10:00:00", servicio: "Suite Presidencial") {
    message
    booking { id fecha servicio estado }
  }
}

# Cancelar reserva
mutation {
  cancelBooking(bookingId: "<ID>") {
    message
    booking { id estado canceladaEn }
  }
}

# Eliminar reserva
mutation {
  deleteBooking(bookingId: "<ID>") {
    message
    booking { id }
  }
}
```

---

## 📊 Dashboard de Kubernetes

```bash
minikube dashboard
```

Selecciona el namespace **reservas-ec** para ver Deployments, Pods, Services, etc.

---

## ✅ Funcionalidades principales

- Registro e inicio de sesión de usuarios
- Perfil editable
- Creación y cancelación de reservas (REST + GraphQL)
- Historial de reservas activas y canceladas
- Límite de 5 reservas canceladas visibles por usuario
- Notificaciones por email (reserva y cancelación)
- Health checks para Kubernetes (liveness + readiness probes)
- PostgreSQL con persistencia (PVC) en Kubernetes
- 2 réplicas del booking-service con balanceo de carga

---

## 🛑 Detener todo

```bash
# Detener Docker Compose
docker compose down

# Detener minikube
minikube stop
```
