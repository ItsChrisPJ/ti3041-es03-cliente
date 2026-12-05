/**
 * Application Controller (OneShot: The World Machine - ES04)
 * Coordina CRUD JWT, GroqCloud IA, Supabase Realtime + Presence, Three.js 3D y Chart.js.
 */

document.addEventListener('DOMContentLoaded', () => {
  const api = window.apiClient;
  let sunSceneInstance = null;
  let chartsInstance = null;
  let realtimeInstance = null;
  let currentContacts = [];
  let highlightedContactIds = [];
  let activeCategoryFilter = 'ALL';
  let deleteTargetId = null;
  let realtimeFeedItems = [];

  // DOM
  const contactsContainer = document.getElementById('contacts-container');
  const searchInput = document.getElementById('search-input');
  const totalCountEl = document.getElementById('stat-total');
  const iaTotalEl = document.getElementById('stat-ia-total');
  const iaLatencyEl = document.getElementById('stat-ia-latency');
  const gmailOutlookEl = document.getElementById('stat-gmail-outlook');
  const inacapCountEl = document.getElementById('stat-inacap');
  const rtEventsCountEl = document.getElementById('stat-realtime-events');
  const userDisplayEl = document.getElementById('user-display');
  const authBtnEl = document.getElementById('auth-action-btn');
  const currentHostDisplay = document.getElementById('current-host-display');
  const offlineAlert = document.getElementById('offline-alert');
  const threeNodesCountEl = document.getElementById('three-nodes-count');
  const activeFilterChip = document.getElementById('active-filter-chip');
  const clearCategoryFilterBtn = document.getElementById('clear-category-filter-btn');

  // Realtime DOM
  const rtBadge = document.getElementById('realtime-status-badge');
  const rtStatusText = document.getElementById('realtime-status-text');
  const rtDetailText = document.getElementById('realtime-detail-text');
  const rtFeedList = document.getElementById('realtime-feed-list');
  const presenceCountEl = document.getElementById('presence-count');
  const presenceUsersBar = document.getElementById('presence-users-bar');

  // Modals
  const loginModal = new bootstrap.Modal(document.getElementById('loginModal'));
  const contactModal = new bootstrap.Modal(document.getElementById('contactModal'));
  const deleteModal = new bootstrap.Modal(document.getElementById('deleteConfirmModal'));
  const configModal = new bootstrap.Modal(document.getElementById('configModal'));
  const tokenInfoModal = new bootstrap.Modal(document.getElementById('tokenInfoModal'));

  function escapeHtml(value) {
    const div = document.createElement('div');
    div.innerText = value == null ? '' : String(value);
    return div.innerHTML;
  }

  function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `oneshot-toast ${type}`;
    let iconClass = 'bi-info-circle-fill text-info';
    if (type === 'success') iconClass = 'bi-check-circle-fill text-success';
    if (type === 'error') iconClass = 'bi-exclamation-triangle-fill text-danger';

    toast.innerHTML = `
      <i class="bi ${iconClass} fs-5"></i>
      <div class="flex-grow-1" style="font-size: 0.9rem;">${escapeHtml(message)}</div>
      <button type="button" class="btn-close btn-close-white ms-2" style="font-size: 0.75rem;"></button>
    `;

    toast.querySelector('.btn-close').addEventListener('click', () => toast.remove());
    container.appendChild(toast);
    setTimeout(() => {
      if (toast.parentElement) toast.remove();
    }, 4500);
  }

  // 1. Inicializar Constelacion 3D Three.js
  try {
    sunSceneInstance = new window.SunScene('three-canvas-container', {
      tooltipId: 'three-node-tooltip',
      loaderId: 'three-loader',
      onContactSelect: (contacto) => {
        showToast(`Nodo 3D seleccionado: ${contacto.nombre} (${contacto.categoria_ia || 'Sin Clasificar'})`, 'info');
        const card = contactsContainer.querySelector(`[data-id="${contacto.id}"]`);
        if (card) {
          card.scrollIntoView({ behavior: 'smooth', block: 'center' });
          card.classList.add('card-highlighted');
          setTimeout(() => card.classList.remove('card-highlighted'), 2200);
        }
      },
    });
  } catch (err) {
    console.error('Error inicializando Three.js:', err);
    const loader = document.getElementById('three-loader');
    if (loader) loader.innerHTML = '<span class="text-warning small">Modo 3D no disponible en este navegador.</span>';
  }

  // 2. Inicializar Chart.js
  chartsInstance = new window.AgendaCharts({
    onCategorySelect: (categoriaKey) => {
      setCategoryFilter(categoriaKey);
    },
  });

  // 3. Inicializar Modulo Supabase Realtime
  realtimeInstance = new window.WorldMachineRealtime(api, {
    onStatusChange: (status, detail, mode) => {
      if (!rtBadge || !rtStatusText) return;
      rtBadge.className = `realtime-pill ${status}`;
      const labelMap = {
        connected: 'Realtime: En Vivo',
        connecting: 'Realtime: Conectando...',
        reconnecting: 'Realtime: Reconectando...',
        polling: 'Realtime: Polling Activo',
        error: 'Realtime: Error',
        disconnected: 'Realtime: Offline',
      };
      rtStatusText.textContent = labelMap[status] || `Realtime: ${status}`;
      if (rtDetailText) rtDetailText.textContent = detail || mode;
    },
    onPresenceChange: (users) => {
      if (presenceCountEl) presenceCountEl.textContent = `${users.length} online`;
      if (presenceUsersBar) {
        presenceUsersBar.innerHTML = users
          .map((u) => `<span class="mono-tag cyan"><i class="bi bi-person-check me-1"></i>${escapeHtml(u)}</span>`)
          .join('');
      }
    },
    onEvent: (evento, isLive) => {
      prependRealtimeEvent(evento);
      if (isLive) {
        showToast(`Evento en vivo: ${evento.etiqueta}`, 'info');
        if (sunSceneInstance) {
          const color = evento.tipo_evento.includes('ELIMINADO')
            ? 0xf43f5e
            : evento.tipo_evento.includes('IA')
              ? 0xa855f7
              : 0x22d3ee;
          sunSceneInstance.triggerRealtimeWave(color);
        }
        // Actualizar lista, 3D y graficos sin recargar la pagina
        refreshDashboardData();
      }
    },
  });

  if (currentHostDisplay) {
    currentHostDisplay.textContent = api.getBaseUrl();
  }

  // 4. Auth UI
  function updateAuthUI() {
    const isAuth = api.isAuthenticated();
    if (isAuth) {
      const user = api.getUsername();
      userDisplayEl.innerHTML = `
        <span class="mono-tag cyan me-2"><i class="bi bi-shield-check me-1"></i>JWT Activo</span>
        <button class="btn btn-sm btn-oneshot-outline me-2" id="view-token-btn">
          <i class="bi bi-key-fill text-warning me-1"></i>Token
        </button>
        <span class="text-white fw-bold me-2"><i class="bi bi-person-circle me-1 text-warning"></i>${escapeHtml(user)}</span>
      `;
      authBtnEl.textContent = 'Cerrar Sesión';
      authBtnEl.className = 'btn btn-sm btn-outline-danger';
      authBtnEl.onclick = () => {
        api.logout();
        realtimeInstance.disconnect(true);
        showToast('Sesión cerrada correctamente.', 'info');
        updateAuthUI();
        renderEmptyState('Inicia sesión para acceder a la base de datos de contactos.');
      };

      const viewTokenBtn = document.getElementById('view-token-btn');
      if (viewTokenBtn) viewTokenBtn.onclick = () => openTokenModal();
    } else {
      userDisplayEl.innerHTML = `<span class="mono-tag me-2"><i class="bi bi-lock me-1"></i>No autenticado</span>`;
      authBtnEl.textContent = 'Acceder con JWT';
      authBtnEl.className = 'btn btn-sm btn-oneshot-sun';
      authBtnEl.onclick = () => loginModal.show();
    }
  }

  function renderSkeletons(count = 6) {
    contactsContainer.innerHTML = '';
    for (let i = 0; i < count; i++) {
      const col = document.createElement('div');
      col.className = 'col-md-6 col-lg-4';
      col.innerHTML = `<div class="skeleton-card"></div>`;
      contactsContainer.appendChild(col);
    }
  }

  function setCategoryFilter(category) {
    activeCategoryFilter = category || 'ALL';
    document.querySelectorAll('.three-filter-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.category === activeCategoryFilter);
    });
    if (activeCategoryFilter === 'ALL') {
      if (activeFilterChip) activeFilterChip.classList.add('d-none');
      if (clearCategoryFilterBtn) clearCategoryFilterBtn.classList.add('d-none');
    } else {
      if (activeFilterChip) {
        activeFilterChip.textContent = `Categoría: ${activeCategoryFilter}`;
        activeFilterChip.classList.remove('d-none');
      }
      if (clearCategoryFilterBtn) clearCategoryFilterBtn.classList.remove('d-none');
    }
    loadContacts(searchInput.value);
  }

  async function refreshDashboardData() {
    if (!api.isAuthenticated()) return;
    await Promise.all([
      loadContacts(searchInput.value, false),
      loadStats(),
      loadIAHistory(),
    ]);
  }

  async function loadContacts(query = '', showSkeletons = true) {
    if (!api.isAuthenticated()) {
      renderEmptyState('Debes iniciar sesión con tu token JWT para visualizar los contactos.');
      return;
    }

    if (showSkeletons) renderSkeletons(6);
    if (offlineAlert) offlineAlert.classList.add('d-none');

    try {
      const catFilter = activeCategoryFilter === 'ALL' ? '' : activeCategoryFilter;
      const data = await api.getContactos(query, catFilter);
      const list = data.results ? data.results : data;
      currentContacts = list;

      if (data.isOfflineFallback && offlineAlert) {
        offlineAlert.classList.remove('d-none');
      }

      renderContacts(currentContacts);
      if (sunSceneInstance) {
        sunSceneInstance.updateContacts(currentContacts, highlightedContactIds, activeCategoryFilter);
      }
      if (threeNodesCountEl) {
        threeNodesCountEl.textContent = `${currentContacts.length} nodos activos`;
      }
    } catch (err) {
      renderEmptyState(`Error al cargar datos: ${err.message}`);
      showToast(err.message, 'error');
    }
  }

  function getCategoryBadgeClass(cat) {
    const map = {
      Academico: 'badge-cat-academico',
      Profesional: 'badge-cat-profesional',
      Personal: 'badge-cat-personal',
      Soporte: 'badge-cat-soporte',
    };
    return map[cat] || 'badge-cat-default';
  }

  function getPriorityBadgeClass(prio) {
    if (prio === 'alta') return 'bg-danger text-white';
    if (prio === 'baja') return 'bg-success text-white';
    return 'bg-secondary text-white';
  }

  function renderContacts(contacts) {
    contactsContainer.innerHTML = '';

    if (!contacts || contacts.length === 0) {
      renderEmptyState('No se encontraron contactos para el filtro actual.');
      return;
    }

    contacts.forEach((c) => {
      const initial = (c.nombre || '?').charAt(0).toUpperCase();
      const isHighlighted = highlightedContactIds.includes(c.id);
      const tagsHtml = (c.etiquetas_ia || [])
        .slice(0, 4)
        .map((t) => `<span class="ia-tag">#${escapeHtml(t)}</span>`)
        .join('');

      const col = document.createElement('div');
      col.className = 'col-md-6 col-lg-4';

      col.innerHTML = `
        <div class="contact-card h-100 d-flex flex-column justify-content-between ${isHighlighted ? 'card-highlighted' : ''}" data-id="${c.id}">
          <div>
            <div class="d-flex align-items-center justify-content-between mb-2">
              <div class="d-flex align-items-center gap-3">
                <div class="avatar-circle">${escapeHtml(initial)}</div>
                <div>
                  <h5 class="mb-0 fw-bold text-white">${escapeHtml(c.nombre)}</h5>
                  <span class="mono-tag" style="font-size: 0.65rem;">ID #${c.id}</span>
                </div>
              </div>
              <button class="btn btn-sm btn-oneshot-outline p-1 px-2 inspect-sun-btn" title="Iluminar en 3D" data-id="${c.id}">
                <i class="bi bi-lightbulb-fill text-warning"></i>
              </button>
            </div>

            <div class="d-flex flex-wrap gap-1 mb-3">
              <span class="badge ${getCategoryBadgeClass(c.categoria_ia)}">${escapeHtml(c.categoria_ia || 'Sin Clasificar')}</span>
              <span class="badge ${getPriorityBadgeClass(c.prioridad_ia)}">Prioridad: ${escapeHtml(c.prioridad_ia || 'media')}</span>
            </div>

            <div class="contact-info-line"><i class="bi bi-envelope-fill"></i><span>${escapeHtml(c.correo)}</span></div>
            <div class="contact-info-line"><i class="bi bi-telephone-fill"></i><span>${escapeHtml(c.telefono)}</span></div>
            <div class="contact-info-line"><i class="bi bi-geo-alt-fill"></i><span>${escapeHtml(c.direccion)}</span></div>

            ${c.resumen_ia ? `
              <div class="ia-contact-summary mt-2">
                <div class="small text-info fw-semibold"><i class="bi bi-stars me-1"></i>Análisis Groq IA</div>
                <div class="small text-light opacity-90">${escapeHtml(c.resumen_ia)}</div>
                ${c.sugerencia_ia ? `<div class="text-warning mt-1" style="font-size:0.75rem;"><i class="bi bi-arrow-return-right me-1"></i>${escapeHtml(c.sugerencia_ia)}</div>` : ''}
                ${tagsHtml ? `<div class="d-flex flex-wrap gap-1 mt-1">${tagsHtml}</div>` : ''}
              </div>
            ` : ''}
          </div>

          <div class="d-flex flex-wrap justify-content-between gap-2 pt-3 mt-3 border-top" style="border-color: rgba(255,255,255,0.06) !important;">
            <button class="btn btn-sm btn-oneshot-sun analyze-ia-btn" data-id="${c.id}">
              <i class="bi bi-cpu me-1"></i>Analizar IA
            </button>
            <div class="d-flex gap-2">
              <button class="btn btn-sm btn-oneshot-outline edit-btn" data-id="${c.id}">
                <i class="bi bi-pencil-square me-1"></i>Editar
              </button>
              <button class="btn btn-sm btn-outline-danger delete-btn" data-id="${c.id}" data-name="${escapeHtml(c.nombre)}">
                <i class="bi bi-trash3"></i>
              </button>
            </div>
          </div>
        </div>
      `;

      col.querySelector('.analyze-ia-btn').addEventListener('click', (e) => handleAnalyzeContact(c.id, e.currentTarget));
      col.querySelector('.edit-btn').addEventListener('click', () => openEditModal(c));
      col.querySelector('.delete-btn').addEventListener('click', () => openDeleteModal(c.id, c.nombre));
      col.querySelector('.inspect-sun-btn').addEventListener('click', () => {
        if (sunSceneInstance) sunSceneInstance.pulseLight(0xfef08a);
        showToast(`Nodo "${c.nombre}" iluminado en la Constelación 3D`, 'info');
      });

      contactsContainer.appendChild(col);
    });
  }

  async function handleAnalyzeContact(contactId, btnEl) {
    const originalHtml = btnEl.innerHTML;
    btnEl.disabled = true;
    btnEl.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>IA...';

    try {
      const res = await api.analizarContactoIA(contactId);
      const updated = res.contacto;
      showToast(
        `Groq IA clasificó a ${updated.nombre} como ${updated.categoria_ia} (${res.analisis.latencia_ms} ms)`,
        'success'
      );
      if (sunSceneInstance) sunSceneInstance.triggerRealtimeWave(0xa855f7);
      await refreshDashboardData();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      btnEl.disabled = false;
      btnEl.innerHTML = originalHtml;
    }
  }

  function renderEmptyState(message) {
    contactsContainer.innerHTML = `
      <div class="col-12 text-center py-5">
        <div class="glass-panel p-5 mx-auto" style="max-width: 520px;">
          <i class="bi bi-sun fs-1 text-warning mb-3 d-inline-block"></i>
          <h4 class="text-white fw-bold mb-2">Memoria del Mundo</h4>
          <p class="text-muted mb-4">${escapeHtml(message)}</p>
          ${!api.isAuthenticated() ? `
            <button class="btn btn-oneshot-sun" onclick="document.getElementById('auth-action-btn').click()">
              <i class="bi bi-key-fill me-2"></i>Iniciar Sesión con JWT
            </button>
          ` : `
            <button class="btn btn-oneshot-cyan" id="create-first-btn">
              <i class="bi bi-plus-circle me-2"></i>Crear Nuevo Contacto
            </button>
          `}
        </div>
      </div>
    `;
    const createFirst = document.getElementById('create-first-btn');
    if (createFirst) createFirst.addEventListener('click', () => openCreateModal());
  }

  async function loadStats() {
    try {
      const stats = await api.getStats();
      if (!stats) return;

      if (totalCountEl) totalCountEl.textContent = stats.total_contactos || 0;
      if (iaTotalEl) iaTotalEl.textContent = stats.total_analisis_ia || 0;
      if (iaLatencyEl) iaLatencyEl.textContent = `${stats.latencia_promedio_ia_ms || 0} ms prom.`;
      if (gmailOutlookEl) {
        gmailOutlookEl.textContent = (stats.proveedores?.gmail || 0) + (stats.proveedores?.outlook || 0);
      }
      if (inacapCountEl) inacapCountEl.textContent = stats.proveedores?.inacap || 0;
      if (rtEventsCountEl) rtEventsCountEl.textContent = `${stats.ultimos_eventos_count || 0} eventos RT`;

      if (chartsInstance) chartsInstance.render(stats);
    } catch (e) {
      console.warn('No se pudieron actualizar estadísticas:', e);
    }
  }

  async function loadIAHistory() {
    const historyEl = document.getElementById('ia-history-list');
    if (!historyEl || !api.isAuthenticated()) return;
    try {
      const items = await api.getHistorialIA();
      if (!items || items.length === 0) {
        historyEl.innerHTML = '<div class="text-muted small">Aún no hay análisis registrados.</div>';
        return;
      }
      historyEl.innerHTML = items.map((item) => `
        <div class="realtime-item">
          <div class="d-flex justify-content-between align-items-center mb-1">
            <span class="mono-tag ${item.exito ? 'cyan' : ''}">${escapeHtml(item.tipo.toUpperCase())}</span>
            <span class="text-muted" style="font-size:0.72rem;">${escapeHtml(item.modelo)} · ${item.latencia_ms} ms</span>
          </div>
          <div class="small text-white">${escapeHtml(item.resumen || item.error_detalle || item.entrada)}</div>
          <div class="text-muted" style="font-size:0.7rem;">Por ${escapeHtml(item.usuario_username || 'niko')} · ${new Date(item.creado_en).toLocaleString()}</div>
        </div>
      `).join('');
    } catch (e) {
      console.warn('Error cargando historial IA:', e);
    }
  }

  async function loadInitialRealtimeEvents() {
    if (!api.isAuthenticated()) return;
    try {
      const eventos = await api.getRealtimeEventos();
      realtimeFeedItems = eventos || [];
      realtimeInstance.seedInitialEvents(realtimeFeedItems);
      renderRealtimeFeed();
    } catch (e) {
      console.warn('Error cargando eventos iniciales:', e);
    }
  }

  function prependRealtimeEvent(evento) {
    realtimeFeedItems = [evento, ...realtimeFeedItems.filter((e) => e.id !== evento.id)].slice(0, 25);
    renderRealtimeFeed();
  }

  function renderRealtimeFeed() {
    if (!rtFeedList) return;
    if (!realtimeFeedItems.length) {
      rtFeedList.innerHTML = '<div class="text-muted small">Sin eventos recientes en el canal.</div>';
      return;
    }
    rtFeedList.innerHTML = realtimeFeedItems.map((ev) => `
      <div class="realtime-item animate__animated animate__fadeIn">
        <div class="d-flex justify-content-between align-items-center mb-1">
          <span class="mono-tag purple">${escapeHtml(ev.tipo_evento)}</span>
          <span class="text-muted" style="font-size:0.7rem;">${new Date(ev.creado_en).toLocaleTimeString()}</span>
        </div>
        <div class="small text-white">${escapeHtml(ev.etiqueta)}</div>
        <div class="text-muted" style="font-size:0.7rem;">Actor: ${escapeHtml(ev.actor)} · Categoría: ${escapeHtml(ev.categoria)}</div>
      </div>
    `).join('');
  }

  // --- Eventos Consulta Semantica IA ---
  const iaQueryForm = document.getElementById('ia-query-form');
  const iaQueryInput = document.getElementById('ia-query-input');
  const iaQueryResult = document.getElementById('ia-query-result');
  const iaQueryError = document.getElementById('ia-query-error');
  const iaQueryLoading = document.getElementById('ia-query-loading');
  const iaQuerySubmit = document.getElementById('ia-query-submit');

  document.querySelectorAll('.ia-chip-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      iaQueryInput.value = btn.dataset.query;
      iaQueryForm.dispatchEvent(new Event('submit'));
    });
  });

  iaQueryForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!api.isAuthenticated()) {
      loginModal.show();
      return;
    }

    const pregunta = iaQueryInput.value.trim();
    iaQueryError.classList.add('d-none');
    iaQueryResult.classList.add('d-none');
    iaQueryLoading.classList.remove('d-none');
    iaQuerySubmit.disabled = true;

    try {
      const data = await api.consultarIA(pregunta);
      highlightedContactIds = (data.contactos_recomendados || []).map((c) => c.id);

      const insightsHtml = (data.insights || [])
        .map((ins) => `<li>${escapeHtml(ins)}</li>`)
        .join('');
      const recCardsHtml = (data.contactos_recomendados || [])
        .map((c) => `<span class="mono-tag cyan me-1 mb-1 d-inline-block">${escapeHtml(c.nombre)} (${escapeHtml(c.categoria_ia)})</span>`)
        .join('');

      iaQueryResult.innerHTML = `
        <div class="d-flex justify-content-between align-items-center mb-2">
          <span class="text-warning fw-bold"><i class="bi bi-stars me-1"></i>Respuesta de The World Machine Oracle</span>
          <span class="mono-tag">${escapeHtml(data.modelo)} · ${data.latencia_ms} ms</span>
        </div>
        <p class="text-white mb-2">${escapeHtml(data.respuesta)}</p>
        ${insightsHtml ? `<ul class="small text-light opacity-90 mb-2">${insightsHtml}</ul>` : ''}
        <div class="small text-info mb-2"><strong>Acción sugerida:</strong> ${escapeHtml(data.accion_sugerida)}</div>
        ${recCardsHtml ? `<div class="mt-2"><small class="text-muted d-block mb-1">Contactos destacados (iluminados en 3D):</small>${recCardsHtml}</div>` : ''}
      `;
      iaQueryResult.classList.remove('d-none');
      renderContacts(currentContacts);
      if (sunSceneInstance) {
        sunSceneInstance.updateContacts(currentContacts, highlightedContactIds, activeCategoryFilter);
        sunSceneInstance.triggerRealtimeWave(0xfbbf24);
      }
      loadIAHistory();
      loadStats();
    } catch (err) {
      iaQueryError.textContent = err.message;
      iaQueryError.classList.remove('d-none');
    } finally {
      iaQueryLoading.classList.add('d-none');
      iaQuerySubmit.disabled = false;
    }
  });

  // --- Eventos Extraccion IA desde Texto ---
  const iaExtractForm = document.getElementById('ia-extract-form');
  const iaExtractInput = document.getElementById('ia-extract-input');
  const iaExtractError = document.getElementById('ia-extract-error');
  const iaExtractLoading = document.getElementById('ia-extract-loading');
  const iaExtractResult = document.getElementById('ia-extract-result');
  const iaExtractSubmit = document.getElementById('ia-extract-submit');

  document.getElementById('ia-extract-sample-btn').addEventListener('click', () => {
    iaExtractInput.value = 'Hola equipo, soy Mateo Paredes, Arquitecto Cloud en INACAP Santiago. Me pueden escribir a mateo.paredes@inacap.cl o llamar al +56 9 6543 2109. Oficina en Av. Ejercito 141, Santiago.';
  });

  iaExtractForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!api.isAuthenticated()) {
      loginModal.show();
      return;
    }

    iaExtractError.classList.add('d-none');
    iaExtractResult.classList.add('d-none');
    iaExtractLoading.classList.remove('d-none');
    iaExtractSubmit.disabled = true;

    try {
      const data = await api.extraerContactoIA(iaExtractInput.value.trim());
      const b = data.borrador || {};
      iaExtractResult.innerHTML = `
        <div class="d-flex justify-content-between align-items-center mb-2">
          <span class="text-info fw-bold"><i class="bi bi-person-vcard me-1"></i>Borrador Extraído (Confianza ${Math.round((data.confianza || 0) * 100)}%)</span>
          <span class="mono-tag">${escapeHtml(data.modelo)} · ${data.latencia_ms} ms</span>
        </div>
        <div class="small text-light mb-1"><strong>Nombre:</strong> ${escapeHtml(b.nombre || 'No detectado')}</div>
        <div class="small text-light mb-1"><strong>Correo:</strong> ${escapeHtml(b.correo || 'No detectado')}</div>
        <div class="small text-light mb-1"><strong>Teléfono:</strong> ${escapeHtml(b.telefono || 'No detectado')}</div>
        <div class="small text-light mb-2"><strong>Dirección:</strong> ${escapeHtml(b.direccion || 'No detectada')}</div>
        ${data.notas ? `<div class="small text-muted mb-2">${escapeHtml(data.notas)}</div>` : ''}
        <button type="button" class="btn btn-sm btn-oneshot-cyan" id="apply-extracted-btn">
          <i class="bi bi-box-arrow-in-up-right me-1"></i>Cargar en Formulario de Contacto
        </button>
      `;
      iaExtractResult.classList.remove('d-none');
      document.getElementById('apply-extracted-btn').addEventListener('click', () => {
        openCreateModal(b);
      });
      loadIAHistory();
    } catch (err) {
      iaExtractError.textContent = err.message;
      iaExtractError.classList.remove('d-none');
    } finally {
      iaExtractLoading.classList.add('d-none');
      iaExtractSubmit.disabled = false;
    }
  });

  // --- Controles 3D y Filtros ---
  document.querySelectorAll('.three-filter-btn').forEach((btn) => {
    btn.addEventListener('click', () => setCategoryFilter(btn.dataset.category));
  });
  if (clearCategoryFilterBtn) {
    clearCategoryFilterBtn.addEventListener('click', () => setCategoryFilter('ALL'));
  }
  document.getElementById('three-reset-btn').addEventListener('click', () => {
    if (sunSceneInstance) sunSceneInstance.resetView();
  });
  document.getElementById('three-pulse-btn').addEventListener('click', () => {
    if (sunSceneInstance) sunSceneInstance.triggerRealtimeWave(0xfef08a);
  });
  document.getElementById('realtime-reconnect-btn').addEventListener('click', () => {
    if (api.isAuthenticated()) {
      realtimeInstance.connect();
      showToast('Reconectando canal Supabase Realtime...', 'info');
    } else {
      loginModal.show();
    }
  });

  // --- Modales CRUD ---
  function openCreateModal(prefill = null) {
    document.getElementById('contactModalLabel').innerHTML = '<i class="bi bi-person-plus-fill me-2 text-warning"></i>Nuevo Contacto en la Memoria';
    document.getElementById('contact-id').value = '';
    document.getElementById('contact-nombre').value = prefill?.nombre || '';
    document.getElementById('contact-correo').value = prefill?.correo || '';
    document.getElementById('contact-telefono').value = prefill?.telefono || '';
    document.getElementById('contact-direccion').value = prefill?.direccion || '';
    document.getElementById('contact-form-error').classList.add('d-none');
    contactModal.show();
  }

  function openEditModal(contacto) {
    document.getElementById('contactModalLabel').innerHTML = `<i class="bi bi-pencil-fill me-2 text-warning"></i>Editar Contacto: ${escapeHtml(contacto.nombre)}`;
    document.getElementById('contact-id').value = contacto.id;
    document.getElementById('contact-nombre').value = contacto.nombre;
    document.getElementById('contact-correo').value = contacto.correo;
    document.getElementById('contact-telefono').value = contacto.telefono;
    document.getElementById('contact-direccion').value = contacto.direccion;
    document.getElementById('contact-form-error').classList.add('d-none');
    contactModal.show();
  }

  function openDeleteModal(id, name) {
    deleteTargetId = id;
    document.getElementById('delete-target-name').textContent = name;
    deleteModal.show();
  }

  function openTokenModal() {
    const access = api.getAccessToken();
    const refresh = api.getRefreshToken();
    document.getElementById('token-display').value = access || 'No disponible';
    document.getElementById('token-refresh-display').value = refresh || 'No disponible';
    const payloadDisplay = document.getElementById('token-payload-display');
    if (payloadDisplay && access) {
      try {
        payloadDisplay.textContent = JSON.stringify(api.decodeToken(access), null, 2);
      } catch (e) {
        payloadDisplay.textContent = 'Error decodificando token.';
      }
    }
    tokenInfoModal.show();
  }

  document.getElementById('force-refresh-token-btn').addEventListener('click', async () => {
    const ok = await api.tryRefreshToken();
    if (ok) {
      showToast('Access Token refrescado con éxito.', 'success');
      openTokenModal();
    } else {
      showToast('No fue posible refrescar el token.', 'error');
    }
  });

  // Guardar Contacto
  document.getElementById('contact-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errorAlert = document.getElementById('contact-form-error');
    errorAlert.classList.add('d-none');

    const id = document.getElementById('contact-id').value;
    const payload = {
      nombre: document.getElementById('contact-nombre').value.trim(),
      correo: document.getElementById('contact-correo').value.trim(),
      telefono: document.getElementById('contact-telefono').value.trim(),
      direccion: document.getElementById('contact-direccion').value.trim(),
    };

    const submitBtn = document.getElementById('save-contact-btn');
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Guardando...';

    try {
      if (id) {
        await api.updateContacto(id, payload);
        showToast(`Contacto "${payload.nombre}" actualizado con éxito.`, 'success');
      } else {
        await api.createContacto(payload);
        showToast(`Nuevo contacto "${payload.nombre}" creado exitosamente.`, 'success');
      }
      contactModal.hide();
      await refreshDashboardData();
      await loadInitialRealtimeEvents();
    } catch (err) {
      errorAlert.textContent = err.message;
      errorAlert.classList.remove('d-none');
    } finally {
      submitBtn.disabled = false;
      submitBtn.innerHTML = '<i class="bi bi-save me-2"></i>Guardar en la Red';
    }
  });

  // Confirmar Borrado
  document.getElementById('confirm-delete-btn').addEventListener('click', async () => {
    if (!deleteTargetId) return;
    const btn = document.getElementById('confirm-delete-btn');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Eliminando...';

    try {
      await api.deleteContacto(deleteTargetId);
      showToast('Contacto eliminado correctamente de la memoria.', 'info');
      deleteModal.hide();
      await refreshDashboardData();
      await loadInitialRealtimeEvents();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.innerHTML = '<i class="bi bi-trash3 me-1"></i>Eliminar Definitivamente';
      deleteTargetId = null;
    }
  });

  // Login JWT
  document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errorAlert = document.getElementById('login-form-error');
    errorAlert.classList.add('d-none');

    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value;
    const submitBtn = document.getElementById('login-submit-btn');

    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Autenticando...';

    try {
      await api.login(username, password);
      showToast(`¡Bienvenido, ${username}! JWT sincronizado.`, 'success');
      loginModal.hide();
      updateAuthUI();
      await refreshDashboardData();
      await loadInitialRealtimeEvents();
      await realtimeInstance.connect();
    } catch (err) {
      errorAlert.textContent = err.message;
      errorAlert.classList.remove('d-none');
    } finally {
      submitBtn.disabled = false;
      submitBtn.innerHTML = '<i class="bi bi-box-arrow-in-right me-2"></i>Obtener Token Bearer';
    }
  });

  document.getElementById('quick-demo-btn').addEventListener('click', () => {
    document.getElementById('login-username').value = 'niko';
    document.getElementById('login-password').value = 'TheWorldMachine123!';
    showToast('Credenciales de evaluación cargadas ("niko")', 'info');
  });

  document.getElementById('config-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const newHost = document.getElementById('config-api-url').value.trim();
    if (newHost) {
      api.setBaseUrl(newHost);
      if (currentHostDisplay) currentHostDisplay.textContent = newHost;
      showToast(`Servidor configurado a: ${newHost}`, 'success');
      configModal.hide();
      if (api.isAuthenticated()) {
        await refreshDashboardData();
        await loadInitialRealtimeEvents();
        await realtimeInstance.connect();
      }
    }
  });

  document.getElementById('open-config-btn').addEventListener('click', () => {
    document.getElementById('config-api-url').value = api.getBaseUrl();
    configModal.show();
  });

  let debounceTimer;
  searchInput.addEventListener('input', (e) => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => loadContacts(e.target.value), 350);
  });

  document.getElementById('btn-new-contact').addEventListener('click', () => {
    if (!api.isAuthenticated()) loginModal.show();
    else openCreateModal();
  });

  window.addEventListener('oneshot-auth-expired', () => {
    realtimeInstance.disconnect(true);
    updateAuthUI();
    showToast('Tu sesión ha expirado. Ingresa tus credenciales nuevamente.', 'error');
    loginModal.show();
  });

  window.addEventListener('oneshot-logged-out', () => {
    realtimeInstance.disconnect(true);
    updateAuthUI();
    renderEmptyState('Sesión cerrada. Inicia sesión para ver la agenda.');
  });

  // Arranque inicial
  updateAuthUI();
  if (api.isAuthenticated()) {
    refreshDashboardData().then(() => {
      loadInitialRealtimeEvents();
      realtimeInstance.connect();
    });
  } else {
    ['chart-categories-loader', 'chart-providers-loader'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.classList.add('d-none');
    });
    ['chart-categories-empty', 'chart-providers-empty'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.classList.remove('d-none');
    });
    renderEmptyState('Por favor, autentícate con JWT para acceder a la Agenda Inteligente.');
  }
});
