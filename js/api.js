/**
 * API Client Module (DRF + SimpleJWT + GroqCloud AI + Supabase Realtime + Offline Cache)
 * ES04 - The World Machine (OneShot Edition)
 */

class OneShotApiClient {
  constructor() {
    this.storageKeyAccess = 'oneshot_jwt_access';
    this.storageKeyRefresh = 'oneshot_jwt_refresh';
    this.storageKeyUser = 'oneshot_jwt_user';
    this.storageKeyBaseUrl = 'oneshot_api_base_url';
    this.storageKeyCache = 'oneshot_cached_contacts';

    const prodBackendUrl = 'https://ti3041-es03-agenda.vercel.app';
    const hostName = (typeof window !== 'undefined' && window.location.hostname) ? window.location.hostname : '127.0.0.1';
    const isLocalHost = hostName === 'localhost' || hostName === '127.0.0.1';
    const defaultApiUrl = isLocalHost ? `http://${hostName}:8000` : prodBackendUrl;

    this.baseUrl = (localStorage.getItem(this.storageKeyBaseUrl) || defaultApiUrl).replace(/\/+$/, '');
    this.prodBackendUrl = prodBackendUrl;
  }

  getBaseUrl() {
    return this.baseUrl;
  }

  setBaseUrl(url) {
    this.baseUrl = url.replace(/\/+$/, '');
    localStorage.setItem(this.storageKeyBaseUrl, this.baseUrl);
  }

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

  async request(endpoint, options = {}, requiresAuth = true) {
    const url = `${this.baseUrl}${endpoint}`;
    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    };

    if (requiresAuth) {
      const token = this.getAccessToken();
      if (!token) {
        throw new Error('No se encontró token de autenticación. Inicia sesión.');
      }
      headers['Authorization'] = `Bearer ${token}`;
    }

    let response;
    try {
      response = await fetch(url, { ...options, headers });
    } catch (networkError) {
      throw new Error(`Error de conexión con la API en ${this.baseUrl}: ${networkError.message}`);
    }

