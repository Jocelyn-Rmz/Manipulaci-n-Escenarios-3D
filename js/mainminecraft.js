// ===============================
// BLOQUE 1: IMPORTS (SIN CAMBIOS) 
// - Motores, controles y utilidades necesarias
// ===============================

// === TUS IMPORTS ORIGINALES (sin cambios) ===
import * as THREE from 'three';
import Stats from 'three/addons/libs/stats.module.js';
import { FirstPersonControls } from 'three/addons/controls/FirstPersonControls.js';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';


// ===============================
// BLOQUE 2: VARIABLES GLOBALES 
// - Referencias de escena y configuración del terreno procedural
// ===============================

// === TUS VARS ORIGINALES (sin cambios) ===
let container, stats;
let camera, controls, scene, renderer;

const worldWidth = 128, worldDepth = 128;
const worldHalfWidth = worldWidth / 2;
const worldHalfDepth = worldDepth / 2;
const data = generateHeight(worldWidth, worldDepth);  // Heightmap procedimental (Perlin)

const clock = new THREE.Clock();  // DeltaTime para controles/animación


// ===============================
// BLOQUE 3: EXTENSIONES (BIOMAS Y ÁRBOLES)
// - Referencias a luces, terreno fusionado y sistema simple de biomas
// ===============================

// === NUEVO: referencias y configuración de biomas/árboles ===
let ambientLight;                // usaré la luz ambiental que ya creas (referencia)
let directionalLight;            // usaré tu direccional (referencia)
let mergedTerrainMesh;           // referencia al mesh del terreno
const trees = [];                // para poder borrar/regenerar árboles al cambiar bioma
const VOX = 100;                 // tamaño del “bloque” base (coincide con tus planos 100x100)
const biomes = {
  desierto: { sky: 0xFFE6A7, fog: 0xFFD27F, trunk: 0xCAA472, leaf: 0xD9C97A },
  bosque:   { sky: 0x87B5FF, fog: 0xA0C4FF, trunk: 0x8B5A2B, leaf: 0x2E8B57 },
  nieve:    { sky: 0xEAF2FF, fog: 0xE6F0FF, trunk: 0x8B6B4A, leaf: 0xEEF7FF }
};
let currentBiome = 'bosque';     // bioma por defecto


// ===============================
// BLOQUE 4: INICIALIZACIÓN 
// - Arranque del sistema, creación de escena y UI
// ===============================

// === TUS LLAMADAS ORIGINALES (sin cambios) ===
init();


// ===============================
// BLOQUE 5: CONFIGURACIÓN DE LA ESCENA (init)
// - Crea cámara, escena, niebla, terreno voxel, luces, renderer, controles y UI
// ===============================

