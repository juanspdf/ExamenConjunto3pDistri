/**
 * Tests para BookingRepository.
 *
 * Se mockea el pool de PostgreSQL para verificar que las queries
 * se construyen correctamente y que la transacción ACID funciona.
 */

const BookingRepository = require('../src/infrastructure/repositories/BookingRepository');

/* ───── Mock del pool de pg ───── */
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

const SAMPLE_ROW = {
  id: 'uuid-1',
  user_id: 'user-123',
  fecha: new Date('2026-05-01T10:00:00Z'),
  servicio: 'Hotel Quito',
  estado: 'activo',
  cancelada_en: null,
  created_at: new Date(),
  updated_at: new Date(),
};

describe('BookingRepository', () => {
  let pool, repo;

  beforeEach(() => {
    pool = createMockPool();
    repo = new BookingRepository(pool);
  });

  test('create – inserta y retorna booking mapeado', async () => {
    pool.query.mockResolvedValue({ rows: [SAMPLE_ROW] });

    const result = await repo.create({
      userId: 'user-123',
      fecha: new Date(),
      servicio: 'Hotel Quito',
    });

    expect(pool.query).toHaveBeenCalledTimes(1);
    expect(result.userId).toBe('user-123');
    expect(result.servicio).toBe('Hotel Quito');
    expect(result).toHaveProperty('fechaFormateada');
  });

  test('findByUserId – retorna array mapeado', async () => {
    pool.query.mockResolvedValue({ rows: [SAMPLE_ROW, { ...SAMPLE_ROW, id: 'uuid-2' }] });

    const results = await repo.findByUserId('user-123');

    expect(results).toHaveLength(2);
    expect(pool.query).toHaveBeenCalledWith(expect.any(String), ['user-123']);
  });

  test('findByIdAndUser – retorna null si no encuentra', async () => {
    pool.query.mockResolvedValue({ rows: [] });

    const result = await repo.findByIdAndUser('nonexistent', 'user-123');

    expect(result).toBeNull();
  });

  test('cancelBooking – ejecuta transacción ACID (BEGIN, UPDATE, DELETE, COMMIT)', async () => {
    const client = pool._client;

    // BEGIN
    client.query.mockResolvedValueOnce({});
    // UPDATE (cancelar)
    client.query.mockResolvedValueOnce({
      rows: [{ ...SAMPLE_ROW, estado: 'cancelada', cancelada_en: new Date() }],
    });
    // DELETE (purgar excedentes)
    client.query.mockResolvedValueOnce({});
    // COMMIT
    client.query.mockResolvedValueOnce({});

    const result = await repo.cancelBooking('uuid-1', 'user-123');

    expect(result).not.toBeNull();
    expect(result.estado).toBe('cancelada');

    const calls = client.query.mock.calls;
    expect(calls[0][0]).toBe('BEGIN');
    expect(calls[3][0]).toBe('COMMIT');
    expect(client.release).toHaveBeenCalled();
  });

  test('cancelBooking – hace ROLLBACK si no encuentra la reserva', async () => {
    const client = pool._client;
    client.query.mockResolvedValueOnce({}); // BEGIN
    client.query.mockResolvedValueOnce({ rows: [] }); // UPDATE (ningún resultado)
    client.query.mockResolvedValueOnce({}); // ROLLBACK

    const result = await repo.cancelBooking('nonexistent', 'user-123');

    expect(result).toBeNull();
    expect(client.query).toHaveBeenCalledWith('ROLLBACK');
  });

  test('cancelBooking – hace ROLLBACK en caso de error', async () => {
    const client = pool._client;
    client.query.mockResolvedValueOnce({}); // BEGIN
    client.query.mockRejectedValueOnce(new Error('DB_ERROR')); // UPDATE falla

    await expect(repo.cancelBooking('uuid-1', 'user-123')).rejects.toThrow('DB_ERROR');
    expect(client.query).toHaveBeenCalledWith('ROLLBACK');
  });

  test('deleteByIdAndUser – retorna booking eliminado', async () => {
    pool.query.mockResolvedValue({ rows: [SAMPLE_ROW] });

    const result = await repo.deleteByIdAndUser('uuid-1', 'user-123');

    expect(result).not.toBeNull();
    expect(result.id).toBe('uuid-1');
  });

  test('findUpcoming – retorna reservas futuras activas', async () => {
    pool.query.mockResolvedValue({ rows: [SAMPLE_ROW] });

    const results = await repo.findUpcoming('user-123');

    expect(results).toHaveLength(1);
    const sql = pool.query.mock.calls[0][0];
    expect(sql).toContain('activo');
    expect(sql).toContain('NOW()');
  });
});
