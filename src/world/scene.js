import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export function hasWebGL2() {
  try {
    const canvas = document.createElement('canvas');
    return !!canvas.getContext('webgl2');
  } catch {
    return false;
  }
}

// One WebGLRenderer, reused across missions. Mission content goes into
// `root`, which is emptied and disposed on mission transitions.
export function createWorld(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0d1726);
  scene.fog = new THREE.Fog(0x0d1726, 45, 90);

  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);
  camera.position.set(0, 16, 20);

  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 0.5, 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 8;
  controls.maxDistance = 42;
  controls.maxPolarAngle = Math.PI * 0.46;
  controls.minPolarAngle = Math.PI * 0.12;

  const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x3a4a3a, 0.9);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff3d6, 2.0);
  sun.position.set(12, 20, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -20;
  sun.shadow.camera.right = 20;
  sun.shadow.camera.top = 20;
  sun.shadow.camera.bottom = -20;
  scene.add(sun);

  const root = new THREE.Group();
  scene.add(root);

  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  // --- Picking ---
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pickHandler = null;
  let downAt = null;

  canvas.addEventListener('pointerdown', (e) => {
    downAt = { x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener('pointercancel', () => { downAt = null; });
  canvas.addEventListener('pointerup', (e) => {
    if (!downAt || !pickHandler) return;
    const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y);
    downAt = null;
    if (moved > 6) return; // it was a drag/orbit, not a click
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(root.children, true);
    for (const hit of hits) {
      let obj = hit.object;
      while (obj) {
        if (obj.userData.activate) {
          pickHandler(null, null);
          obj.userData.activate();
          return;
        }
        if (obj.userData.inspect) {
          pickHandler(obj.userData.inspect, obj);
          return;
        }
        obj = obj.parent;
      }
    }
    pickHandler(null, null);
  });

  // --- Render loop ---
  const frameClock = new THREE.Clock();
  let labCamera = null;
  let frameCallback = null;

  renderer.setAnimationLoop(() => {
    const dt = Math.min(frameClock.getDelta(), 0.1);
    if (!labCamera) controls.update();
    const view = labCamera ?? camera;
    view.updateMatrixWorld();
    if (frameCallback) frameCallback(dt);
    renderer.render(scene, view);
  });

  function clearRoot() {
    const disposed = new Set();
    root.traverse((obj) => {
      if (obj.geometry && !disposed.has(obj.geometry)) {
        obj.geometry.dispose();
        disposed.add(obj.geometry);
      }
      const mats = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : [];
      for (const m of mats) {
        if (disposed.has(m)) continue;
        if (m.map) m.map.dispose();
        m.dispose();
        disposed.add(m);
      }
    });
    root.clear();
  }

  return {
    scene,
    camera,
    controls,
    renderer,
    root,
    setLabCamera(view) { labCamera = view; controls.enabled = !view; },
    onFrame(cb) { frameCallback = cb; },
    onPick(cb) { pickHandler = cb; },
    clearRoot,
    resetCamera() {
      camera.position.set(0, 16, 20);
      controls.target.set(0, 0.5, 0);
    },
    // Accessibility: calmer camera (no easing drift) under reduced motion.
    setReducedMotion(on) {
      controls.enableDamping = !on;
    },
    // Performance: low-quality mode for modest hardware.
    setQuality(low) {
      renderer.shadowMap.enabled = !low;
      sun.castShadow = !low;
      renderer.setPixelRatio(low ? 1 : Math.min(window.devicePixelRatio, 1.75));
      scene.traverse((obj) => {
        const mats = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : [];
        for (const m of mats) m.needsUpdate = true;
      });
      resize();
    },
  };
}
