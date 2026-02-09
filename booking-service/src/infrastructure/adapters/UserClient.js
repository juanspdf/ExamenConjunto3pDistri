/**
 * UserClient – Adaptador HTTP para comunicarse con user-service.
 *
 * Principio de Segregación de Interfaces y Responsabilidad Única:
 * encapsula toda comunicación con el servicio de usuarios.
 */
const axios = require('axios');
const config = require('../../config');

class UserClient {
  constructor(baseUrl = config.services.userServiceUrl) {
    this.baseUrl = baseUrl;
  }

  /**
   * Verifica que el usuario exista consultando GET /users/me
   * con el token JWT proporcionado.
   * @param {string} token – Bearer token
   * @returns {{ userId: string, email: string, nombre: string }}
   */
  async verifyUser(token) {
    try {
      const { data } = await axios.get(`${this.baseUrl}/users/me`, {
        headers: { Authorization: `Bearer ${token}` },
        timeout: 5000,
      });
      return data; // { _id, nombre, email, ... }
    } catch (err) {
      const status = err.response?.status;
      if (status === 401 || status === 403) {
        throw new Error('UNAUTHORIZED');
      }
      if (status === 404) {
        throw new Error('USER_NOT_FOUND');
      }
      throw new Error('USER_SERVICE_UNAVAILABLE');
    }
  }
}

module.exports = UserClient;
