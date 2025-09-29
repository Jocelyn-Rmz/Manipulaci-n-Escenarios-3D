// ===== Importación de Three.js y controles Pointer Lock =====
import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

// ===== Variables principales de la escena =====
let camera, scene, renderer, controls;

// Objetos sólidos con los que colisiona el jugador (cajas)
const objects = [];

// Raycaster para detectar el suelo/objetos debajo del jugador
let raycaster;

// ===== Estado de movimiento del jugador =====
let moveForward = false;
let moveBackward = false;
let moveLeft = false;
let moveRight = false;
let canJump = false;

// ===== Sprint (acelerar al mantener Shift) =====
let sprint = false;

// ===== Linterna y minimapa =====
let flashlight, flashlightOn = false; // foco tipo SpotLight montado en cámara
let miniCam;                          // cámara cenital para el “minimapa”

// ===== Pelotitas coleccionables y HUD de score =====
const balls = [];
let score = 0;
// Referencia al HUD (si existe el DOM)
const hudEl = (typeof document !== 'undefined') ? document.getElementById('hud') : null;

// ===== Variables auxiliares para física/movimiento =====
let prevTime = performance.now();
const velocity = new THREE.Vector3();   // velocidad del jugador en XYZ
const direction = new THREE.Vector3();  // vector de dirección (WASD)
const vertex = new THREE.Vector3();     // auxiliar para deformar geometría
const color = new THREE.Color();        // auxiliar para colorear vértices

// ===== Punto de entrada =====
init();

