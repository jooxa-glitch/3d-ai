// Three.js Motion Graphics Engine
const container = document.getElementById("canvas-container");
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);

let camTheta = 0.4;
let camPhi = 1.15;
let camRadius = 9.5;
let isDragging = false;
let prevPointer = { x: 0, y: 0 };

function updateCameraPosition() {
  camera.position.x = camRadius * Math.sin(camPhi) * Math.sin(camTheta);
  camera.position.y = camRadius * Math.cos(camPhi);
  camera.position.z = camRadius * Math.sin(camPhi) * Math.cos(camTheta);
  camera.lookAt(0, 0, 0);
}
updateCameraPosition();

const ambientLight = new THREE.AmbientLight(0xffffff, 0.55);
scene.add(ambientLight);

const keyLight = new THREE.PointLight(0x8b5cf6, 2.2, 40);
keyLight.position.set(6, 7, 6);
scene.add(keyLight);

const rimLight = new THREE.PointLight(0x00f5d4, 2.0, 40);
rimLight.position.set(-6, -4, -5);
scene.add(rimLight);

const mainGroup = new THREE.Group();
scene.add(mainGroup);
let particleSystem = null;
let animatedMeshes = [];

function createGeometry(type) {
  switch (type) {
    case "cube": return new THREE.BoxGeometry(1.1, 1.1, 1.1);
    case "sphere": return new THREE.SphereGeometry(0.75, 28, 28);
    case "torus": return new THREE.TorusGeometry(0.85, 0.24, 18, 48);
    case "pyramid": return new THREE.ConeGeometry(0.8, 1.35, 4);
    case "wave": return new THREE.BoxGeometry(0.45, 0.45, 0.45);
    case "icosahedron":
    default: return new THREE.IcosahedronGeometry(0.85, 0);
  }
}

function buildScene(cfg, onBuilt) {
  while (mainGroup.children.length > 0) {
    const child = mainGroup.children[0];
    if (child.geometry) child.geometry.dispose();
    if (child.material) child.material.dispose();
    mainGroup.remove(child);
  }
  if (particleSystem) {
    particleSystem.geometry.dispose();
    particleSystem.material.dispose();
    scene.remove(particleSystem);
    particleSystem = null;
  }
  animatedMeshes = [];

  const primaryCol = new THREE.Color(cfg.color || "#00f5d4");
  const secondaryCol = new THREE.Color(cfg.secondaryColor || "#8b5cf6");
  keyLight.color.copy(secondaryCol);
  rimLight.color.copy(primaryCol);

  const geom = createGeometry(cfg.shape);
  const count = cfg.shape === "wave" ? 36 : Math.max(1, Math.min(24, cfg.count || 12));

  for (let i = 0; i < count; i++) {
    const t = count > 1 ? i / (count - 1) : 0;
    const mixedColor = primaryCol.clone().lerp(secondaryCol, t);
    const mat = new THREE.MeshStandardMaterial({
      color: mixedColor,
      emissive: mixedColor,
      emissiveIntensity: 0.28,
      roughness: 0.22,
      metalness: 0.72,
      wireframe: Boolean(cfg.wireframe)
    });
    const mesh = new THREE.Mesh(geom, mat);

    let basePos = new THREE.Vector3(0, 0, 0);
    if (cfg.shape === "wave") {
      const grid = 6;
      const row = Math.floor(i / grid) - (grid - 1) / 2;
      const col = (i % grid) - (grid - 1) / 2;
      basePos.set(col * 0.95, 0, row * 0.95);
    } else if (i === 0) {
      mesh.scale.setScalar(1.35);
    } else {
      const angle = ((i - 1) / Math.max(1, count - 1)) * Math.PI * 2;
      const radius = 2.4 + (i % 2) * 0.85;
      basePos.set(Math.cos(angle) * radius, ((i % 3) - 1) * 0.65, Math.sin(angle) * radius);
      mesh.scale.setScalar(0.55);
    }

    mesh.position.copy(basePos);
    mesh.userData = { index: i, basePos: basePos.clone(), baseScale: mesh.scale.x };
    mainGroup.add(mesh);
    animatedMeshes.push(mesh);
  }

  if (cfg.particles !== false) {
    const pCount = 260;
    const pGeo = new THREE.BufferGeometry();
    const positions = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 16;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 12;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 16;
    }
    pGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const pMat = new THREE.PointsMaterial({ color: primaryCol, size: 0.08, transparent: true, opacity: 0.7 });
    particleSystem = new THREE.Points(pGeo, pMat);
    scene.add(particleSystem);
  }

  if (onBuilt) onBuilt();
}