// === TUS FUNCIONES ORIGINALES (con pequeñas inserciones) ===
function init() {
  container = document.getElementById('container');

  // ---- Cámara en perspectiva: FOV 60°, plano lejano grande para mundo amplio
  camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 1, 20000);
  camera.position.y = getY(worldHalfWidth, worldHalfDepth) * 100 + 100; // altura inicial según terreno

  // ---- Escena + fondo + niebla base (ajustable por bioma)
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0xbfd1e5); // se sobreescribe al aplicar bioma
  // --- NUEVO: niebla inicial (ajustada al aplicar bioma) ---
  scene.fog = new THREE.FogExp2(0xbfd1e5, 0.0009);

  // ----- Construcción de “voxels” a partir de planos (caras)
  // Se ensamblan caras visibles según comparativas de altura con celdas vecinas
  const matrix = new THREE.Matrix4();

  const pxGeometry = new THREE.PlaneGeometry(100, 100);
  pxGeometry.attributes.uv.array[1] = 0.5;
  pxGeometry.attributes.uv.array[3] = 0.5;
  pxGeometry.rotateY(Math.PI / 2);
  pxGeometry.translate(50, 0, 0);

  const nxGeometry = new THREE.PlaneGeometry(100, 100);
  nxGeometry.attributes.uv.array[1] = 0.5;
  nxGeometry.attributes.uv.array[3] = 0.5;
  nxGeometry.rotateY(-Math.PI / 2);
  nxGeometry.translate(-50, 0, 0);

  const pyGeometry = new THREE.PlaneGeometry(100, 100);
  pyGeometry.attributes.uv.array[5] = 0.5;
  pyGeometry.attributes.uv.array[7] = 0.5;
  pyGeometry.rotateX(-Math.PI / 2);
  pyGeometry.translate(0, 50, 0);

  const pzGeometry = new THREE.PlaneGeometry(100, 100);
  pzGeometry.attributes.uv.array[1] = 0.5;
  pzGeometry.attributes.uv.array[3] = 0.5;
  pzGeometry.translate(0, 0, 50);

  const nzGeometry = new THREE.PlaneGeometry(100, 100);
  nzGeometry.attributes.uv.array[1] = 0.5;
  nzGeometry.attributes.uv.array[3] = 0.5;
  nzGeometry.rotateY(Math.PI);
  nzGeometry.translate(0, 0, -50);

  const geometries = [];

  // ---- Recorremos la grilla y generamos caras según la pendiente/vecindad
  for (let z = 0; z < worldDepth; z++) {
    for (let x = 0; x < worldWidth; x++) {
      const h = getY(x, z);

      matrix.makeTranslation(
        x * 100 - worldHalfWidth * 100,
        h * 100,
        z * 100 - worldHalfDepth * 100
      );

      const px = getY(x + 1, z);
      const nx = getY(x - 1, z);
      const pz = getY(x, z + 1);
      const nz = getY(x, z - 1);

      // Cara superior siempre (tapa)
      geometries.push(pyGeometry.clone().applyMatrix4(matrix));

      // Caras laterales si hay “salto” de altura o borde del mundo
      if ((px !== h && px !== h + 1) || x === 0) {
        geometries.push(pxGeometry.clone().applyMatrix4(matrix));
      }
      if ((nx !== h && nx !== h + 1) || x === worldWidth - 1) {
        geometries.push(nxGeometry.clone().applyMatrix4(matrix));
      }
      if ((pz !== h && pz !== h + 1) || z === worldDepth - 1) {
        geometries.push(pzGeometry.clone().applyMatrix4(matrix));
      }
      if ((nz !== h && nz !== h + 1) || z === 0) {
        geometries.push(nzGeometry.clone().applyMatrix4(matrix));
      }
    }
  }

  // ---- Fusionamos todas las caras en una sola geometría para optimizar draw calls
  const geometry = BufferGeometryUtils.mergeGeometries(geometries);
  geometry.computeBoundingSphere();

  // ---- Textura estilo “atlas” (tipo Minecraft), con filtro nearest para look pixelado
  const texture = new THREE.TextureLoader().load('textures/minecraft/atlas.png');
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;

  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshLambertMaterial({ map: texture, side: THREE.DoubleSide })
  );
  scene.add(mesh);
  // --- NUEVO: referencia para futuras modificaciones si hiciera falta ---
  mergedTerrainMesh = mesh;

  // ----- Luces: ambiental + direccional (el bioma ajusta intensidades/colores)
  ambientLight = new THREE.AmbientLight(0xeeeeee, 3); // referencia global
  scene.add(ambientLight);

  directionalLight = new THREE.DirectionalLight(0xffffff, 12); // referencia global
  directionalLight.position.set(1, 1, 0.5).normalize();
  scene.add(directionalLight);

  // ----- Renderer y viewport
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setAnimationLoop(animate);   // bucle render/anim
  container.appendChild(renderer.domElement);

  // ----- Controles en primera persona (WASD + ratón)
  controls = new FirstPersonControls(camera, renderer.domElement);
  controls.movementSpeed = 1000;
  controls.lookSpeed = 0.125;
  controls.lookVertical = true;

  // ----- Panel de rendimiento
  stats = new Stats();
  container.appendChild(stats.dom);

  // ----- NUEVO: UI de biomas (botonera simple flotante)
  buildBiomeUI();

  // ----- NUEVO: aplicar bioma inicial + generar árboles del bioma
  applyBiome(currentBiome);
  scatterTreesForBiome(currentBiome);

  // ----- Resize responsive
  window.addEventListener('resize', onWindowResize);
}


