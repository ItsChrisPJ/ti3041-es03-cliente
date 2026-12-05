/**
 * Three.js Scene: El Sol de Niko + Constelacion Orbital de Contactos Reales (ES04)
 * Cada contacto de la API DRF se representa como un nodo 3D orbital cuyo color responde a
 * categoria_ia, su tamano/halo a prioridad_ia y reacciona con ondas de pulso en tiempo real.
 */

const CATEGORY_COLORS = {
  Academico: 0x22d3ee,
  Profesional: 0xfbbf24,
  Personal: 0xa855f7,
  Soporte: 0x10b981,
  'Sin Clasificar': 0x94a3b8,
};

class SunScene {
  constructor(containerId, options = {}) {
    this.container = document.getElementById(containerId);
    if (!this.container) return;

    this.onContactSelect = options.onContactSelect || (() => {});
    this.tooltipEl = document.getElementById(options.tooltipId || 'three-node-tooltip');
    this.loaderEl = document.getElementById(options.loaderId || 'three-loader');

    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.sunGroup = null;
    this.orbitGroup = null;
    this.innerLight = null;
    this.particles = null;
    this.pulseWaves = [];
    this.contactNodes = [];
    this.highlightedIds = new Set();
    this.activeCategoryFilter = 'ALL';
    this.allContacts = [];
    this.clock = new THREE.Clock();

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2(-99, -99);
    this.hoveredMesh = null;

    this.isDragging = false;
    this.dragMoved = false;
    this.prevMousePosition = { x: 0, y: 0 };
    this.mouseTarget = { x: 0, y: 0 };
    this.targetZoom = 8.4;

    this.init();
  }

  init() {
    const width = this.container.clientWidth || 700;
    const height = this.container.clientHeight || 340;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    this.camera.position.set(0, 0.3, this.targetZoom);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.container.appendChild(this.renderer.domElement);

    const ambientLight = new THREE.AmbientLight(0x231d45, 1.6);
    this.scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xfff0b3, 1.3);
    dirLight.position.set(4, 5, 4);
    this.scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight(0x22d3ee, 0.9);
    rimLight.position.set(-4, -2, -3);
    this.scene.add(rimLight);

    this.createSunBulb();
    this.createOrbitRings();
    this.createParticles();
    this.setupEvents();

    if (this.loaderEl) this.loaderEl.classList.add('d-none');

