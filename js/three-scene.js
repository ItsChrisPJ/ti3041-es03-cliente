/**
 * Three.js Scene: El Sol de Niko (OneShot - The Sun Lightbulb)
 * Renderiza el icónico foco/sol en 3D con partículas flotantes,
 * animación de levitación continua e interacción con mouse.
 */

class SunScene {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    if (!this.container) return;

    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.sunGroup = null;
    this.innerLight = null;
    this.particles = null;
    this.clock = new THREE.Clock();

    // Mouse tracking & drag
    this.isDragging = false;
    this.prevMousePosition = { x: 0, y: 0 };
    this.mouseTarget = { x: 0, y: 0 };

    this.init();
  }

  init() {
    const width = this.container.clientWidth || 600;
    const height = this.container.clientHeight || 280;

    // 1. Scene
    this.scene = new THREE.Scene();

    // 2. Camera
    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    this.camera.position.set(0, 0, 7.5);

    // 3. Renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.container.appendChild(this.renderer.domElement);

    // 4. Lighting
    const ambientLight = new THREE.AmbientLight(0x231d45, 1.5);
    this.scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xfff0b3, 1.2);
    dirLight.position.set(4, 5, 4);
    this.scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight(0x22d3ee, 0.8);
    rimLight.position.set(-4, -2, -3);
    this.scene.add(rimLight);

    // 5. Build Sun Lightbulb
    this.createSunBulb();

    // 6. Build Floating Embers/Particles
    this.createParticles();

    // 7. Event Listeners
    this.setupEvents();

    // 8. Animation Loop
    this.animate = this.animate.bind(this);
    requestAnimationFrame(this.animate);
  }

  createSunBulb() {
    this.sunGroup = new THREE.Group();

    // Outer Glass Bulb
    const bulbGeometry = new THREE.SphereGeometry(1.4, 32, 32);
    const bulbMaterial = new THREE.MeshPhongMaterial({
      color: 0xfef08a,
      emissive: 0xd97706,
      emissiveIntensity: 0.25,
      specular: 0xffffff,
      shininess: 90,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide
    });
    const bulbMesh = new THREE.Mesh(bulbGeometry, bulbMaterial);
    this.sunGroup.add(bulbMesh);

    // Inner Glowing Core (The Soul of the Sun)
    const coreGeometry = new THREE.SphereGeometry(0.7, 24, 24);
    const coreMaterial = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.95
    });
    this.coreMesh = new THREE.Mesh(coreGeometry, coreMaterial);
    this.sunGroup.add(this.coreMesh);

    // Point Light inside the sun
    this.innerLight = new THREE.PointLight(0xfbbf24, 3.5, 20);
    this.innerLight.position.set(0, 0, 0);
    this.sunGroup.add(this.innerLight);

    // Filament (Tungsten Coil)
    const filamentGeo = new THREE.TorusGeometry(0.35, 0.05, 12, 30);
    const filamentMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const filament = new THREE.Mesh(filamentGeo, filamentMat);
    filament.rotation.x = Math.PI / 2;
    filament.position.set(0, 0.1, 0);
    this.sunGroup.add(filament);

    // Base Neck (Screw Thread)
    const baseGeo = new THREE.CylinderGeometry(0.55, 0.45, 0.8, 24);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x854d0e,
      metalness: 0.8,
      roughness: 0.3
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.set(0, -1.5, 0);
    this.sunGroup.add(baseMesh);

    // Contact tip at bottom
    const tipGeo = new THREE.CylinderGeometry(0.25, 0.1, 0.2, 16);
    const tipMat = new THREE.MeshStandardMaterial({ color: 0x1e1b4b });
    const tipMesh = new THREE.Mesh(tipGeo, tipMat);
    tipMesh.position.set(0, -1.95, 0);
    this.sunGroup.add(tipMesh);

    // Initial position
    this.sunGroup.position.set(0, 0.2, 0);
    this.scene.add(this.sunGroup);
  }

  createParticles() {
    const count = 90;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const scales = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const radius = 1.8 + Math.random() * 2.5;

      positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = radius * Math.cos(phi);

      scales[i] = Math.random();
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const material = new THREE.PointsMaterial({
      color: 0xfbbf24,
      size: 0.08,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending
    });

    this.particles = new THREE.Points(geometry, material);
    this.scene.add(this.particles);
  }

  setupEvents() {
    window.addEventListener('resize', () => this.onResize());

    // Mouse drag rotation on container
    this.container.addEventListener('mousedown', (e) => {
      this.isDragging = true;
      this.prevMousePosition = { x: e.clientX, y: e.clientY };
    });

    window.addEventListener('mouseup', () => {
      this.isDragging = false;
    });

    this.container.addEventListener('mousemove', (e) => {
      if (this.isDragging && this.sunGroup) {
        const deltaX = e.clientX - this.prevMousePosition.x;
        const deltaY = e.clientY - this.prevMousePosition.y;

        this.sunGroup.rotation.y += deltaX * 0.01;
        this.sunGroup.rotation.x += deltaY * 0.01;

        this.prevMousePosition = { x: e.clientX, y: e.clientY };
      }

      // Parallax effect
      const rect = this.container.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      this.mouseTarget = { x: x * 0.4, y: y * 0.3 };
    });

    // Click to pulse
    this.container.addEventListener('click', () => {
      this.pulseLight(0xffea00);
    });
  }

  pulseLight(colorHex = 0xfbbf24) {
    if (!this.innerLight || !this.coreMesh) return;
    this.innerLight.color.setHex(colorHex);
    this.innerLight.intensity = 7;
    this.coreMesh.scale.set(1.4, 1.4, 1.4);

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
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  animate() {
    requestAnimationFrame(this.animate);
    const elapsed = this.clock.getElapsedTime();

    if (this.sunGroup) {
      // Gentle levitation (sine wave bobbing)
      this.sunGroup.position.y = 0.2 + Math.sin(elapsed * 1.6) * 0.12;

      // Subtle continuous spin unless dragged
      if (!this.isDragging) {
        this.sunGroup.rotation.y += 0.007;
        // Smoothly return X tilt towards mouse target
        this.sunGroup.rotation.x = THREE.MathUtils.lerp(this.sunGroup.rotation.x, this.mouseTarget.y, 0.05);
      }
    }

    // Slowly swirl particles
    if (this.particles) {
      this.particles.rotation.y = elapsed * 0.08;
      this.particles.rotation.x = Math.sin(elapsed * 0.2) * 0.1;
    }

    this.renderer.render(this.scene, this.camera);
  }
}

// Export global instance
window.SunScene = SunScene;