// ===== Inicializa escena, luces, controles, terreno, objetos y eventos =====
function init() {

  // --- Cámara principal ---
  camera = new THREE.PerspectiveCamera( 75, window.innerWidth / window.innerHeight, 1, 2000 );
  camera.position.y = 10; // altura inicial del “jugador”

  // --- Escena con tema azul + niebla ---
  scene = new THREE.Scene();
  scene.background = new THREE.Color( 0x0a1422 );
  scene.fog = new THREE.Fog( 0x0a1422, 0, 950 );

  // --- Luz ambiental tipo hemisferio (cielo/suelo) ---
  const light = new THREE.HemisphereLight( 0xaed4ff, 0x0a1422, 1.6 );
  light.position.set( 0.5, 1, 0.75 );
  scene.add( light );

  // --- Linterna (SpotLight) montada en la cámara ---
  flashlight = new THREE.SpotLight(0xffffff, 0, 700, Math.PI/8, 0.25, 1.0);
  // al encender: intensity = 4.0 (más brillante)
  flashlight.position.set(0, 0, 0);
  flashlight.target.position.set(0, 0, -1);
  camera.add(flashlight);
  camera.add(flashlight.target);
  scene.add(camera);

  // --- Controles tipo Pointer Lock (capturan el mouse) ---
  controls = new PointerLockControls( camera, document.body );

  // Overlay de bloqueo/captura del puntero
  const blocker = document.getElementById( 'blocker' );
  const instructions = document.getElementById( 'instructions' );

  // Iniciar captura al hacer click en las instrucciones
  instructions.addEventListener( 'click', function () { controls.lock(); } );

  // Al bloquear: ocultar overlay
  controls.addEventListener( 'lock', function () {
    instructions.style.display = 'none';
    blocker.style.display = 'none';
  } );

  // Al liberar: mostrar overlay
  controls.addEventListener( 'unlock', function () {
    blocker.style.display = 'block';
    instructions.style.display = '';
  } );

  // Añadir el objeto “físico” del jugador a la escena
  scene.add( controls.getObject ? controls.getObject() : controls.object );

  // --- Teclado: presionar ---
  const onKeyDown = function ( event ) {
    switch ( event.code ) {
      case 'ArrowUp':
      case 'KeyW': moveForward = true; break;
      case 'ArrowLeft':
      case 'KeyA': moveLeft = true; break;
      case 'ArrowDown':
      case 'KeyS': moveBackward = true; break;
      case 'ArrowRight':
      case 'KeyD': moveRight = true; break;

      // Sprint con Shift
      case 'ShiftLeft':
      case 'ShiftRight': sprint = true; break;

      // Linterna on/off
      case 'KeyF':
        flashlightOn = !flashlightOn;
        flashlight.intensity = flashlightOn ? 4.0 : 0; // más intensa al encender
        break;

      // Saltar
      case 'Space':
        if ( canJump === true ) velocity.y += 350;
        canJump = false;
        break;
    }
  };

  // --- Teclado: soltar ---
  const onKeyUp = function ( event ) {
    switch ( event.code ) {
      case 'ArrowUp':
      case 'KeyW': moveForward = false; break;
      case 'ArrowLeft':
      case 'KeyA': moveLeft = false; break;
      case 'ArrowDown':
      case 'KeyS': moveBackward = false; break;
      case 'ArrowRight':
      case 'KeyD': moveRight = false; break;

      case 'ShiftLeft':
      case 'ShiftRight': sprint = false; break;
    }
  };

  // Suscribir eventos de teclado
  document.addEventListener( 'keydown', onKeyDown );
  document.addEventListener( 'keyup', onKeyUp );

  // Raycaster apuntando hacia abajo para “detectar suelo” bajo el jugador
  raycaster = new THREE.Raycaster( new THREE.Vector3(), new THREE.Vector3( 0, - 1, 0 ), 0, 12 );

  // ===== Terreno (floor) con ligera deformación y colores por vértice =====
  let floorGeometry = new THREE.PlaneGeometry( 2000, 2000, 100, 100 );
  floorGeometry.rotateX( - Math.PI / 2 ); // lo ponemos horizontal (eje Y hacia arriba)

  // Deformación aleatoria del terreno
  let position = floorGeometry.attributes.position;
  for ( let i = 0, l = position.count; i < l; i ++ ) {
    vertex.fromBufferAttribute( position, i );
    vertex.x += Math.random() * 20 - 10;
    vertex.y += Math.random() * 2;
    vertex.z += Math.random() * 20 - 10;
    position.setXYZ( i, vertex.x, vertex.y, vertex.z );
  }

  // Asegurar vértices únicos por cara para que el color por vértice se vea bien
  floorGeometry = floorGeometry.toNonIndexed();
  position = floorGeometry.attributes.position;

  // Colores HSL en gama azulada
  const colorsFloor = [];
  for ( let i = 0, l = position.count; i < l; i ++ ) {
    color.setHSL( Math.random() * 0.15 + 0.55, 0.75, Math.random() * 0.25 + 0.65, THREE.SRGBColorSpace );
    colorsFloor.push( color.r, color.g, color.b );
  }
  floorGeometry.setAttribute( 'color', new THREE.Float32BufferAttribute( colorsFloor, 3 ) );

  const floorMaterial = new THREE.MeshBasicMaterial( { vertexColors: true } );
  const floor = new THREE.Mesh( floorGeometry, floorMaterial );
  scene.add( floor );

  // ===== Cajas (obstáculos) con color por vértice =====
  const boxGeometry = new THREE.BoxGeometry( 20, 20, 20 ).toNonIndexed();
  position = boxGeometry.attributes.position;

  const colorsBox = [];
  for ( let i = 0, l = position.count; i < l; i ++ ) {
    color.setHSL( Math.random() * 0.12 + 0.55, 0.75, Math.random() * 0.25 + 0.65, THREE.SRGBColorSpace );
    colorsBox.push( color.r, color.g, color.b );
  }
  boxGeometry.setAttribute( 'color', new THREE.Float32BufferAttribute( colorsBox, 3 ) );

  // Instanciamos 500 cajas en una grilla aleatoria
  for ( let i = 0; i < 500; i ++ ) {
    const boxMaterial = new THREE.MeshPhongMaterial( { specular: 0xffffff, flatShading: true, vertexColors: true } );
    boxMaterial.color.setHSL( Math.random() * 0.12 + 0.55, 0.75, Math.random() * 0.25 + 0.65, THREE.SRGBColorSpace );
    const box = new THREE.Mesh( boxGeometry, boxMaterial );
    box.position.x = Math.floor( Math.random() * 20 - 10 ) * 20;
    box.position.y = Math.floor( Math.random() * 20 ) * 20 + 10;
    box.position.z = Math.floor( Math.random() * 20 - 10 ) * 20;
    scene.add( box );
    objects.push( box ); // para colisiones con el jugador
  }

  // ===== Pelotitas coleccionables (esferas de colores) =====
  spawnBalls(80);

  // ===== Renderer WebGL =====
  renderer = new THREE.WebGLRenderer( { antialias: true } );
  renderer.setPixelRatio( window.devicePixelRatio );
  renderer.setSize( window.innerWidth, window.innerHeight );
  renderer.setAnimationLoop( animate );  // game loop
  renderer.setClearColor(0x102338);
  document.body.appendChild( renderer.domElement );

  // ===== Mini-cámara (minimapa cenital) =====
  miniCam = new THREE.PerspectiveCamera(60, 1, 1, 3000);
  miniCam.position.set(0, 200, 0);
  miniCam.lookAt(0,0,0);

  // ===== Eventos globales =====
  window.addEventListener( 'resize', onWindowResize );
  window.addEventListener('click', tryCollect, { passive: true }); // click = intentar tomar pelotita
}

// ===== Genera N pelotitas en posiciones aleatorias =====
function spawnBalls(n){
  const ballGeo = new THREE.SphereGeometry(6, 16, 12);
  const palette = [0x8ab6ff, 0x9fd7ff, 0x7fd3f4, 0x6ec9e6, 0xa4e0ff, 0x84b9f2, 0x6fb1ff, 0x9be2ff];
  for (let i=0;i<n;i++){
    const mat = new THREE.MeshPhongMaterial({ color: palette[Math.floor(Math.random()*palette.length)] });
    const b = new THREE.Mesh(ballGeo, mat);
    b.position.x = Math.floor( Math.random() * 80 - 40 ) * 10;
    b.position.y = Math.floor( Math.random() *  6 ) * 5 + 6;
    b.position.z = Math.floor( Math.random() * 80 - 40 ) * 10;
    scene.add(b);
    balls.push(b);
  }
}

