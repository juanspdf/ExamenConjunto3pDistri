/**
 * Definición del schema GraphQL para booking-service.
 *
 * Types, Queries y Mutations que cubren toda la funcionalidad actual:
 *  - Crear reserva
 *  - Listar reservas del usuario
 *  - Cancelar reserva (ACID)
 *  - Eliminar reserva
 *  - Próximas reservas activas
 */
const gql = require('graphql-tag');

const typeDefs = gql`
  """
  Representa una reserva en el sistema.
  """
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

  """
  Respuesta genérica para operaciones de mutación.
  """
  type BookingResponse {
    message: String!
    booking: Booking
  }

  type Query {
    """
    Listar todas las reservas del usuario autenticado.
    Requiere header Authorization con token válido verificado contra user-service.
    """
    bookings: [Booking!]!

    """
    Listar las próximas 5 reservas activas (fecha >= hoy) del usuario.
    """
    upcomingBookings: [Booking!]!
  }

  type Mutation {
    """
    Crear una nueva reserva.
    - fecha: ISO 8601 (ej: "2026-03-15T10:00:00")
    - servicio: nombre del servicio/hotel
    """
    createBooking(fecha: String!, servicio: String!): BookingResponse!

    """
    Cancelar una reserva existente.
    Cambia estado a 'cancelada', registra canceladaEn, y en una transacción ACID
    mantiene máximo 5 canceladas por usuario eliminando las más antiguas.
    Envía notificación de cancelación a notification-service.
    """
    cancelBooking(bookingId: ID!): BookingResponse!

    """
    Eliminar una reserva por ID (solo si pertenece al usuario autenticado).
    """
    deleteBooking(bookingId: ID!): BookingResponse!
  }
`;

module.exports = typeDefs;
