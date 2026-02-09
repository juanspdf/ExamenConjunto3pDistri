/**
 * Resolvers de GraphQL – Capa de presentación.
 *
 * Principio de Responsabilidad Única: solo traduce peticiones GraphQL
 * a llamadas del BookingService. Sin lógica de negocio aquí.
 */

/**
 * Extrae el token JWT del contexto de Apollo.
 */
function extractToken(context) {
  const auth = context.req?.headers?.authorization || '';
  if (!auth.startsWith('Bearer ')) return null;
  return auth.split(' ')[1];
}

/**
 * Crea los resolvers inyectando el bookingService.
 * @param {import('../services/BookingService')} bookingService
 */
function createResolvers(bookingService) {
  return {
    Query: {
      bookings: async (_parent, _args, context) => {
        const token = extractToken(context);
        return bookingService.listBookings({ token });
      },

      upcomingBookings: async (_parent, _args, context) => {
        const token = extractToken(context);
        return bookingService.upcomingBookings({ token });
      },
    },

    Mutation: {
      createBooking: async (_parent, { fecha, servicio }, context) => {
        const token = extractToken(context);
        const booking = await bookingService.createBooking({ token, fecha, servicio });
        return { message: 'Reserva creada', booking };
      },

      cancelBooking: async (_parent, { bookingId }, context) => {
        const token = extractToken(context);
        const booking = await bookingService.cancelBooking({ token, bookingId });
        return { message: 'Reserva cancelada correctamente', booking };
      },

      deleteBooking: async (_parent, { bookingId }, context) => {
        const token = extractToken(context);
        const booking = await bookingService.deleteBooking({ token, bookingId });
        return { message: 'Reserva eliminada correctamente', booking };
      },
    },
  };
}

module.exports = createResolvers;
