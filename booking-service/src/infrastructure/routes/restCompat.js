/**
 * REST Compatibility Layer – Permite que el frontend (y otros clientes REST existentes)
 * sigan consumiendo los mismos endpoints REST de siempre, delegando internamente
 * al BookingService (la misma capa de servicio que usa GraphQL).
 *
 * Endpoints:
 *   GET    /bookings                – Listar reservas del usuario
 *   POST   /bookings                – Crear reserva
 *   DELETE /bookings/:id            – Eliminar reserva
 *   PUT    /reservas/:id/cancelar   – Cancelar reserva
 *   GET    /reservas/proximas       – Próximas reservas activas
 */
const express = require('express');
const router = express.Router();

/**
 * Crea el router REST inyectando el BookingService.
 * @param {import('../../services/BookingService')} bookingService
 */
function createRestRouter(bookingService) {
  /** Extrae el Bearer token del header Authorization */
  function extractToken(req) {
    const auth = req.headers.authorization || '';
    if (!auth.startsWith('Bearer ')) return null;
    return auth.split(' ')[1];
  }

  /** Mapea booking para compatibilidad con frontend (id → _id) */
  function toRest(booking) {
    if (!booking) return booking;
    return { _id: booking.id, ...booking };
  }

  function toRestArray(bookings) {
    return bookings.map(toRest);
  }

  /** Middleware para mapear errores del servicio a códigos HTTP */
  function handleError(res, err) {
    const msg = err.message;
    if (msg === 'UNAUTHORIZED') return res.status(401).json({ message: 'Token no proporcionado o inválido' });
    if (msg === 'USER_NOT_FOUND') return res.status(404).json({ message: 'Usuario no encontrado' });
    if (msg === 'USER_SERVICE_UNAVAILABLE') return res.status(503).json({ message: 'Servicio de usuarios no disponible' });
    if (msg === 'BOOKING_NOT_FOUND') return res.status(404).json({ message: 'Reserva no encontrada' });
    console.error('REST error:', err);
    return res.status(500).json({ message: 'Error interno del servidor' });
  }

  /* ───── GET /bookings ───── */
  router.get('/bookings', async (req, res) => {
    try {
      const token = extractToken(req);
      const bookings = await bookingService.listBookings({ token });
      res.json(toRestArray(bookings));
    } catch (err) {
      handleError(res, err);
    }
  });

  /* ───── POST /bookings ───── */
  router.post('/bookings', async (req, res) => {
    try {
      const token = extractToken(req);
      const { fecha, servicio } = req.body;
      const booking = await bookingService.createBooking({ token, fecha, servicio });
      res.status(201).json({ message: 'Reserva creada', reserva: toRest(booking) });
    } catch (err) {
      handleError(res, err);
    }
  });

  /* ───── DELETE /bookings/:id ───── */
  router.delete('/bookings/:id', async (req, res) => {
    try {
      const token = extractToken(req);
      const booking = await bookingService.deleteBooking({ token, bookingId: req.params.id });
      res.json({ message: 'Reserva eliminada correctamente', reserva: toRest(booking) });
    } catch (err) {
      handleError(res, err);
    }
  });

  /* ───── PUT /reservas/:id/cancelar ───── */
  router.put('/reservas/:id/cancelar', async (req, res) => {
    try {
      const token = extractToken(req);
      const booking = await bookingService.cancelBooking({ token, bookingId: req.params.id });
      res.json({ message: 'Reserva cancelada correctamente' });
    } catch (err) {
      handleError(res, err);
    }
  });

  /* ───── GET /reservas/proximas ───── */
  router.get('/reservas/proximas', async (req, res) => {
    try {
      const token = extractToken(req);
      const bookings = await bookingService.upcomingBookings({ token });
      res.json(toRestArray(bookings));
    } catch (err) {
      handleError(res, err);
    }
  });

  return router;
}

module.exports = createRestRouter;
