/**
 * Tests unitarios y de integración para BookingService.
 *
 * Se mockean las dependencias (repository, userClient, notificationClient)
 * para probar la lógica de negocio de forma aislada.
 */

const BookingService = require('../src/services/BookingService');

/* ───── Helpers ───── */
function createMockRepo() {
  return {
    create: jest.fn(),
    findByUserId: jest.fn(),
    findByIdAndUser: jest.fn(),
    cancelBooking: jest.fn(),
    deleteByIdAndUser: jest.fn(),
    findUpcoming: jest.fn(),
    countCancelledByUser: jest.fn(),
  };
}

function createMockUserClient() {
  return {
    verifyUser: jest.fn(),
  };
}

function createMockNotificationClient() {
  return {
    notifyBookingCreated: jest.fn(),
    notifyCancellation: jest.fn(),
  };
}

function buildService(overrides = {}) {
  const repo = createMockRepo();
  const userClient = createMockUserClient();
  const notificationClient = createMockNotificationClient();

  const service = new BookingService({
    bookingRepository: overrides.repo || repo,
    userClient: overrides.userClient || userClient,
    notificationClient: overrides.notificationClient || notificationClient,
  });

  return { service, repo: overrides.repo || repo, userClient: overrides.userClient || userClient, notificationClient: overrides.notificationClient || notificationClient };
}

const FAKE_USER = { _id: 'user-123', email: 'test@test.com', nombre: 'Test' };
const FAKE_TOKEN = 'valid-token';

/* ═══════════════════════════════════════════════ */
/*            TEST: Crear reserva                  */
/* ═══════════════════════════════════════════════ */
describe('BookingService – createBooking', () => {
  test('crea una reserva correctamente y notifica', async () => {
    const { service, repo, userClient, notificationClient } = buildService();
    userClient.verifyUser.mockResolvedValue(FAKE_USER);
    repo.create.mockResolvedValue({
      id: 'booking-1',
      userId: 'user-123',
      fecha: new Date('2026-03-15T10:00:00Z'),
      servicio: 'Hotel Quito',
      estado: 'activo',
      canceladaEn: null,
      fechaFormateada: '15/03/2026 05:00:00',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const result = await service.createBooking({
      token: FAKE_TOKEN,
      fecha: '2026-03-15T10:00:00',
      servicio: 'Hotel Quito',
    });

    expect(userClient.verifyUser).toHaveBeenCalledWith(FAKE_TOKEN);
    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-123',
        servicio: 'Hotel Quito',
      })
    );
    expect(result.servicio).toBe('Hotel Quito');
    expect(notificationClient.notifyBookingCreated).toHaveBeenCalled();
  });

  test('lanza error si no hay token', async () => {
    const { service } = buildService();
    await expect(
      service.createBooking({ token: null, fecha: '2026-03-15T10:00:00', servicio: 'X' })
    ).rejects.toThrow('UNAUTHORIZED');
  });
});

/* ═══════════════════════════════════════════════ */
/*          TEST: Listar reservas                  */
/* ═══════════════════════════════════════════════ */
describe('BookingService – listBookings', () => {
  test('devuelve las reservas del usuario', async () => {
    const { service, repo, userClient } = buildService();
    userClient.verifyUser.mockResolvedValue(FAKE_USER);
    repo.findByUserId.mockResolvedValue([
      { id: 'b1', servicio: 'Hotel A', estado: 'activo' },
      { id: 'b2', servicio: 'Hotel B', estado: 'cancelada' },
    ]);

    const result = await service.listBookings({ token: FAKE_TOKEN });

    expect(result).toHaveLength(2);
    expect(repo.findByUserId).toHaveBeenCalledWith('user-123');
  });
});

/* ═══════════════════════════════════════════════ */
/*          TEST: Cancelar reserva                 */
/* ═══════════════════════════════════════════════ */
describe('BookingService – cancelBooking', () => {
  test('cancela reserva y notifica', async () => {
    const { service, repo, userClient, notificationClient } = buildService();
    userClient.verifyUser.mockResolvedValue(FAKE_USER);
    repo.cancelBooking.mockResolvedValue({
      id: 'b1',
      userId: 'user-123',
      fecha: new Date('2026-04-01T12:00:00Z'),
      servicio: 'Hotel Guayaquil',
      estado: 'cancelada',
      canceladaEn: new Date(),
      fechaFormateada: '01/04/2026 07:00:00',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const result = await service.cancelBooking({ token: FAKE_TOKEN, bookingId: 'b1' });

    expect(result.estado).toBe('cancelada');
    expect(notificationClient.notifyCancellation).toHaveBeenCalled();
  });

  test('lanza BOOKING_NOT_FOUND si la reserva no existe', async () => {
    const { service, repo, userClient } = buildService();
    userClient.verifyUser.mockResolvedValue(FAKE_USER);
    repo.cancelBooking.mockResolvedValue(null);

    await expect(
      service.cancelBooking({ token: FAKE_TOKEN, bookingId: 'nonexistent' })
    ).rejects.toThrow('BOOKING_NOT_FOUND');
  });
});

/* ═══════════════════════════════════════════════ */
/*          TEST: Eliminar reserva                 */
/* ═══════════════════════════════════════════════ */
describe('BookingService – deleteBooking', () => {
  test('elimina reserva correctamente', async () => {
    const { service, repo, userClient } = buildService();
    userClient.verifyUser.mockResolvedValue(FAKE_USER);
    repo.deleteByIdAndUser.mockResolvedValue({
      id: 'b1',
      servicio: 'Hotel Cuenca',
      estado: 'activo',
    });

    const result = await service.deleteBooking({ token: FAKE_TOKEN, bookingId: 'b1' });

    expect(result.id).toBe('b1');
    expect(repo.deleteByIdAndUser).toHaveBeenCalledWith('b1', 'user-123');
  });

  test('lanza error si no existe', async () => {
    const { service, repo, userClient } = buildService();
    userClient.verifyUser.mockResolvedValue(FAKE_USER);
    repo.deleteByIdAndUser.mockResolvedValue(null);

    await expect(
      service.deleteBooking({ token: FAKE_TOKEN, bookingId: 'x' })
    ).rejects.toThrow('BOOKING_NOT_FOUND');
  });
});

/* ═══════════════════════════════════════════════ */
/*       TEST: Próximas reservas                   */
/* ═══════════════════════════════════════════════ */
describe('BookingService – upcomingBookings', () => {
  test('retorna las próximas reservas activas', async () => {
    const { service, repo, userClient } = buildService();
    userClient.verifyUser.mockResolvedValue(FAKE_USER);
    repo.findUpcoming.mockResolvedValue([
      { id: 'b1', servicio: 'Hotel A', estado: 'activo' },
    ]);

    const result = await service.upcomingBookings({ token: FAKE_TOKEN });

    expect(result).toHaveLength(1);
    expect(repo.findUpcoming).toHaveBeenCalledWith('user-123');
  });
});