    if (response.status === 401 && requiresAuth) {
      const refreshed = await this.tryRefreshToken();
      if (refreshed) {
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

  async login(username, password) {
    let response;
    try {
      response = await fetch(`${this.baseUrl}/api/token/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
    } catch (networkError) {
      throw new Error(`No se pudo conectar a ${this.baseUrl}. Verifica que el servidor esté disponible.`);
    }

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.detail || 'Credenciales inválidas o no autorizadas.');
    }

    this.saveTokens(data.access, data.refresh, username);
    return data;
  }

  logout() {
    this.clearTokens();
    window.dispatchEvent(new CustomEvent('oneshot-logged-out'));
  }

  async getStatus() {
    const res = await this.request('/api/status/', { method: 'GET' }, false);
    if (!res.ok) throw new Error('No fue posible consultar el estado del servidor.');
    return await res.json();
  }

  async getContactos(searchQuery = '', categoriaIa = '') {
    const params = new URLSearchParams();
    if (searchQuery && searchQuery.trim()) {
      params.set('search', searchQuery.trim());
    }
    if (categoriaIa && categoriaIa !== 'ALL') {
      params.set('categoria_ia', categoriaIa);
    }
    const qs = params.toString() ? `?${params.toString()}` : '';
    const endpoint = `/api/contactos/${qs}`;

    try {
      const res = await this.request(endpoint, { method: 'GET' }, true);
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || `Error al obtener contactos (HTTP ${res.status})`);
      }
      const data = await res.json();
      const list = data.results ? data.results : data;
      if (!categoriaIa && !searchQuery) {
        localStorage.setItem(this.storageKeyCache, JSON.stringify(list));
      }
      return data;
    } catch (err) {
      const cached = localStorage.getItem(this.storageKeyCache);
      if (cached && !searchQuery && !categoriaIa) {
        return {
          results: JSON.parse(cached),
          isOfflineFallback: true,
          error: err.message
        };
      }
      throw err;
    }
  }

  async getContacto(id) {
    const res = await this.request(`/api/contactos/${id}/`, { method: 'GET' }, true);
    if (!res.ok) throw new Error(`No se encontró el contacto ${id}`);
    return await res.json();
  }

  async createContacto(contactoData) {
    const res = await this.request('/api/contactos/', {
      method: 'POST',
      body: JSON.stringify(contactoData)
    }, true);

    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw this.formatValidationErrors(data);
    return data;
  }

  async updateContacto(id, contactoData) {
    const res = await this.request(`/api/contactos/${id}/`, {
      method: 'PUT',
      body: JSON.stringify(contactoData)
    }, true);

    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw this.formatValidationErrors(data);
    return data;
  }

  async deleteContacto(id) {
    const res = await this.request(`/api/contactos/${id}/`, {
      method: 'DELETE'
    }, true);

    if (res.status === 204) return true;
    const data = await res.json().catch(() => ({}));
    throw new Error(data.detail || `Error al eliminar el contacto (HTTP ${res.status})`);
  }

  async getStats() {
    const res = await this.request('/api/contactos/stats/', { method: 'GET' }, true);
    if (!res.ok) return null;
    return await res.json();
  }

  // --- ES04: Endpoints GroqCloud IA ---

  async analizarContactoIA(id) {
    const res = await this.request(`/api/contactos/${id}/analizar-ia/`, {
      method: 'POST'
    }, true);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw this.buildApiError(res.status, data);
    return data;
  }

  async consultarIA(pregunta) {
    const res = await this.request('/api/ia/consultar/', {
      method: 'POST',
      body: JSON.stringify({ pregunta })
    }, true);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw this.buildApiError(res.status, data);
    return data;
  }

  async extraerContactoIA(texto) {
    const res = await this.request('/api/ia/extraer-contacto/', {
      method: 'POST',
      body: JSON.stringify({ texto })
    }, true);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw this.buildApiError(res.status, data);
    return data;
  }

  async getHistorialIA() {
    const res = await this.request('/api/ia/historial/', { method: 'GET' }, true);
    if (!res.ok) return [];
    return await res.json();
  }

  // --- ES04: Endpoints Tiempo Real (Supabase Realtime) ---

  async getRealtimeConfig() {
    const res = await this.request('/api/realtime/config/', { method: 'GET' }, true);
    if (!res.ok) throw new Error(`Error al obtener configuración Realtime (HTTP ${res.status})`);
    return await res.json();
  }

  async getRealtimeEventos() {
    const res = await this.request('/api/realtime/eventos/', { method: 'GET' }, true);
    if (!res.ok) return [];
    return await res.json();
  }

  buildApiError(statusCode, data) {
    if (statusCode === 429) {
      const msg = data.detail || 'Límite de uso de IA alcanzado. Espera unos segundos antes de reintentar.';
      const err = new Error(msg);
      err.status = 429;
      err.code = data.code || 'rate_limited';
      return err;
    }
    if (statusCode === 503 || statusCode === 504 || statusCode === 502) {
      const err = new Error(data.detail || `Servicio de IA temporalmente no disponible (HTTP ${statusCode}).`);
      err.status = statusCode;
      err.code = data.code || 'upstream_error';
      return err;
    }
    const err = this.formatValidationErrors(data);
    err.status = statusCode;
    return err;
  }

  formatValidationErrors(data) {
    if (!data) return new Error('Error de validación en los datos enviados.');
    if (typeof data === 'string') return new Error(data);
    if (data.detail && Object.keys(data).length <= 3) {
      return new Error(data.detail);
    }
    const messages = [];
    for (const [key, value] of Object.entries(data)) {
      const fieldErrors = Array.isArray(value) ? value.join(' ') : value;
      messages.push(`${key}: ${fieldErrors}`);
    }
    return new Error(messages.join('\n') || 'Error de validación en los datos enviados.');
  }
}

window.apiClient = new OneShotApiClient();