// ===== Reposiciona una pelotita “desaparecida” tras ser tomada =====
function respawnBall(b){
  b.position.x = Math.floor( Math.random() * 80 - 40 ) * 10;
  b.position.y = Math.floor( Math.random() *  6 ) * 5 + 6;
  b.position.z = Math.floor( Math.random() * 80 - 40 ) * 10;
  b.visible = true;
}

// ===== Intento de recolección con raycast hacia adelante =====
function tryCollect(){
  if (!controls.isLocked) return; // sólo si el mouse está capturado
  const origin = camera.getWorldPosition(new THREE.Vector3());
  const dir = camera.getWorldDirection(new THREE.Vector3());
  const rc = new THREE.Raycaster(origin, dir, 0, 200); // “rayo” de 200 unidades
  const hit = rc.intersectObjects(balls, false)[0];    // primer impacto
  if (hit && hit.object.visible){
    hit.object.visible = false;  // “recolectada”
    score += 10;
    if (hudEl) hudEl.textContent = `Score: ${score} · F: Linterna | Shift: Sprint`;
    // reaparece después de 1.2s
    setTimeout(()=>respawnBall(hit.object), 1200);
  }
}

// ===== Mantener viewport/cámara al redimensionar la ventana =====
function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize( window.innerWidth, window.innerHeight );
}

// ===== Bucle principal de animación / física / render =====
function animate() {

  const time = performance.now();

  if ( controls.isLocked === true ) {

    // 1) Comprobar suelo bajo el jugador con raycast vertical
    raycaster.ray.origin.copy( controls.getObject ? controls.getObject().position : controls.object.position );
    raycaster.ray.origin.y -= 10;

    const intersections = raycaster.intersectObjects( objects, false );
    const onObject = intersections.length > 0;

    // 2) Delta de tiempo (segundos) para física estable
    const delta = ( time - prevTime ) / 1000;

    // 3) Frenado (drag) en XZ
    velocity.x -= velocity.x * 10.0 * delta;
    velocity.z -= velocity.z * 10.0 * delta;

    // 4) Gravedad en Y
    velocity.y -= 9.8 * 100.0 * delta;

    // 5) Dirección normalizada a partir de flags WASD
    direction.z = Number( moveForward ) - Number( moveBackward );
    direction.x = Number( moveRight ) - Number( moveLeft );
    direction.normalize();

    // 6) Velocidad base + sprint si Shift activo
    let speed = 400.0;
    if (sprint) speed *= 1.8;

    // Aplicar fuerzas horizontales
    if ( moveForward || moveBackward ) velocity.z -= direction.z * speed * delta;
    if ( moveLeft || moveRight ) velocity.x -= direction.x * speed * delta;

    // 7) Si estás sobre un objeto, permitir salto y “asentar” al jugador
    if ( onObject === true ) {
      velocity.y = Math.max( 0, velocity.y );
      canJump = true;

      // “Snap” suave a la parte superior del cubo más cercano
      const hit = intersections[0];
      const topY = hit.point.y + 10; // el “ojo” del jugador a ~10 unidades sobre la cara
      const objPos = controls.getObject ? controls.getObject().position : controls.object.position;
      if (objPos.y < topY) {
        objPos.y = topY;
      }
    }

    // 8) Mover al jugador según la velocidad calculada
    controls.moveRight( - velocity.x * delta );
    controls.moveForward( - velocity.z * delta );

    // 9) Aplicar velocidad vertical (Y)
    const objPos = controls.getObject ? controls.getObject().position : controls.object.position;
    objPos.y += ( velocity.y * delta );

    // 10) Limitar al “suelo” (y=10). Permitir salto nuevamente.
    if ( objPos.y < 10 ) {
      velocity.y = 0;
      objPos.y = 10;
      canJump = true;
    }
  }

  prevTime = time;

  // ===== Render principal a pantalla completa =====
  renderer.setScissorTest(false);
  renderer.setViewport(0,0,window.innerWidth, window.innerHeight);
  renderer.render( scene, camera );

  // ===== Minimapa cenital (vista desde arriba) =====
  const s = 200; // tamaño del minimapa en px
  miniCam.position.set(camera.position.x, 180, camera.position.z); // seguir al jugador
  const lookAt = camera.position.clone(); lookAt.y = 0;
  miniCam.lookAt(lookAt);

  renderer.setScissorTest(true);
  renderer.setViewport(window.innerWidth - s - 16, 16, s, s);
  renderer.setScissor(window.innerWidth - s - 16, 16, s, s);
  const prevClear = renderer.getClearColor(new THREE.Color());
  renderer.setClearColor(0x0a1422, 1); // fondo del minimapa
  renderer.clearDepth();               // asegurar orden de dibujo
  renderer.render(scene, miniCam);
  renderer.setClearColor(prevClear, 1);
  renderer.setScissorTest(false);
}
