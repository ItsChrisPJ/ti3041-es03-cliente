/**
 * API Client Module (DRF + SimpleJWT + Offline Cache)
 * Maneja tokens JWT (access/refresh), encabezados Authorization: Bearer,
 * renovación automática ante 401 y operaciones CRUD contra los endpoints de Django.
 */

class OneShotApiClient {
  constructor() {
    this.storageKeyAccess = 'oneshot_jwt_access';
    this.storageKeyRefresh = 'oneshot_jwt_refresh';
    this.storageKeyUser = 'oneshot_jwt_user';
    this.storageKeyBaseUrl = 'oneshot_api_base_url';
    this.storageKeyCache = 'oneshot_cached_contacts';

    // URL base configurable (coincide dinámicamente con localhost o 127.0.0.1 según la URL del navegador)
    const hostName = (typeof window !== 'undefined' && window.location.hostname) ? window.location.hostname : '127.0.0.1';
    const defaultPort8000 = (hostName === 'localhost' || hostName === '127.0.0.1') ? `http://${hostName}:8000` : 'http://127.0.0.1:8000';
    this.baseUrl = localStorage.getItem(this.storageKeyBaseUrl) || defaultPort8000;
    this.isRefreshing = false;
    this.refreshSubscribers = [];
  }

  // --- Configuración de Base URL ---
  getBaseUrl() {
    return this.baseUrl;
  }

  setBaseUrl(url) {
    this.baseUrl = url.replace(/\/+$/, '');
    localStorage.setItem(this.storageKeyBaseUrl, this.baseUrl);
  }

  // --- Gestión de Tokens en LocalStorage ---
  getAccessToken() {
    return localStorage.getItem(this.storageKeyAccess);
  }

  getRefreshToken() {
    return localStorage.getItem(this.storageKeyRefresh);
  }

  getUsername() {
    return localStorage.getItem(this.storageKeyUser) || 'Desconocido';
  }

  saveTokens(access, refresh, username = null) {
    if (access) localStorage.setItem(this.storageKeyAccess, access);
    if (refresh) localStorage.setItem(this.storageKeyRefresh, refresh);
    if (username) localStorage.setItem(this.storageKeyUser, username);
  }

  clearTokens() {
    localStorage.removeItem(this.storageKeyAccess);
    localStorage.removeItem(this.storageKeyRefresh);
    localStorage.removeItem(this.storageKeyUser);
  }

  isAuthenticated() {
    const token = this.getAccessToken();
    if (!token) return false;
    try {
      const payload = this.decodeToken(token);
      const now = Math.floor(Date.now() / 1000);
      return payload.exp > now;
    } catch (e) {
      return false;
    }
  }

  decodeToken(token) {
    const parts = token.split('.');
    if (parts.length !== 3) throw new Error('Token JWT inválido');
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(decodeURIComponent(escape(atob(base64))));
  }

  // --- Wrapper HTTP con Bearer Token y Auto-Refresh ---
  async request(endpoint, options = {}, requiresAuth = true) {
    const url = `${this.baseUrl}${endpoint}`;
    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    };

    if (requiresAuth) {
      let token = this.getAccessToken();
      if (!token) {
        throw new Error('No se encontró token de autenticación. Inicia sesión.');
      }
      headers['Authorization'] = `Bearer ${token}`;
    }

    const config = {
      ...options,
      headers
    };

    let response;
    try {
      response = await fetch(url, config);
    } catch (networkError) {
      throw new Error(`Error de conexión con la API en ${this.baseUrl}: ${networkError.message}`);
    }

    // Si recibimos 401 Unauthorized y la petición requería auth, intentar refrescar token
    if (response.status === 401 && requiresAuth) {
      const refreshed = await this.tryRefreshToken();
      if (refreshed) {
        // Reintentar con el nuevo token
        headers['Authorization'] = `Bearer ${this.getAccessToken()}`;
        return await fetch(url, { ...options, headers });
      } else {
        this.clearTokens();
        window.dispatchEvent(new CustomEvent('oneshot-auth-expired'));
        throw new Error('Tu sesión ha expirado. Por favor, inicia sesión nuevamente.');
      }
    }

