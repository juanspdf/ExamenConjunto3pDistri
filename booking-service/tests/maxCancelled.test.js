/**
 * Test de regla de negocio: máximo 5 canceladas por usuario.
 *
 * Verifica que al cancelar, la purga de canceladas excedentes
 * se ejecuta dentro de la transacción ACID.
 */

const BookingRepository = require('../src/infrastructure/repositories/BookingRepository');

function createMockPool() {
  const mockClient = {
    query: jest.fn(),
    release: jest.fn(),
  };
  return {
    query: jest.fn(),
    connect: jest.fn().mockResolvedValue(mockClient),
    _client: mockClient,
  };
}

describe('Regla de negocio – Máximo 5 canceladas', () => {
  test('la query de purga usa OFFSET 5 para mantener solo las 5 más recientes', async () => {
    const pool = createMockPool();
    const repo = new BookingRepository(pool);
    const client = pool._client;

    const cancelledRow = {
      id: 'uuid-6',
      user_id: 'user-123',
      fecha: new Date('2026-06-01T10:00:00Z'),
      servicio: 'Hotel Test',
      estado: 'cancelada',
      cancelada_en: new Date(),
      created_at: new Date(),
      updated_at: new Date(),
    };

    client.query.mockResolvedValueOnce({}); // BEGIN
    client.query.mockResolvedValueOnce({ rows: [cancelledRow] }); // UPDATE
    client.query.mockResolvedValueOnce({}); // DELETE purga
    client.query.mockResolvedValueOnce({}); // COMMIT

    await repo.cancelBooking('uuid-6', 'user-123');

    // Verificar que la query de purga (tercera llamada, índice 2) usa OFFSET 5
    const purgeCall = client.query.mock.calls[2];
    const purgeSql = purgeCall[0];
    const purgeParams = purgeCall[1];

    expect(purgeSql).toContain('DELETE FROM bookings');
    expect(purgeSql).toContain('OFFSET $2');
    expect(purgeParams[0]).toBe('user-123'); // userId
    expect(purgeParams[1]).toBe(5);          // maxCancelledPerUser
  });

  test('la transacción garantiza atomicidad (BEGIN → UPDATE → DELETE → COMMIT)', async () => {
    const pool = createMockPool();
    const repo = new BookingRepository(pool);
    const client = pool._client;

    client.query.mockResolvedValueOnce({}); // BEGIN
    client.query.mockResolvedValueOnce({
      rows: [{
        id: 'uuid-7',
        user_id: 'user-456',
        fecha: new Date(),
        servicio: 'Test',
        estado: 'cancelada',
        cancelada_en: new Date(),
        created_at: new Date(),
        updated_at: new Date(),
      }],
    }); // UPDATE
    client.query.mockResolvedValueOnce({}); // DELETE
    client.query.mockResolvedValueOnce({}); // COMMIT

    const result = await repo.cancelBooking('uuid-7', 'user-456');

    expect(result).not.toBeNull();

    const callSequence = client.query.mock.calls.map((c) => {
      if (typeof c[0] === 'string') {
        if (c[0] === 'BEGIN') return 'BEGIN';
        if (c[0] === 'COMMIT') return 'COMMIT';
        if (c[0] === 'ROLLBACK') return 'ROLLBACK';
        if (c[0].includes('UPDATE')) return 'UPDATE';
        if (c[0].includes('DELETE')) return 'DELETE';
      }
      return 'OTHER';
    });

    expect(callSequence).toEqual(['BEGIN', 'UPDATE', 'DELETE', 'COMMIT']);
  });
});
