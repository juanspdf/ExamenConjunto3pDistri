/**
 * NotificationClient – Adaptador HTTP hacia notification-service.
 *
 * Principio de Responsabilidad Única: solo envío de notificaciones.
 * Principio Abierto/Cerrado: se puede extender sin modificar el servicio.
 */
const axios = require('axios');
const config = require('../../config');

class NotificationClient {
  constructor(baseUrl = config.services.notificationServiceUrl) {
    this.baseUrl = baseUrl;
  }

  /**
   * Notifica la creación de una reserva.
   */
  async notifyBookingCreated({ email, nombre, servicio, fecha }) {
    try {
      await axios.post(
        `${this.baseUrl}/notify/reserva`,
        { email, nombre, servicio, fecha },
        { timeout: 5000 }
      );
    } catch (err) {
      console.error('⚠️ No se pudo notificar creación de reserva:', err.message);
      // No lanzar error: la notificación no debe bloquear la operación principal
    }
  }

  /**
   * Notifica la cancelación de una reserva.
   */
  async notifyCancellation({ email, nombre, servicio, fecha }) {
    try {
      await axios.post(
        `${this.baseUrl}/notify/cancelacion`,
        { email, nombre, servicio, fecha },
        { timeout: 5000 }
      );
    } catch (err) {
      console.error('⚠️ No se pudo notificar cancelación de reserva:', err.message);
    }
  }
}

module.exports = NotificationClient;