const clock = new THREE.Clock();
let elapsed = 0;

function startAnimationLoop(getState) {
  function animate() {
    requestAnimationFrame(animate);
    const { sceneConfig, isPlaying, autoOrbit } = getState();
    const delta = clock.getDelta();
    if (isPlaying) {
      elapsed += delta * (sceneConfig.speed || 1.0);
      if (autoOrbit && !isDragging) {
        camTheta += delta * 0.18;
        updateCameraPosition();
      }
    }

    mainGroup.scale.setScalar(sceneConfig.scale || 1.0);

    animatedMeshes.forEach((mesh) => {
      const { index, basePos, baseScale } = mesh.userData;
      const phase = elapsed * 2.0 + index * 0.45;

      if (sceneConfig.motion === "spin") {
        mesh.rotation.x = phase * 0.7;
        mesh.rotation.y = phase * 1.1;
        mesh.position.y = basePos.y + Math.sin(phase) * 0.2;
      } else if (sceneConfig.motion === "bounce") {
        const bounce = Math.abs(Math.sin(phase));
        mesh.position.y = basePos.y + bounce * 1.6 - 0.5;
        mesh.rotation.y = phase * 0.5;
        const squash = 1 + (0.25 * (1 - bounce));
        mesh.scale.set(baseScale * squash, baseScale / squash, baseScale * squash);
      } else if (sceneConfig.motion === "pulse") {
        const s = baseScale * (1 + Math.sin(phase * 1.4) * 0.28);
        mesh.scale.setScalar(s);
        mesh.rotation.y = phase * 0.6;
        mesh.rotation.z = Math.cos(phase * 0.4) * 0.3;
      } else if (sceneConfig.motion === "wave") {
        mesh.position.y = basePos.y + Math.sin(elapsed * 2.5 + basePos.x * 0.9 + basePos.z * 0.9) * 0.85;
        mesh.rotation.x = Math.sin(phase * 0.4) * 0.4;
        mesh.rotation.y = phase * 0.4;
      } else if (sceneConfig.motion === "orbit") {
        const angle = elapsed * 1.1 + index * 0.6;
        const r = basePos.length() || 0.01;
        if (index > 0) {
          mesh.position.x = Math.cos(angle) * r;
          mesh.position.z = Math.sin(angle) * r;
          mesh.position.y = Math.sin(angle * 2) * 0.8;
        }
        mesh.rotation.y = -angle;
      } else if (sceneConfig.motion === "explode") {
        const burst = (Math.sin(elapsed * 1.6) + 1) * 0.5;
        const dir = basePos.clone().normalize();
        mesh.position.copy(basePos).addScaledVector(dir, burst * 2.2);
        mesh.rotation.x = phase;
        mesh.rotation.y = phase * 1.2;
      }
    });

    if (particleSystem && isPlaying) {
      particleSystem.rotation.y = elapsed * 0.08;
    }
    renderer.render(scene, camera);
  }
  animate();
}

renderer.domElement.addEventListener("pointerdown", (e) => {
  isDragging = true;
  prevPointer = { x: e.clientX, y: e.clientY };
});
window.addEventListener("pointerup", () => { isDragging = false; });
window.addEventListener("pointermove", (e) => {
  if (!isDragging) return;
  const dx = e.clientX - prevPointer.x;
  const dy = e.clientY - prevPointer.y;
  camTheta -= dx * 0.008;
  camPhi = Math.max(0.25, Math.min(Math.PI - 0.25, camPhi - dy * 0.008));
  prevPointer = { x: e.clientX, y: e.clientY };
  updateCameraPosition();
});
renderer.domElement.addEventListener("wheel", (e) => {
  camRadius = Math.max(4, Math.min(18, camRadius + e.deltaY * 0.008));
  updateCameraPosition();
}, { passive: true });
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
