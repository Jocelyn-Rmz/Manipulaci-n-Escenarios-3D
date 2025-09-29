// ===== Imports: Three.js + OrbitControls (órbita con mouse) =====
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// ===== Referencias principales de la escena =====
let camera, controls, scene, renderer;

// ===== NUEVO: pelotitas y bandera de auto-rotación =====
const balls = [];
let autoRot = false;

// ===== Punto de entrada =====
init();

function init() {
  // === TUS LÍNEAS ORIGINALES (no borradas) ===
  // Escena base con color gris y niebla exponencial
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0xcccccc);
  scene.fog = new THREE.FogExp2(0xcccccc, 0.002);

  // Renderer WebGL con antialias, tamaño al viewport y loop de animación
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setAnimationLoop(animate);
  document.body.appendChild(renderer.domElement);

  // Cámara en perspectiva (FOV 60°) y posición elevada
  camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 1, 1000);
  camera.position.set(400, 200, 0);

  // Controles de órbita (rotar, zoom, pan) sobre el canvas del renderer
  controls = new OrbitControls(camera, renderer.domElement);
  controls.listenToKeyEvents(window); // permite responder a ciertas teclas

  // Suavizado de movimiento (damping) y límites de zoom/inclinación
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;
  controls.screenSpacePanning = false;
  controls.minDistance = 100;
  controls.maxDistance = 500;
  controls.maxPolarAngle = Math.PI / 2; // evita girar por debajo del “suelo”

  // Mundo: 500 “conos” distribuidos aleatoriamente en el plano XZ
  const geometry = new THREE.ConeGeometry(10, 30, 4, 1);
  const material = new THREE.MeshPhongMaterial({ color: 0xffffff, flatShading: true });

  for (let i = 0; i < 500; i++) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.x = Math.random() * 1600 - 800;
    mesh.position.y = 0;
    mesh.position.z = Math.random() * 1600 - 800;
    mesh.updateMatrix();
    mesh.matrixAutoUpdate = false; // performance: no recalcula transform por frame
    scene.add(mesh);
  }

  // Iluminación: dos direccionales + una ambiental
  const dirLight1 = new THREE.DirectionalLight(0xffffff, 3);
  dirLight1.position.set(1, 1, 1);
  scene.add(dirLight1);

  const dirLight2 = new THREE.DirectionalLight(0x002288, 3);
  dirLight2.position.set(-1, -1, -1);
  scene.add(dirLight2);

  const ambientLight = new THREE.AmbientLight(0x555555);
  scene.add(ambientLight);

  // === FIN DE TU BLOQUE ORIGINAL ===

  // === AÑADIDOS: tema azul, sombras y piso para mejorar estética ===
  scene.background = null;                      // dejamos clearColor como fondo
  scene.fog = new THREE.Fog(0x0a1422, 200, 1200); // niebla lineal fría
  renderer.shadowMap.enabled = true;             // habilita sombras
  renderer.setClearColor(0x15304a);              // azul del “cielo”

  // Plano de piso grande que recibe sombras
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(4000, 4000),
    new THREE.MeshStandardMaterial({ color: 0x0b1f35, roughness: 0.95 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Luz hemisférica fría (cielo/suelo) que complementa tus luces
  const hemi = new THREE.HemisphereLight(0xaed4ff, 0x0a1422, 0.55);
  scene.add(hemi);

  // Activar sombras en la luz direccional principal
  dirLight1.castShadow = true;
  dirLight1.shadow.mapSize.set(1024, 1024);

  // === AÑADIDOS: variación cromática sutil en conos (gama azul/teal) ===
  scene.traverse(obj=>{
    if (obj.isMesh && obj.geometry && obj.geometry.type === 'ConeGeometry'){
      obj.material = obj.material.clone();
      // Pequeños offsets en HSL para que no todos luzcan iguales
      obj.material.color.offsetHSL((Math.random()-0.5)*0.05, 0.15, (Math.random()-0.5)*0.15);
      obj.castShadow = true;
    }
  });

  // === AÑADIDOS: pelotitas (esferas) flotando con “levitación” senoidal ===
  const ballGeo = new THREE.SphereGeometry(8, 24, 16);
  for (let i=0; i<180; i++){
    const mat = new THREE.MeshStandardMaterial({
      color: pickBlue(),          // paleta fría
      metalness: 0.3,
      roughness: 0.4,
      emissive: 0x0b2744,         // leve “glow” azul
      emissiveIntensity: 0.15
    });
    const b = new THREE.Mesh(ballGeo, mat);
    b.position.set(Math.random()*1600-800, Math.random()*120+10, Math.random()*1600-800);
    b.castShadow = true;
    b.receiveShadow = false;
    b.userData.baseY = b.position.y;                 // altura base para levitar
    b.userData.phase = Math.random()*Math.PI*2;      // fase aleatoria
    balls.push(b);
    scene.add(b);
  }

  // === Atajos de teclado ===
  window.addEventListener('keydown', (e)=>{
    const k = e.key.toLowerCase();
    if (k === 'v') toggleWireframe();                                       // alterna wireframe
    if (k === 'r') resetView();                                             // resetea cámara/target
    if (k === 'a') {                                                        // auto-rotación
      autoRot = !autoRot;
      controls.autoRotate = autoRot;
      controls.autoRotateSpeed = 2.0;
    }
  });

  // Redimensionado del viewport
  window.addEventListener('resize', onWindowResize);
}

// ===== Paleta fría (azules/teal) para las pelotitas =====
function pickBlue(){
  const options = [0x8ab6ff, 0x9fd7ff, 0x7fd3f4, 0x6ec9e6, 0xa4e0ff, 0x84b9f2, 0x6fb1ff, 0x9be2ff];
  return options[Math.floor(Math.random()*options.length)];
}

// ===== Alterna wireframe en todos los materiales disponibles =====
function toggleWireframe(){
  scene.traverse(o=>{
    if (o.isMesh && o.material){
      if (Array.isArray(o.material)) {
        o.material.forEach(m=> { if ('wireframe' in m){ m.wireframe = !m.wireframe; m.needsUpdate = true; }});
      } else if ('wireframe' in o.material){
        o.material.wireframe = !o.material.wireframe;
        o.material.needsUpdate = true;
      }
    }
  });
}

// ===== Resetea posición de la cámara y el target de OrbitControls =====
function resetView(){
  camera.position.set(400, 200, 0);
  controls.target.set(0,0,0);
  controls.update();
}

// ===== Mantener proyección/viewport al cambiar el tamaño de ventana =====
function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

// ===== Bucle de animación =====
function animate() {
  // Levitación de pelotitas con una onda seno en Y
  const t = performance.now() * 0.0015;
  for (const b of balls){
    b.position.y = b.userData.baseY + Math.sin(t + b.userData.phase) * 6.0;
  }

  // Necesario si enableDamping o autoRotate están activos
  controls.update();

  // Dibujar frame
  render();
}

// ===== Render del frame actual =====
function render() {
  renderer.render(scene, camera);
}