// ===============================
// BLOQUE 6: RESPONSIVE / RESIZE
// - Ajuste de cámara, proyección y viewport
// ===============================
function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();

  renderer.setSize(window.innerWidth, window.innerHeight);
  controls.handleResize();
}


// ===============================
// BLOQUE 7: GENERACIÓN DE HEIGHTMAP
// - Perlin Noise acumulado a distintas calidades/escala
// ===============================
function generateHeight(width, height) {
  const data = [];
  const perlin = new ImprovedNoise();
  const size = width * height;
  const z = Math.random() * 100;

  let quality = 2;

  for (let j = 0; j < 4; j++) {
    if (j === 0) for (let i = 0; i < size; i++) data[i] = 0;

    for (let i = 0; i < size; i++) {
      const x = i % width, y = (i / width) | 0;
      data[i] += perlin.noise(x / quality, y / quality, z) * quality;
    }

    quality *= 4; // aumenta el detalle en cada pasada
  }

  return data;
}


// ===============================
// BLOQUE 8: LECTURA DE ALTURA (helper)
// - Convierte ruido a altura entera para una celda (x,z)
// ===============================
function getY(x, z) {
  return (data[x + z * worldWidth] * 0.15) | 0;
}


// ===============================
// BLOQUE 9: BUCLE PRINCIPAL
// - Animate/Render, actualiza controles y estadísticos
// ===============================
function animate() {
  render();
  stats.update();
}

function render() {
  controls.update(clock.getDelta());
  renderer.render(scene, camera);
}


// =====================================================
// BLOQUE 10: UI DE BIOMAS + LÓGICA DE ÁRBOLES (AÑADIDOS)
// - Botonera para cambiar bioma, aplicar paletas y poblar árboles
// =====================================================

// Panel flotante (DOM) para elegir bioma
function buildBiomeUI(){
  const ui = document.createElement('div');
  ui.id = 'biomeUI';
  ui.style.position = 'fixed';
  ui.style.top = '12px';
  ui.style.left = '50%';
  ui.style.transform = 'translateX(-50%)';
  ui.style.zIndex = '10';
  ui.style.display = 'flex';
  ui.style.gap = '8px';
  ui.style.background = 'rgba(0,0,0,.35)';
  ui.style.padding = '6px 10px';
  ui.style.borderRadius = '10px';
  ui.style.font = '600 14px system-ui';
  ui.style.color = '#e2e8f0';
  ui.innerHTML = `
    Bioma:
    <button data-biome="desierto" class="bbtn">Desierto</button>
    <button data-biome="bosque" class="bbtn">Bosque</button>
    <button data-biome="nieve" class="bbtn">Nieve</button>
  `;
  container.appendChild(ui);

  // estilo botones + manejadores de click
  [...ui.querySelectorAll('.bbtn')].forEach(btn=>{
    btn.style.border = '1px solid rgba(255,255,255,.25)';
    btn.style.background = 'rgba(15,20,30,.6)';
    btn.style.color = '#e2e8f0';
    btn.style.borderRadius = '8px';
    btn.style.padding = '4px 8px';
    btn.style.cursor = 'pointer';
    btn.onmouseenter = ()=> btn.style.filter='brightness(1.2)';
    btn.onmouseleave = ()=> btn.style.filter='none';
    btn.addEventListener('click', ()=>{
      const biome = btn.getAttribute('data-biome');
      if (biome && biome !== currentBiome){
        currentBiome = biome;
        applyBiome(biome);
        regenerateTrees(biome);
      }
    });
  });
}