    this.animate = this.animate.bind(this);
    requestAnimationFrame(this.animate);
  }

  createSunBulb() {
    this.sunGroup = new THREE.Group();

    const bulbMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.15, 32, 32),
      new THREE.MeshPhongMaterial({
        color: 0xfef08a,
        emissive: 0xd97706,
        emissiveIntensity: 0.25,
        specular: 0xffffff,
        shininess: 90,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
      })
    );
    this.sunGroup.add(bulbMesh);

    this.coreMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.58, 24, 24),
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.95,
      })
    );
    this.sunGroup.add(this.coreMesh);

    this.innerLight = new THREE.PointLight(0xfbbf24, 3.5, 24);
    this.sunGroup.add(this.innerLight);

    const filament = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.04, 12, 30),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    filament.rotation.x = Math.PI / 2;
    filament.position.set(0, 0.08, 0);
    this.sunGroup.add(filament);

    const baseMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.37, 0.65, 24),
      new THREE.MeshStandardMaterial({ color: 0x854d0e, metalness: 0.8, roughness: 0.3 })
    );
    baseMesh.position.set(0, -1.25, 0);
    this.sunGroup.add(baseMesh);

    const tipMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.08, 0.18, 16),
      new THREE.MeshStandardMaterial({ color: 0x1e1b4b })
    );
    tipMesh.position.set(0, -1.62, 0);
    this.sunGroup.add(tipMesh);

    this.sunGroup.position.set(0, 0.1, 0);
    this.scene.add(this.sunGroup);
  }

  createOrbitRings() {
    this.orbitGroup = new THREE.Group();
    [2.35, 3.25].forEach((radius, idx) => {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(radius, 0.012, 8, 96),
        new THREE.MeshBasicMaterial({
          color: idx === 0 ? 0x22d3ee : 0xa855f7,
          transparent: true,
          opacity: 0.28,
        })
      );
      ring.rotation.x = Math.PI / 2 + (idx === 0 ? 0.18 : -0.15);
      this.orbitGroup.add(ring);
    });
    this.scene.add(this.orbitGroup);
  }

  createParticles() {
    const count = 110;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const radius = 2.2 + Math.random() * 3.2;
      positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = radius * Math.cos(phi);
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.particles = new THREE.Points(
      geometry,
      new THREE.PointsMaterial({
        color: 0xfbbf24,
        size: 0.075,
        transparent: true,
        opacity: 0.7,
        blending: THREE.AdditiveBlending,
      })
    );
    this.scene.add(this.particles);
  }

  updateContacts(contacts = [], highlightedIds = [], categoryFilter = 'ALL') {
    this.allContacts = contacts || [];
    this.highlightedIds = new Set(highlightedIds || []);
    this.activeCategoryFilter = categoryFilter || 'ALL';

    if (!this.orbitGroup) return;

    // Limpiar nodos previos
    this.contactNodes.forEach((node) => {
      this.orbitGroup.remove(node.group);
      node.mesh.geometry.dispose();
      node.mesh.material.dispose();
      if (node.halo) {
        node.halo.geometry.dispose();
        node.halo.material.dispose();
      }
    });
    this.contactNodes = [];

    const visibleContacts = this.allContacts.filter((c) => {
      if (this.activeCategoryFilter === 'ALL') return true;
      return (c.categoria_ia || 'Sin Clasificar').toLowerCase() === this.activeCategoryFilter.toLowerCase();
    });

    const total = Math.max(visibleContacts.length, 1);

    visibleContacts.forEach((contacto, idx) => {
      const isHighlighted = this.highlightedIds.has(contacto.id);
      const catColor = CATEGORY_COLORS[contacto.categoria_ia] || CATEGORY_COLORS['Sin Clasificar'];
      const priority = (contacto.prioridad_ia || 'media').toLowerCase();
      const baseRadius = priority === 'alta' ? 0.24 : priority === 'media' ? 0.18 : 0.14;
      const orbitRadius = priority === 'alta' ? 2.35 : 3.25;
      const angle = (idx / total) * Math.PI * 2;

      const nodeGroup = new THREE.Group();
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(isHighlighted ? baseRadius * 1.35 : baseRadius, 20, 20),
        new THREE.MeshStandardMaterial({
          color: isHighlighted ? 0xfef08a : catColor,
          emissive: isHighlighted ? 0xfbbf24 : catColor,
          emissiveIntensity: isHighlighted ? 0.95 : 0.45,
          roughness: 0.25,
          metalness: 0.35,
        })
      );
      mesh.userData = { contacto };
      nodeGroup.add(mesh);

      let halo = null;
      if (priority === 'alta' || isHighlighted) {
        halo = new THREE.Mesh(
          new THREE.TorusGeometry(baseRadius * 1.65, 0.022, 8, 28),
          new THREE.MeshBasicMaterial({
            color: isHighlighted ? 0xfef08a : catColor,
            transparent: true,
            opacity: 0.8,
          })
        );
        halo.rotation.x = Math.PI / 2;
        nodeGroup.add(halo);
      }

      this.orbitGroup.add(nodeGroup);
      this.contactNodes.push({
        group: nodeGroup,
        mesh,
        halo,
        contacto,
        orbitRadius,
        baseAngle: angle,
        speed: priority === 'alta' ? 0.26 : 0.16,
        tiltY: ((idx % 5) - 2) * 0.28,
      });
    });
  }

  resetView() {
    this.targetZoom = 8.4;
    if (this.sunGroup) this.sunGroup.rotation.set(0, 0, 0);
    if (this.orbitGroup) this.orbitGroup.rotation.set(0, 0, 0);
  }

  triggerRealtimeWave(colorHex = 0x22d3ee) {
    if (!this.scene) return;
    const wave = new THREE.Mesh(
      new THREE.TorusGeometry(1.1, 0.03, 10, 64),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.9,
      })
    );
    wave.rotation.x = Math.PI / 2;
    this.scene.add(wave);
    this.pulseWaves.push({ mesh: wave, scale: 1, opacity: 0.9 });
    this.pulseLight(colorHex);
  }

  setupEvents() {
    window.addEventListener('resize', () => this.onResize());

    this.container.addEventListener('mousedown', (e) => {
      this.isDragging = true;
      this.dragMoved = false;
      this.prevMousePosition = { x: e.clientX, y: e.clientY };
    });

    window.addEventListener('mouseup', () => {
      this.isDragging = false;
    });

    this.container.addEventListener('mouseleave', () => {
      this.pointer.set(-99, -99);
      this.hideTooltip();
    });

    this.container.addEventListener('mousemove', (e) => {
      const rect = this.container.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      this.mouseTarget = { x: this.pointer.x * 0.35, y: this.pointer.y * 0.25 };

      if (this.isDragging) {
        const deltaX = e.clientX - this.prevMousePosition.x;
        const deltaY = e.clientY - this.prevMousePosition.y;
        if (Math.abs(deltaX) > 2 || Math.abs(deltaY) > 2) this.dragMoved = true;

        if (this.sunGroup) {
          this.sunGroup.rotation.y += deltaX * 0.01;
          this.sunGroup.rotation.x += deltaY * 0.01;
        }
        if (this.orbitGroup) {
          this.orbitGroup.rotation.y += deltaX * 0.008;
          this.orbitGroup.rotation.x += deltaY * 0.006;
        }
        this.prevMousePosition = { x: e.clientX, y: e.clientY };
      }

      this.updateHoverTooltip(e.clientX - rect.left, e.clientY - rect.top);
    });

    this.container.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.targetZoom = Math.max(5.2, Math.min(12.5, this.targetZoom + e.deltaY * 0.004));
    }, { passive: false });

    this.container.addEventListener('click', () => {
      if (this.dragMoved) return;
      if (this.hoveredMesh && this.hoveredMesh.userData && this.hoveredMesh.userData.contacto) {
        const contacto = this.hoveredMesh.userData.contacto;
        this.pulseLight(CATEGORY_COLORS[contacto.categoria_ia] || 0x22d3ee);
        this.onContactSelect(contacto);
      } else {
        this.pulseLight(0xffea00);
      }
    });
  }

  updateHoverTooltip(offsetX, offsetY) {
    if (!this.raycaster || !this.camera) return;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const meshes = this.contactNodes.map((n) => n.mesh);
    const hits = this.raycaster.intersectObjects(meshes, false);

    if (hits.length > 0) {
      const hitMesh = hits[0].object;
      this.hoveredMesh = hitMesh;
      this.container.style.cursor = 'pointer';
      const c = hitMesh.userData.contacto;
      if (this.tooltipEl && c) {
        this.tooltipEl.innerHTML = `
          <div class="fw-bold text-warning">${this.escapeHtml(c.nombre)}</div>
          <div class="small text-info">${this.escapeHtml(c.categoria_ia || 'Sin Clasificar')} · Prioridad ${this.escapeHtml(c.prioridad_ia || 'media')}</div>
          <div class="text-white-50" style="font-size:0.7rem;">Clic para inspeccionar</div>
        `;
        this.tooltipEl.style.left = `${Math.min(offsetX + 14, this.container.clientWidth - 190)}px`;
        this.tooltipEl.style.top = `${Math.max(10, offsetY - 12)}px`;
        this.tooltipEl.classList.remove('d-none');
      }
    } else {
      this.hoveredMesh = null;
      this.container.style.cursor = this.isDragging ? 'grabbing' : 'grab';
      this.hideTooltip();
    }
  }

  hideTooltip() {
    if (this.tooltipEl) this.tooltipEl.classList.add('d-none');
  }

  escapeHtml(text) {
    const div = document.createElement('div');
    div.innerText = text || '';
    return div.innerHTML;
  }

  pulseLight(colorHex = 0xfbbf24) {
    if (!this.innerLight || !this.coreMesh) return;
    this.innerLight.color.setHex(colorHex);
    this.innerLight.intensity = 7;
    this.coreMesh.scale.set(1.35, 1.35, 1.35);

    let step = 0;
    const interval = setInterval(() => {
      step++;
      this.innerLight.intensity = THREE.MathUtils.lerp(this.innerLight.intensity, 3.5, 0.15);
      this.coreMesh.scale.lerp(new THREE.Vector3(1, 1, 1), 0.15);
      if (step > 25) {
        this.innerLight.intensity = 3.5;
        this.coreMesh.scale.set(1, 1, 1);
        this.innerLight.color.setHex(0xfbbf24);
        clearInterval(interval);
      }
    }, 20);
  }

  onResize() {
    if (!this.container || !this.camera || !this.renderer) return;
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (!width || !height) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  animate() {
    requestAnimationFrame(this.animate);
    const elapsed = this.clock.getElapsedTime();

    if (this.camera) {
      this.camera.position.z = THREE.MathUtils.lerp(this.camera.position.z, this.targetZoom, 0.08);
    }

    if (this.sunGroup) {
      this.sunGroup.position.y = 0.1 + Math.sin(elapsed * 1.6) * 0.09;
      if (!this.isDragging) {
        this.sunGroup.rotation.y += 0.006;
        this.sunGroup.rotation.x = THREE.MathUtils.lerp(this.sunGroup.rotation.x, this.mouseTarget.y, 0.05);
      }
    }

    this.contactNodes.forEach((node) => {
      const angle = node.baseAngle + elapsed * node.speed;
      node.group.position.set(
        Math.cos(angle) * node.orbitRadius,
        node.tiltY + Math.sin(elapsed * 1.4 + node.baseAngle) * 0.12,
        Math.sin(angle) * node.orbitRadius
      );
      if (node.halo) {
        node.halo.rotation.z = elapsed * 1.2;
      }
    });

    for (let i = this.pulseWaves.length - 1; i >= 0; i--) {
      const wave = this.pulseWaves[i];
      wave.scale += 0.09;
      wave.opacity -= 0.024;
      wave.mesh.scale.set(wave.scale, wave.scale, wave.scale);
      wave.mesh.material.opacity = Math.max(0, wave.opacity);
      if (wave.opacity <= 0) {
        this.scene.remove(wave.mesh);
        wave.mesh.geometry.dispose();
        wave.mesh.material.dispose();
        this.pulseWaves.splice(i, 1);
      }
    }

    if (this.particles) {
      this.particles.rotation.y = elapsed * 0.06;
    }

    this.renderer.render(this.scene, this.camera);
  }
}

window.SunScene = SunScene;
