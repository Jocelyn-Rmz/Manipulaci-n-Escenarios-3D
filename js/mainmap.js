// =======================================================
// BLOQUE 1: IMPORTS
// - THREE: motor 3D
// - GUI: panel de controles lil-gui
// - MapControls: cámara orbital con paneo y zoom tipo mapa
// =======================================================
import * as THREE from 'three';
import { GUI } from 'three/addons/libs/lil-gui.module.min.js';
import { MapControls } from 'three/addons/controls/MapControls.js';


// =======================================================
// BLOQUE 2: VARIABLES GLOBALES
// - camera/controls/scene/renderer: core del renderizado
// - miniCam: cámara secundaria para el minimapa
// - keyLight: luz direccional principal (para sombras y “hora del día”)
// - t: tiempo acumulado para animar ciclo día/noche
// - halo*, materiales y mallas del monumento central
// =======================================================
let camera, controls, scene, renderer;
let miniCam;               // minimapa
let keyLight;              // luz principal
let t = 0;                 // tiempo para ciclo día/noche

// NUEVO: refs del objeto distintivo
let halo, haloRing, haloMat, haloRingMat;


// =======================================================
// BLOQUE 3: ENTRADA PRINCIPAL
// - Arranca toda la aplicación
// =======================================================
init();


// =======================================================
// BLOQUE 4: CONFIGURACIÓN INICIAL (init)
// - Crea escena, renderer con sombras, cámara, controles
// - Genera el mundo (bloques), luces y monumento “Halo”
// - Crea mini-cámara (minimapa), GUI y listeners
// =======================================================
function init() {
  // --- Escena con niebla (gama azul) ---
  scene = new THREE.Scene();
  scene.background = null; // usaremos clearColor animado en animate()
  scene.fog = new THREE.FogExp2(0x0d1b2a, 0.002);

  // --- Renderer con antialias y sombras suaves ---
  const aa = true;
  renderer = new THREE.WebGLRenderer({ antialias: aa });
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setAnimationLoop(animate);
  document.body.appendChild(renderer.domElement);

  // --- Cámara principal ---
  camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 1, 5000);
  camera.position.set(0, 220, -520);

  // --- Controles tipo “mapa”: zoom/pan con límites ---
  controls = new MapControls(camera, renderer.domElement);
  controls.enableDamping = true;         // inercia suave
  controls.dampingFactor = 0.05;
  controls.screenSpacePanning = false;   // paneo en plano de mundo, no pantalla
  controls.minDistance = 120;
  controls.maxDistance = 1200;
  controls.maxPolarAngle = Math.PI / 2 - 0.02; // evita ir por debajo del suelo

  // --- Suelo receptor de sombras ---
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(4000, 4000),
    new THREE.MeshStandardMaterial({ color: 0x0b1f35, roughness: 0.95 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // --- Iluminación (paleta azul fría) ---
  keyLight = new THREE.DirectionalLight(0xffffff, 2.0); // luz principal (animamos su intensidad)
  keyLight.position.set(220, 420, 160);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048); // sombras de alta resolución
  scene.add(keyLight);

  const rim = new THREE.DirectionalLight(0x9ccaff, 0.9); // luz de contraluz fría
  rim.position.set(-300, 250, -220);
  scene.add(rim);

  const hemi = new THREE.HemisphereLight(0xaed4ff, 0x0a1422, 0.6); // cielo/tierra
  scene.add(hemi);

  // --- Mundo: “edificios” con cajas escaladas (700 instancias) ---
  const geometry = new THREE.BoxGeometry();
  geometry.translate(0, 0.5, 0); // que apoyen sobre el suelo (y >= 0)

  const baseMaterial = new THREE.MeshStandardMaterial({
    color: 0xdde6f3,
    roughness: 0.85,
    metalness: 0.05,
    flatShading: true
  });

  for (let i = 0; i < 700; i++) {
    const mesh = new THREE.Mesh(geometry, baseMaterial.clone());

    // distribución pseudoaleatoria en un cuadrado de 1800x1800
    mesh.position.x = Math.random() * 1800 - 900;
    mesh.position.y = 0;
    mesh.position.z = Math.random() * 1800 - 900;

    // planta fija, altura variable para silueta de “ciudad”
    mesh.scale.x = 20;
    mesh.scale.y = Math.random() * 100 + 12;
    mesh.scale.z = 20;

    // variación sutil de color hacia azules para evitar uniformidad
    mesh.material.color.offsetHSL(
      (Math.random() - 0.5) * 0.02,  // tono
      (Math.random() - 0.5) * 0.05,  // saturación
      (Math.random() - 0.5) * 0.10   // luminosidad
    );

    mesh.castShadow = true;     // proyecta sombra
    mesh.matrixAutoUpdate = false; // congelamos transform
    mesh.updateMatrix();        // aplicamos transform al draw
    scene.add(mesh);
  }

  // --- Monumento central “Halo” (cilindro + toro + base) ---
  haloMat = new THREE.MeshStandardMaterial({
    color: 0x8ab6ff, metalness: 0.4, roughness: 0.25, emissive: 0x0a2a55, emissiveIntensity: 0.2
  });
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(22, 30, 140, 48), haloMat);
  tower.castShadow = true; tower.receiveShadow = true;

  haloRingMat = new THREE.MeshStandardMaterial({
    color: 0xc3e3ff, metalness: 0.6, roughness: 0.2, emissive: 0x1e90ff, emissiveIntensity: 0.6
  });
  haloRing = new THREE.Mesh(new THREE.TorusGeometry(46, 4, 24, 96), haloRingMat);
  haloRing.position.y = 80;
  haloRing.castShadow = true;

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(70, 80, 10, 64),
    new THREE.MeshStandardMaterial({ color: 0x152b45, roughness: 0.9, metalness: 0.05 })
  );
  base.position.y = -5;
  base.receiveShadow = true;

  halo = new THREE.Group();
  halo.add(base, tower, haloRing);
  halo.position.set(0, 0, 0);
  scene.add(halo);

  // --- Mini-cámara (minimapa cenital) ---
  miniCam = new THREE.PerspectiveCamera(50, 1, 10, 5000);
  miniCam.position.set(0, 900, 0);
  miniCam.lookAt(0, 0, 0);

  // --- GUI (lil-gui): toggles de controles + estilo global de materiales ---
  const gui = new GUI();
  gui.add(controls, 'zoomToCursor');         // zoom hacia cursor
  gui.add(controls, 'screenSpacePanning');   // paneo en pantalla

  const style = { roughness: 0.85, metalness: 0.05, wireframe: false };
  const gStyle = gui.addFolder('Estilo');
  gStyle.add(style, 'roughness', 0, 1, 0.01).onChange(v => setAll('roughness', v));
  gStyle.add(style, 'metalness', 0, 1, 0.01).onChange(v => setAll('metalness', v));
  gStyle.add(style, 'wireframe').onChange(v => setAll('wireframe', v));

  // --- Atajos de teclado: V = wireframe, R = reset cámara/target ---
  window.addEventListener('keydown', (e)=>{
    const k = e.key.toLowerCase();
    if (k === 'v') { 
      style.wireframe = !style.wireframe; 
      setAll('wireframe', style.wireframe); 
      gStyle.updateDisplay(); 
    }
    if (k === 'r') { 
      camera.position.set(0, 220, -520); 
      controls.target.set(0,0,0); 
      controls.update(); 
    }
  });

  // --- Resize responsive ---
  window.addEventListener('resize', onWindowResize);
}


