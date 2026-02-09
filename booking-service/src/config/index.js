/**
 * Configuración centralizada del booking-service.
 * Lee variables de entorno con valores por defecto sensatos.
 */
require('dotenv').config();

const config = {
  port: parseInt(process.env.PORT, 10) || 5000,

  db: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT, 10) || 5432,
    name: process.env.DB_NAME || 'bookingdb',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
  },

  jwt: {
    secret: process.env.JWT_SECRET || 'supersecretkey',
  },

  services: {
    userServiceUrl: process.env.USER_SERVICE_URL || 'http://user-service:5003',
    notificationServiceUrl:
      process.env.NOTIFICATION_SERVICE_URL || 'http://notification-service:5002',
  },

  timezone: 'America/Guayaquil',
  maxCancelledPerUser: 5,
  upcomingLimit: 5,
};

module.exports = config;
