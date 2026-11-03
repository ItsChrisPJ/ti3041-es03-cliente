/**
 * Application Controller (OneShot: The World Machine)
 * Coordina la vista, eventos de usuario, Three.js y llamadas a la API REST.
 */

document.addEventListener('DOMContentLoaded', () => {
  // Instancias globales
  const api = window.apiClient;
  let sunSceneInstance = null;
  let currentContacts = [];
  let deleteTargetId = null;

  // Elementos DOM
  const contactsContainer = document.getElementById('contacts-container');
  const searchInput = document.getElementById('search-input');
  const totalCountEl = document.getElementById('stat-total');
  const gmailCountEl = document.getElementById('stat-gmail');
  const outlookCountEl = document.getElementById('stat-outlook');
  const inacapCountEl = document.getElementById('stat-inacap');
  const userDisplayEl = document.getElementById('user-display');
  const authBtnEl = document.getElementById('auth-action-btn');
  const currentHostDisplay = document.getElementById('current-host-display');
  const offlineAlert = document.getElementById('offline-alert');

  // Modales Bootstrap
  const loginModal = new bootstrap.Modal(document.getElementById('loginModal'));
  const contactModal = new bootstrap.Modal(document.getElementById('contactModal'));
  const deleteModal = new bootstrap.Modal(document.getElementById('deleteConfirmModal'));
  const configModal = new bootstrap.Modal(document.getElementById('configModal'));
  const tokenInfoModal = new bootstrap.Modal(document.getElementById('tokenInfoModal'));

  // 1. Inicializar Escena 3D Three.js
  try {
    sunSceneInstance = new window.SunScene('three-canvas-container');
  } catch (err) {
    console.error('Error inicializando Three.js:', err);
  }

  // 2. Comprobar Host actual
  if (currentHostDisplay) {
    currentHostDisplay.textContent = api.getBaseUrl();
  }

  // 3. Sistema de Notificaciones (Toasts)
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
      <div class="flex-grow-1" style="font-size: 0.9rem;">${message}</div>
      <button type="button" class="btn-close btn-close-white ms-2" style="font-size: 0.75rem;"></button>
    `;

    const closeBtn = toast.querySelector('.btn-close');
    closeBtn.addEventListener('click', () => toast.remove());

    container.appendChild(toast);

    setTimeout(() => {
      if (toast.parentElement) toast.remove();
    }, 4500);
  }

  // 4. Actualizar Estado de Autenticación en UI
  function updateAuthUI() {
    const isAuth = api.isAuthenticated();
    if (isAuth) {
      const user = api.getUsername();
      userDisplayEl.innerHTML = `
        <span class="mono-tag cyan me-2"><i class="bi bi-shield-check me-1"></i>JWT Activo</span>
        <button class="btn btn-sm btn-oneshot-outline me-2" id="view-token-btn">
          <i class="bi bi-key-fill text-warning me-1"></i>Token
        </button>
        <span class="text-white fw-bold me-3"><i class="bi bi-person-circle me-1 text-warning"></i>${user}</span>
      `;
      authBtnEl.textContent = 'Cerrar Sesión';
      authBtnEl.className = 'btn btn-sm btn-outline-danger';
      authBtnEl.onclick = () => {
        api.logout();
        showToast('Sesión cerrada correctamente.', 'info');
        updateAuthUI();
        renderEmptyState('Inicia sesión para acceder a la base de datos de contactos.');
      };

      const viewTokenBtn = document.getElementById('view-token-btn');
      if (viewTokenBtn) {
        viewTokenBtn.onclick = () => openTokenModal();
      }
    } else {
      userDisplayEl.innerHTML = `
        <span class="mono-tag me-2"><i class="bi bi-lock me-1"></i>No autenticado</span>
      `;
      authBtnEl.textContent = 'Acceder con JWT';
      authBtnEl.className = 'btn btn-sm btn-oneshot-sun';
      authBtnEl.onclick = () => loginModal.show();
    }
  }

  // 5. Cargar Skeletons
  function renderSkeletons(count = 6) {
    contactsContainer.innerHTML = '';
    for (let i = 0; i < count; i++) {
      const col = document.createElement('div');
      col.className = 'col-md-6 col-lg-4';
      col.innerHTML = `<div class="skeleton-card"></div>`;
      contactsContainer.appendChild(col);
    }
  }

  // 6. Cargar y Renderizar Contactos
  async function loadContacts(query = '') {
    if (!api.isAuthenticated()) {
      renderEmptyState('Debes iniciar sesión con tu token JWT para visualizar los contactos.');
      return;
    }

    renderSkeletons(6);
    if (offlineAlert) offlineAlert.classList.add('d-none');

    try {
      const data = await api.getContactos(query);
      const list = data.results ? data.results : data;
      currentContacts = list;

      if (data.isOfflineFallback && offlineAlert) {
        offlineAlert.classList.remove('d-none');
      }

      renderContacts(currentContacts);
      loadStats();
    } catch (err) {
      renderEmptyState(`Error al cargar datos: ${err.message}`);
      showToast(err.message, 'error');
    }
  }

  // 7. Renderizar Lista de Contactos
  function renderContacts(contacts) {
    contactsContainer.innerHTML = '';

    if (!contacts || contacts.length === 0) {
      renderEmptyState('No se encontraron contactos en la base de datos.');
      return;
    }

    contacts.forEach((c) => {
      const initial = (c.nombre || '?').charAt(0).toUpperCase();
      const col = document.createElement('div');
      col.className = 'col-md-6 col-lg-4';

      col.innerHTML = `
        <div class="contact-card h-100 d-flex flex-column justify-content-between" data-id="${c.id}">
          <div>
            <div class="d-flex align-items-center justify-content-between mb-3">
              <div class="d-flex align-items-center gap-3">
                <div class="avatar-circle">${initial}</div>
                <div>
                  <h5 class="mb-0 fw-bold text-white">${escapeHtml(c.nombre)}</h5>
                  <span class="mono-tag" style="font-size: 0.65rem;">ID #${c.id}</span>
                </div>
              </div>
              <button class="btn btn-sm btn-oneshot-outline p-1 px-2 inspect-sun-btn" title="Iluminar con el Sol" data-id="${c.id}">
                <i class="bi bi-lightbulb-fill text-warning"></i>
              </button>
            </div>

            <div class="contact-info-line">
              <i class="bi bi-envelope-fill"></i>
              <span>${escapeHtml(c.correo)}</span>
            </div>
            <div class="contact-info-line">
              <i class="bi bi-telephone-fill"></i>
              <span>${escapeHtml(c.telefono)}</span>
            </div>
            <div class="contact-info-line">
              <i class="bi bi-geo-alt-fill"></i>
              <span>${escapeHtml(c.direccion)}</span>
            </div>
          </div>

          <div class="d-flex justify-content-end gap-2 pt-3 mt-2 border-top" style="border-color: rgba(255,255,255,0.06) !important;">
            <button class="btn btn-sm btn-oneshot-outline edit-btn" data-id="${c.id}">
              <i class="bi bi-pencil-square me-1"></i>Editar
            </button>
            <button class="btn btn-sm btn-outline-danger delete-btn" data-id="${c.id}" data-name="${escapeHtml(c.nombre)}">
              <i class="bi bi-trash3 me-1"></i>Eliminar
            </button>
          </div>
        </div>
      `;

      // Eventos de botones
      col.querySelector('.edit-btn').addEventListener('click', () => openEditModal(c));
      col.querySelector('.delete-btn').addEventListener('click', () => openDeleteModal(c.id, c.nombre));
      col.querySelector('.inspect-sun-btn').addEventListener('click', () => {
        if (sunSceneInstance) sunSceneInstance.pulseLight(0xfef08a);
        showToast(`Inspeccionando a "${c.nombre}" bajo el Sol de Niko`, 'info');
      });

      contactsContainer.appendChild(col);
    });
  }

  function renderEmptyState(message) {
    contactsContainer.innerHTML = `
      <div class="col-12 text-center py-5">
        <div class="glass-panel p-5 mx-auto" style="max-width: 520px;">
          <i class="bi bi-sun fs-1 text-warning mb-3 d-inline-block animate__animated animate__pulse"></i>
          <h4 class="text-white fw-bold mb-2">Memoria del Mundo</h4>
          <p class="text-muted mb-4">${message}</p>
          ${!api.isAuthenticated() ? `
            <button class="btn btn-oneshot-sun" onclick="document.getElementById('auth-action-btn').click()">
              <i class="bi bi-key-fill me-2"></i>Iniciar Sesión con JWT
            </button>
          ` : `
            <button class="btn btn-oneshot-cyan" id="create-first-btn">
              <i class="bi bi-plus-circle me-2"></i>Crear Primer Contacto
            </button>
          `}
        </div>
      </div>
    `;

    const createFirst = document.getElementById('create-first-btn');
    if (createFirst) {
      createFirst.addEventListener('click', () => openCreateModal());
    }
  }

  // 8. Cargar Estadísticas (GET /api/contactos/stats/)
  async function loadStats() {
    try {
      const stats = await api.getStats();
      if (!stats) return;

      if (totalCountEl) totalCountEl.textContent = stats.total_contactos || 0;
      if (gmailCountEl) gmailCountEl.textContent = stats.proveedores?.gmail || 0;
      if (outlookCountEl) outlookCountEl.textContent = stats.proveedores?.outlook || 0;
      if (inacapCountEl) inacapCountEl.textContent = stats.proveedores?.inacap || 0;
    } catch (e) {
      console.warn('No se pudieron actualizar estadísticas:', e);
    }
  }

  // 9. Modales CRUD
  function openCreateModal() {
    document.getElementById('contactModalLabel').innerHTML = '<i class="bi bi-person-plus-fill me-2 text-warning"></i>Nuevo Contacto en la Memoria';
    document.getElementById('contact-id').value = '';
    document.getElementById('contact-nombre').value = '';
    document.getElementById('contact-correo').value = '';
    document.getElementById('contact-telefono').value = '';
    document.getElementById('contact-direccion').value = '';
    document.getElementById('contact-form-error').classList.add('d-none');
    contactModal.show();
  }

  function openEditModal(contacto) {
    document.getElementById('contactModalLabel').innerHTML = `<i class="bi bi-pencil-fill me-2 text-warning"></i>Editar Contacto: ${contacto.nombre}`;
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
    const tokenDisplay = document.getElementById('token-display');
    const refreshDisplay = document.getElementById('token-refresh-display');
    const payloadDisplay = document.getElementById('token-payload-display');

    if (tokenDisplay) tokenDisplay.value = access || 'No disponible';
    if (refreshDisplay) refreshDisplay.value = refresh || 'No disponible';

    if (payloadDisplay && access) {
      try {
        const payload = api.decodeToken(access);
        payloadDisplay.textContent = JSON.stringify(payload, null, 2);
      } catch (e) {
        payloadDisplay.textContent = 'Error decodificando token.';
      }
    }

    tokenInfoModal.show();
  }

  // 10. Eventos de Formulario (Guardar Contacto)
  const contactForm = document.getElementById('contact-form');
  contactForm.addEventListener('submit', async (e) => {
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
        // Actualizar (PUT)
        await api.updateContacto(id, payload);
        showToast(`Contacto "${payload.nombre}" actualizado con éxito.`, 'success');
        if (sunSceneInstance) sunSceneInstance.pulseLight(0xfbbf24);
      } else {
        // Crear (POST)
        await api.createContacto(payload);
        showToast(`Nuevo contacto "${payload.nombre}" creado exitosamente.`, 'success');
        if (sunSceneInstance) sunSceneInstance.pulseLight(0x34d399); // Verde de éxito
      }
      contactModal.hide();
      loadContacts(searchInput.value);
    } catch (err) {
      errorAlert.textContent = err.message;
      errorAlert.classList.remove('d-none');
    } finally {
      submitBtn.disabled = false;
      submitBtn.innerHTML = '<i class="bi bi-save me-2"></i>Guardar en la Red';
    }
  });

  // 11. Confirmar Eliminación
  const confirmDeleteBtn = document.getElementById('confirm-delete-btn');
  confirmDeleteBtn.addEventListener('click', async () => {
    if (!deleteTargetId) return;

    confirmDeleteBtn.disabled = true;
    confirmDeleteBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Eliminando...';

    try {
      await api.deleteContacto(deleteTargetId);
      showToast('Contacto eliminado correctamente de la memoria.', 'info');
      if (sunSceneInstance) sunSceneInstance.pulseLight(0xf43f5e); // Rojo de advertencia
      deleteModal.hide();
      loadContacts(searchInput.value);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      confirmDeleteBtn.disabled = false;
      confirmDeleteBtn.innerHTML = '<i class="bi bi-trash3 me-1"></i>Eliminar Definitivamente';
      deleteTargetId = null;
    }
  });

  // 12. Formulario de Inicio de Sesión
  const loginForm = document.getElementById('login-form');
  loginForm.addEventListener('submit', async (e) => {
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
      showToast(`¡Bienvenido de vuelta, ${username}! Tokens JWT sincronizados.`, 'success');
      if (sunSceneInstance) sunSceneInstance.pulseLight(0x22d3ee); // Cyan OneShot
      loginModal.hide();
      updateAuthUI();
      loadContacts();
    } catch (err) {
      errorAlert.textContent = err.message;
      errorAlert.classList.remove('d-none');
    } finally {
      submitBtn.disabled = false;
      submitBtn.innerHTML = '<i class="bi bi-box-arrow-in-right me-2"></i>Obtener Token Bearer';
    }
  });

  // Botón credenciales rápidas de demo
  const quickDemoBtn = document.getElementById('quick-demo-btn');
  if (quickDemoBtn) {
    quickDemoBtn.addEventListener('click', () => {
      document.getElementById('login-username').value = 'niko';
      document.getElementById('login-password').value = 'TheWorldMachine123!';
      showToast('Credenciales de evaluación cargadas ("niko")', 'info');
    });
  }

  // 13. Configuración de Host de API
  const configForm = document.getElementById('config-form');
  configForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const newHost = document.getElementById('config-api-url').value.trim();
    if (newHost) {
      api.setBaseUrl(newHost);
      if (currentHostDisplay) currentHostDisplay.textContent = newHost;
      showToast(`Servidor configurado a: ${newHost}`, 'success');
      configModal.hide();
      loadContacts(searchInput.value);
    }
  });

  const openConfigBtn = document.getElementById('open-config-btn');
  if (openConfigBtn) {
    openConfigBtn.addEventListener('click', () => {
      document.getElementById('config-api-url').value = api.getBaseUrl();
      configModal.show();
    });
  }

  // 14. Búsqueda en Tiempo Real
  let debounceTimer;
  searchInput.addEventListener('input', (e) => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      loadContacts(e.target.value);
    }, 350);
  });

  // Botón "Nuevo Contacto" en toolbar
  const btnNewContact = document.getElementById('btn-new-contact');
  if (btnNewContact) {
    btnNewContact.addEventListener('click', () => {
      if (!api.isAuthenticated()) {
        loginModal.show();
      } else {
        openCreateModal();
      }
    });
  }

  // 15. Escuchadores globales de eventos de autenticación
  window.addEventListener('oneshot-auth-expired', () => {
    updateAuthUI();
    showToast('Tu sesión ha expirado. Por favor ingresa tus credenciales nuevamente.', 'error');
    loginModal.show();
  });

  window.addEventListener('oneshot-logged-out', () => {
    updateAuthUI();
    loadContacts();
  });

  // 16. Arranque inicial
  updateAuthUI();
  if (api.isAuthenticated()) {
    loadContacts();
  } else {
    // Si no está autenticado, intentar cargar o mostrar pantalla vacía invitando al login
    renderEmptyState('Por favor, autentícate para acceder a la base de datos de contactos.');
  }

  // Función utilitaria para escapar HTML
  function escapeHtml(string) {
    const div = document.createElement('div');
    div.innerText = string || '';
    return div.innerHTML;
  }
});
