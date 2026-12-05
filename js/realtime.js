/**
 * Supabase Realtime & Presence Module (ES04)
 * Se conecta solo tras autenticacion JWT usando la configuracion entregada por Django
 * (/api/realtime/config/), recibe eventos no-PII via postgres_changes y rastrea operadores activos.
 * Incluye reconexion automatica con backoff exponencial y modo fallback por polling.
 */

class WorldMachineRealtime {
  constructor(apiClient, handlers = {}) {
    this.api = apiClient;
    this.onStatusChange = handlers.onStatusChange || (() => {});
    this.onEvent = handlers.onEvent || (() => {});
    this.onPresenceChange = handlers.onPresenceChange || (() => {});

    this.supabaseClient = null;
    this.channel = null;
    this.reconnectTimer = null;
    this.pollingTimer = null;
    this.reconnectAttempts = 0;
    this.maxBackoffMs = 20000;
    this.seenEventIds = new Set();
    this.status = 'disconnected';
    this.mode = 'idle';
  }

  setStatus(status, detail = '') {
    this.status = status;
    this.onStatusChange(status, detail, this.mode);
  }

  async connect() {
    this.disconnect(false);
    this.setStatus('connecting', 'Sincronizando configuración Realtime...');

    let config;
    try {
      config = await this.api.getRealtimeConfig();
    } catch (err) {
      this.setStatus('error', err.message);
      this.scheduleReconnect();
      return;
    }

    const canUseSupabase = Boolean(
      config.enabled &&
      config.supabase_url &&
      config.supabase_anon_key &&
      window.supabase &&
      typeof window.supabase.createClient === 'function'
    );

    if (!canUseSupabase) {
      this.mode = 'polling';
      this.setStatus('polling', 'Canal local por polling autenticado');
      this.startFallbackPolling();
      return;
    }

    try {
      this.mode = 'websocket';
      if (!this.supabaseClient) {
        this.supabaseClient = window.supabase.createClient(
          config.supabase_url,
          config.supabase_anon_key,
          {
            realtime: {
              params: {
                eventsPerSecond: 10,
              },
            },
          }
        );
      }

      const username = this.api.getUsername() || 'operador';
      const channelName = config.channel || 'world-machine-agenda';

      this.channel = this.supabaseClient
        .channel(`realtime:${channelName}`, {
          config: {
            presence: { key: `${username}-${Math.floor(Math.random() * 1000)}` },
          },
        })
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: config.schema || 'public',
            table: config.table || 'contactos_eventotiemporeal',
            filter: config.filter || `canal=eq.${channelName}`,
          },
          (payload) => {
            if (payload && payload.new) {
              this.handleIncomingEvent(payload.new, true);
            }
          }
        )
        .on('presence', { event: 'sync' }, () => {
          if (!this.channel) return;
          const state = this.channel.presenceState();
          const users = [];
          Object.values(state).forEach((presences) => {
            (presences || []).forEach((item) => {
              if (item && item.username) users.push(item.username);
            });
          });
          this.onPresenceChange([...new Set(users)]);
        })
        .subscribe(async (status) => {
          if (status === 'SUBSCRIBED') {
            this.reconnectAttempts = 0;
            this.stopFallbackPolling();
            this.setStatus('connected', `WebSocket Supabase (${channelName})`);
            try {
              await this.channel.track({
                username,
                joined_at: new Date().toISOString(),
              });
            } catch (trackErr) {
              console.warn('Presence track warning:', trackErr);
            }
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            this.setStatus('error', `Canal Realtime interrumpido (${status})`);
            this.startFallbackPolling();
            this.scheduleReconnect();
          } else if (status === 'CLOSED') {
            if (this.status !== 'disconnected') {
              this.setStatus('reconnecting', 'Reconectando canal Realtime...');
              this.scheduleReconnect();
            }
          }
        });
    } catch (err) {
      this.setStatus('error', err.message);
      this.startFallbackPolling();
      this.scheduleReconnect();
    }
  }

  handleIncomingEvent(evento, isLive = true) {
    if (!evento || !evento.id) return;
    if (this.seenEventIds.has(evento.id)) return;
    this.seenEventIds.add(evento.id);
    this.onEvent(evento, isLive);
  }

  seedInitialEvents(events = []) {
    events.forEach((ev) => {
      if (ev && ev.id) this.seenEventIds.add(ev.id);
    });
  }

  startFallbackPolling() {
    if (this.pollingTimer) return;
    this.pollingTimer = setInterval(async () => {
      if (!this.api.isAuthenticated()) return;
      try {
        const eventos = await this.api.getRealtimeEventos();
        // Procesar del mas antiguo al mas nuevo para mantener orden cronologico
        [...eventos].reverse().forEach((ev) => this.handleIncomingEvent(ev, true));
      } catch (e) {
        console.warn('Polling Realtime fallback error:', e.message);
      }
    }, 6000);
  }

  stopFallbackPolling() {
    if (this.pollingTimer) {
      clearInterval(this.pollingTimer);
      this.pollingTimer = null;
    }
  }

  scheduleReconnect() {
    if (this.reconnectTimer || !this.api.isAuthenticated()) return;
    this.reconnectAttempts += 1;
    const delay = Math.min(this.maxBackoffMs, 2000 * Math.pow(1.6, this.reconnectAttempts - 1));
    this.setStatus('reconnecting', `Reintentando en ${Math.round(delay / 1000)}s...`);
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (this.api.isAuthenticated()) {
        this.connect();
      }
    }, delay);
  }

  disconnect(updateState = true) {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.stopFallbackPolling();
    if (this.channel && this.supabaseClient) {
      try {
        this.supabaseClient.removeChannel(this.channel);
      } catch (e) {
        console.warn('Error cerrando canal Realtime:', e);
      }
      this.channel = null;
    }
    if (updateState) {
      this.onPresenceChange([]);
      this.setStatus('disconnected', 'Sesión no conectada');
    }
  }
}

window.WorldMachineRealtime = WorldMachineRealtime;