    return response;
  }

  // --- Renovación de Token JWT ---
  async tryRefreshToken() {
    const refresh = this.getRefreshToken();
    if (!refresh) return false;

    try {
      const res = await fetch(`${this.baseUrl}/api/token/refresh/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh })
      });

      if (res.ok) {
        const data = await res.json();
        this.saveTokens(data.access, data.refresh || refresh);
        return true;
      }
      return false;
    } catch (e) {
      return false;
    }
  }

  // --- Endpoints de la API ---

  /**
   * Obtiene tokens JWT (POST /api/token/)
   */
  async login(username, password) {
    let response;
    try {
      response = await fetch(`${this.baseUrl}/api/token/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
    } catch (networkError) {
      throw new Error(`No se pudo conectar a ${this.baseUrl}. Asegúrate de que el servidor Django esté corriendo.`);
    }

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const errorMsg = data.detail || 'Credenciales inválidas o no autorizadas.';
      throw new Error(errorMsg);
    }

    this.saveTokens(data.access, data.refresh, username);
    return data;
  }

  /**
   * Cierra sesión
   */
  logout() {
    this.clearTokens();
    window.dispatchEvent(new CustomEvent('oneshot-logged-out'));
  }

  /**
   * Consulta el estado público de la API (GET /api/status/)
   */
  async getStatus() {
    const res = await this.request('/api/status/', { method: 'GET' }, false);
    if (!res.ok) throw new Error('No fue posible consultar el estado del servidor.');
    return await res.json();
  }

  /**
   * Lista contactos con búsqueda opcional (GET /api/contactos/)
   */
  async getContactos(searchQuery = '') {
    let endpoint = '/api/contactos/';
    if (searchQuery.trim()) {
      endpoint += `?search=${encodeURIComponent(searchQuery.trim())}`;
    }

    try {
      const res = await this.request(endpoint, { method: 'GET' }, true);
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || `Error al obtener contactos (HTTP ${res.status})`);
      }
      const data = await res.json();
      
      // Guardar en caché local para persistencia offline
      const list = data.results ? data.results : data;
      localStorage.setItem(this.storageKeyCache, JSON.stringify(list));
      
      return data;
    } catch (err) {
      // Si falla la red, intentar devolver caché offline
      const cached = localStorage.getItem(this.storageKeyCache);
      if (cached) {
        console.warn('Usando datos de caché offline:', err.message);
        return {
          results: JSON.parse(cached),
          isOfflineFallback: true,
          error: err.message
        };
      }
      throw err;
    }
  }

  /**
   * Obtiene un contacto por ID (GET /api/contactos/{id}/)
   */
  async getContacto(id) {
    const res = await this.request(`/api/contactos/${id}/`, { method: 'GET' }, true);
    if (!res.ok) throw new Error(`No se encontró el contacto ${id}`);
    return await res.json();
  }

  /**
   * Crea un nuevo contacto (POST /api/contactos/)
   */
  async createContacto(contactoData) {
    const res = await this.request('/api/contactos/', {
      method: 'POST',
      body: JSON.stringify(contactoData)
    }, true);

    const data = await res.json();
    if (!res.ok) {
      throw this.formatValidationErrors(data);
    }
    return data;
  }

  /**
   * Actualiza completamente un contacto (PUT /api/contactos/{id}/)
   */
  async updateContacto(id, contactoData) {
    const res = await this.request(`/api/contactos/${id}/`, {
      method: 'PUT',
      body: JSON.stringify(contactoData)
    }, true);

    const data = await res.json();
    if (!res.ok) {
      throw this.formatValidationErrors(data);
    }
    return data;
  }

  /**
   * Elimina un contacto (DELETE /api/contactos/{id}/)
   */
  async deleteContacto(id) {
    const res = await this.request(`/api/contactos/${id}/`, {
      method: 'DELETE'
    }, true);

    if (res.status === 204) return true;
    const data = await res.json().catch(() => ({}));
    throw new Error(data.detail || `Error al eliminar el contacto (HTTP ${res.status})`);
  }

  /**
   * Obtiene estadísticas de la agenda (GET /api/contactos/stats/)
   */
  async getStats() {
    const res = await this.request('/api/contactos/stats/', { method: 'GET' }, true);
    if (!res.ok) return null;
    return await res.json();
  }

  /**
   * Formatea errores de validación devueltos por DRF (HTTP 400)
   */
  formatValidationErrors(data) {
    if (typeof data === 'string') return new Error(data);
    const messages = [];
    for (const [key, value] of Object.entries(data)) {
      const fieldErrors = Array.isArray(value) ? value.join(' ') : value;
      messages.push(`${key}: ${fieldErrors}`);
    }
    return new Error(messages.join('\n') || 'Error de validación en los datos enviados.');
  }
}

// Exportar cliente global
window.apiClient = new OneShotApiClient();
