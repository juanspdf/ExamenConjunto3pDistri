/**
 * BookingService – Capa de casos de uso / lógica de negocio.
 *
 * Principio de Responsabilidad Única: orquesta repositorios y adaptadores.
 * Principio de Inversión de Dependencias: recibe sus dependencias por constructor.
 */
const { DateTime } = require('luxon');
const { formatInTimeZone } = require('date-fns-tz');
const config = require('../config');

class BookingService {
  /**
   * @param {object} deps
   * @param {import('../infrastructure/repositories/BookingRepository')} deps.bookingRepository
   * @param {import('../infrastructure/adapters/UserClient')} deps.userClient
   * @param {import('../infrastructure/adapters/NotificationClient')} deps.notificationClient
   */
  constructor({ bookingRepository, userClient, notificationClient }) {
    this.bookingRepo = bookingRepository;
    this.userClient = userClient;
    this.notificationClient = notificationClient;
  }

  /* ───── Verificar usuario válido ───── */
  async _verifyUser(token) {
    if (!token) throw new Error('UNAUTHORIZED');
    const user = await this.userClient.verifyUser(token);
    return user;
  }

  /* ───── CREAR RESERVA ───── */
  async createBooking({ token, fecha, servicio }) {
    const user = await this._verifyUser(token);
    const userId = user._id;

    // Convertir fecha a zona de Guayaquil
    const fechaObj = DateTime.fromISO(fecha, { zone: config.timezone }).toJSDate();

    const booking = await this.bookingRepo.create({
      userId,
      fecha: fechaObj,
      servicio,
    });

    // Notificación (fire-and-forget)
    const fechaFormateada = formatInTimeZone(fechaObj, config.timezone, 'dd/MM/yyyy HH:mm');
    this.notificationClient.notifyBookingCreated({
      email: user.email,
      nombre: user.nombre || 'Usuario',
      servicio,
      fecha: fechaFormateada,
    });

    return booking;
  }

  /* ───── LISTAR RESERVAS DEL USUARIO ───── */
  async listBookings({ token }) {
    const user = await this._verifyUser(token);
    return this.bookingRepo.findByUserId(user._id);
  }

  /* ───── CANCELAR RESERVA ───── */
  async cancelBooking({ token, bookingId }) {
    const user = await this._verifyUser(token);

    const cancelled = await this.bookingRepo.cancelBooking(bookingId, user._id);
    if (!cancelled) {
      throw new Error('BOOKING_NOT_FOUND');
    }

    // Notificación (fire-and-forget)
    const fechaFormateada = formatInTimeZone(cancelled.fecha, config.timezone, 'dd/MM/yyyy HH:mm');
    this.notificationClient.notifyCancellation({
      email: user.email,
      nombre: user.nombre || 'Usuario',
      servicio: cancelled.servicio,
      fecha: fechaFormateada,
    });

    return cancelled;
  }

  /* ───── ELIMINAR RESERVA ───── */
  async deleteBooking({ token, bookingId }) {
    const user = await this._verifyUser(token);

    const deleted = await this.bookingRepo.deleteByIdAndUser(bookingId, user._id);
    if (!deleted) {
      throw new Error('BOOKING_NOT_FOUND');
    }
    return deleted;
  }

  /* ───── PRÓXIMAS RESERVAS (activas, top 5) ───── */
  async upcomingBookings({ token }) {
    const user = await this._verifyUser(token);
    return this.bookingRepo.findUpcoming(user._id);
  }
}

module.exports = BookingService;
