/**
 * Tests para los resolvers GraphQL.
 *
 * Verifica que los resolvers extraen el token correctamente
 * y delegan al BookingService.
 */

const createResolvers = require('../src/graphql/resolvers');

function createMockService() {
  return {
    listBookings: jest.fn(),
    upcomingBookings: jest.fn(),
    createBooking: jest.fn(),
    cancelBooking: jest.fn(),
    deleteBooking: jest.fn(),
  };
}

function mockContext(token = 'test-token') {
  return {
    req: {
      headers: {
        authorization: `Bearer ${token}`,
      },
    },
  };
}

describe('GraphQL Resolvers', () => {
  let service, resolvers;

  beforeEach(() => {
    service = createMockService();
    resolvers = createResolvers(service);
  });

  /* ───── Queries ───── */
  describe('Query.bookings', () => {
    test('llama a listBookings con el token del contexto', async () => {
      service.listBookings.mockResolvedValue([]);
      const ctx = mockContext('my-jwt');

      await resolvers.Query.bookings(null, {}, ctx);

      expect(service.listBookings).toHaveBeenCalledWith({ token: 'my-jwt' });
    });
  });

  describe('Query.upcomingBookings', () => {
    test('llama a upcomingBookings', async () => {
      service.upcomingBookings.mockResolvedValue([]);
      const ctx = mockContext();

      await resolvers.Query.upcomingBookings(null, {}, ctx);

      expect(service.upcomingBookings).toHaveBeenCalledWith({ token: 'test-token' });
    });
  });

  /* ───── Mutations ───── */
  describe('Mutation.createBooking', () => {
    test('retorna mensaje y booking', async () => {
      const fakeBooking = { id: 'b1', servicio: 'Hotel' };
      service.createBooking.mockResolvedValue(fakeBooking);
      const ctx = mockContext();

      const result = await resolvers.Mutation.createBooking(
        null,
        { fecha: '2026-03-15T10:00:00', servicio: 'Hotel' },
        ctx
      );

      expect(result.message).toBe('Reserva creada');
      expect(result.booking).toEqual(fakeBooking);
      expect(service.createBooking).toHaveBeenCalledWith({
        token: 'test-token',
        fecha: '2026-03-15T10:00:00',
        servicio: 'Hotel',
      });
    });
  });

  describe('Mutation.cancelBooking', () => {
    test('retorna mensaje y booking cancelada', async () => {
      service.cancelBooking.mockResolvedValue({ id: 'b1', estado: 'cancelada' });
      const ctx = mockContext();

      const result = await resolvers.Mutation.cancelBooking(null, { bookingId: 'b1' }, ctx);

      expect(result.message).toBe('Reserva cancelada correctamente');
      expect(result.booking.estado).toBe('cancelada');
    });
  });

  describe('Mutation.deleteBooking', () => {
    test('retorna mensaje y booking eliminada', async () => {
      service.deleteBooking.mockResolvedValue({ id: 'b1' });
      const ctx = mockContext();

      const result = await resolvers.Mutation.deleteBooking(null, { bookingId: 'b1' }, ctx);

      expect(result.message).toBe('Reserva eliminada correctamente');
    });
  });
});