// Aplica colores de cielo/niebla/luz según bioma
function applyBiome(name){
  const b = biomes[name] || biomes.bosque;
  scene.background.setHex(b.sky);
  if (!scene.fog) scene.fog = new THREE.FogExp2(b.fog, 0.0009);
  scene.fog.color.setHex(b.fog);

  // Ajuste ligero de luces para coherencia (sin romper tu setup)
  if (ambientLight) ambientLight.intensity = name === 'desierto' ? 2.6 : 3.0;
  if (directionalLight){
    directionalLight.intensity = name === 'nieve' ? 10 : 12;
    directionalLight.color.setHex(0xffffff);
  }
}

// Elimina árboles actuales y genera nuevos para el bioma
function regenerateTrees(name){
  // remove existentes y liberar recursos
  trees.forEach(t=>{
    scene.remove(t);
    if (t.geometry) t.geometry.dispose?.();
    if (t.material) {
      if (Array.isArray(t.material)) t.material.forEach(m=>m.dispose?.());
      else t.material.dispose?.();
    }
  });
  trees.length = 0;

  // repoblar
  scatterTreesForBiome(name);
}

// Coloca árboles en posiciones “planas” y aleatorias
function scatterTreesForBiome(name){
  const b = biomes[name] || biomes.bosque;
  const tries = 450;      // intentos aleatorios
  const edgePad = 3;      // evitar muy cerca del borde
  for (let i=0; i<tries; i++){
    const x = Math.floor(Math.random()*(worldWidth - edgePad*2)) + edgePad;
    const z = Math.floor(Math.random()*(worldDepth - edgePad*2)) + edgePad;

    // evitar pendientes fuertes (compara alturas vecinas)
    const h = getY(x,z);
    const hRight = getY(x+1,z);
    const hLeft  = getY(x-1,z);
    const hUp    = getY(x,z+1);
    const hDown  = getY(x,z-1);
    const maxSlope = Math.max(Math.abs(h-hRight), Math.abs(h-hLeft), Math.abs(h-hUp), Math.abs(h-hDown));
    if (maxSlope > 1) continue; // demasiado inclinado

    // coordenadas mundo (alineadas con VOX=100)
    const wx = x*VOX - worldHalfWidth*VOX;
    const wyTop = h*VOX + 100;   // un poco arriba de la “tapa” del bloque
    const wz = z*VOX - worldHalfDepth*VOX;

    const tree = buildTree(b.trunk, b.leaf);
    tree.position.set(wx, wyTop, wz);
    scene.add(tree);
    trees.push(tree);
  }
}

// Construye un árbol simple (tronco + 3 capas de hojas “cúbicas”)
function buildTree(trunkHex, leafHex){
  const gTrunk = new THREE.BoxGeometry(VOX*0.4, VOX*1.8, VOX*0.4);
  const mTrunk = new THREE.MeshLambertMaterial({ color: trunkHex });

  const trunk = new THREE.Mesh(gTrunk, mTrunk);
  trunk.position.y = (VOX*1.8)/2;

  // 3 capas de hojas
  const leaves = new THREE.Group();
  const mLeaf = new THREE.MeshLambertMaterial({ color: leafHex });

  const layerSizes = [ VOX*1.6, VOX*1.2, VOX*0.8 ];
  const layerHeights = [ VOX*1.8 + VOX*0.5, VOX*1.8 + VOX*0.5 + VOX*0.5, VOX*1.8 + VOX*0.5 + VOX*1.0 ];

  for (let i=0; i<3; i++){
    const g = new THREE.BoxGeometry(layerSizes[i], VOX*0.6, layerSizes[i]);
    const m = mLeaf.clone();
    // variación suave de color por capa (naturalidad)
    m.color.offsetHSL( (Math.random()-.5)*0.02, (Math.random()-.5)*0.03, (Math.random()-.5)*0.06 );
    const layer = new THREE.Mesh(g, m);
    layer.position.y = layerHeights[i];
    leaves.add(layer);
  }

  const tree = new THREE.Group();
  tree.add(trunk, leaves);
  return tree;
}
