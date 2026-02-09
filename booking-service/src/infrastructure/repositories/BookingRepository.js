/**
 * BookingRepository – Capa de persistencia (PostgreSQL).
 *
 * Principio de Responsabilidad Única: solo acceso a datos.
 * Principio de Inversión de Dependencias: recibe el pool por inyección.
 */
const { formatInTimeZone } = require('date-fns-tz');
const config = require('../../config');

class BookingRepository {
  /**
   * @param {import('pg').Pool} pool
   */
  constructor(pool) {
    this.pool = pool;
  }

  /* ───── CREAR ───── */
  async create({ userId, fecha, servicio }) {
    const sql = `
      INSERT INTO bookings (user_id, fecha, servicio, estado)
      VALUES ($1, $2, $3, 'activo')
      RETURNING *`;
    const { rows } = await this.pool.query(sql, [userId, fecha, servicio]);
    return this._mapRow(rows[0]);
  }

  /* ───── LISTAR POR USUARIO ───── */
  async findByUserId(userId) {
    const sql = `SELECT * FROM bookings WHERE user_id = $1 ORDER BY fecha DESC`;
    const { rows } = await this.pool.query(sql, [userId]);
    return rows.map((r) => this._mapRow(r));
  }

  /* ───── BUSCAR POR ID + USUARIO ───── */
  async findByIdAndUser(id, userId) {
    const sql = `SELECT * FROM bookings WHERE id = $1 AND user_id = $2`;
    const { rows } = await this.pool.query(sql, [id, userId]);
    return rows[0] ? this._mapRow(rows[0]) : null;
  }

  /* ───── CANCELAR (transacción ACID) ───── */
  /**
   * Cambia estado a 'cancelada', registra canceladaEn,
   * y elimina las canceladas más antiguas si excede el límite.
   * Todo dentro de una misma transacción.
   */
  async cancelBooking(id, userId) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      // 1. Cancelar la reserva
      const cancelSql = `
        UPDATE bookings
        SET estado = 'cancelada', cancelada_en = NOW(), updated_at = NOW()
        WHERE id = $1 AND user_id = $2 AND estado = 'activo'
        RETURNING *`;
      const { rows: updated } = await client.query(cancelSql, [id, userId]);

      if (updated.length === 0) {
        await client.query('ROLLBACK');
        return null;
      }

      // 2. Obtener IDs de canceladas que exceden el límite (las más antiguas)
      const purgeSql = `
        DELETE FROM bookings
        WHERE id IN (
          SELECT id FROM bookings
          WHERE user_id = $1 AND estado = 'cancelada'
          ORDER BY cancelada_en DESC
          OFFSET $2
        )`;
      await client.query(purgeSql, [userId, config.maxCancelledPerUser]);

      await client.query('COMMIT');
      return this._mapRow(updated[0]);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /* ───── ELIMINAR ───── */
  async deleteByIdAndUser(id, userId) {
    const sql = `DELETE FROM bookings WHERE id = $1 AND user_id = $2 RETURNING *`;
    const { rows } = await this.pool.query(sql, [id, userId]);
    return rows[0] ? this._mapRow(rows[0]) : null;
  }

  /* ───── PRÓXIMAS RESERVAS ACTIVAS ───── */
  async findUpcoming(userId) {
    const sql = `
      SELECT * FROM bookings
      WHERE user_id = $1
        AND estado = 'activo'
        AND fecha >= NOW()
      ORDER BY fecha ASC
      LIMIT $2`;
    const { rows } = await this.pool.query(sql, [userId, config.upcomingLimit]);
    return rows.map((r) => this._mapRow(r));
  }

  /* ───── CONTAR CANCELADAS ───── */
  async countCancelledByUser(userId) {
    const sql = `SELECT COUNT(*)::int AS total FROM bookings WHERE user_id = $1 AND estado = 'cancelada'`;
    const { rows } = await this.pool.query(sql, [userId]);
    return rows[0].total;
  }

  /* ───── Mapper interno ───── */
  _mapRow(row) {
    if (!row) return null;
    return {
      id: row.id,
      userId: row.user_id,
      fecha: row.fecha,
      servicio: row.servicio,
      estado: row.estado,
      canceladaEn: row.cancelada_en,
      fechaFormateada: formatInTimeZone(row.fecha, config.timezone, 'dd/MM/yyyy HH:mm:ss'),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}

module.exports = BookingRepository;