// =======================================================
// BLOQUE 5: UTILIDAD setAll
// - Aplica un cambio de propiedad de material a TODOS los Meshes
//   de la escena (p. ej., wireframe / roughness / metalness)
// =======================================================
function setAll(prop, val){
  scene.traverse(o=>{
    if (o.isMesh && o.material && o.material[prop] !== undefined){
      o.material[prop] = val;
      o.material.needsUpdate = true;
    }
  });
}


// =======================================================
// BLOQUE 6: HANDLER DE RESIZE
// - Recalcula aspecto de la cámara y tamaño del renderer
// =======================================================
function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}


// =======================================================
// BLOQUE 7: BUCLE DE ANIMACIÓN (animate)
// - Actualiza controles, realiza ciclo día/noche en azules,
//   anima el anillo del “Halo” y llama al renderizado doble
//   (pantalla completa + minimapa)
// =======================================================
function animate() {
  controls.update();

  // --- Ciclo día/noche (gradiente de color y niebla) ---
  // k oscila 0..1 con sin(t): modula intensidad de luz y fog
  t += 0.002;
  const k = (Math.sin(t) + 1) / 2; // 0..1
  keyLight.intensity = 1.0 + k * 1.3;
  scene.fog.density = 0.0016 + k * 0.001;

  // Interpolación de clearColor entre noche (#0a1422) y día (#7db7ff)
  const night = new THREE.Color(0x0a1422);
  const day   = new THREE.Color(0x7db7ff);
  renderer.setClearColor(new THREE.Color().lerpColors(night, day, k));

  // --- Animación del anillo del monumento ---
  if (haloRing) haloRing.rotation.y += 0.01;

  render();
}


// =======================================================
// BLOQUE 8: RENDER PRINCIPAL + MINIMAPA
// - Render full-window con cámara principal
// - Render “picture-in-picture” 200x200 con miniCam
//   usando scissor test y viewport independientes
// =======================================================
function render() {
  // --- Principal ---
  renderer.setViewport(0, 0, window.innerWidth, window.innerHeight);
  renderer.setScissorTest(false);
  renderer.render(scene, camera);

  // --- Minimap 200x200 en esquina superior derecha ---
  const s = 200;
  renderer.setScissorTest(true);
  renderer.setViewport(window.innerWidth - s - 16, 16, s, s);
  renderer.setScissor(window.innerWidth - s - 16, 16, s, s);
  renderer.setClearColor(0x0a1422, 1); // fondo del minimapa
  renderer.clearDepth();               // limpia z-buffer: evita conflictos con el render previo
  renderer.render(scene, miniCam);

  // restablecer estado
  renderer.setScissorTest(false);
}
