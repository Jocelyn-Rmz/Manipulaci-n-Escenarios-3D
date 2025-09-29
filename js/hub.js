// ====== Helpers ======

// Función para cambiar la URL (src) del iframe principal
function setFrameSrc(src) {
  const frame = document.getElementById('demoFrame'); // busca el iframe por id
  if (!frame) return;                                 // si no existe, salir
  frame.setAttribute('src', src);                     // asigna la nueva URL al iframe
  const openBtn = document.getElementById('btnOpenNew'); // busca el botón para abrir en nueva pestaña
  if (openBtn) openBtn.href = src;                       // si existe, cambia su href
}

// ===== Cache-busting reload =====
// Recarga el iframe agregando un parámetro único para evitar cache
function reloadFrame() {
  const frame = document.getElementById('demoFrame');   // busca el iframe
  if (!frame) return;                                   // si no existe, salir
  const src = frame.getAttribute('src');                // obtiene la URL actual
  frame.setAttribute('src', '');                        // borra temporalmente el src
  setTimeout(() => {                                    // espera 10ms
    const sep = src.includes('?') ? '&' : '?';          // decide si usar ? o & según si ya tiene query
    frame.setAttribute('src', src + sep + 't=' + Date.now()); // recarga con timestamp único
  }, 10);
}

// ===== Actualiza el badge superior =====
// Cambia el ícono y texto del encabezado según la demo activa
function setBadge(demo) {
  const badge = document.getElementById('demoBadge'); // busca el badge
  if (!badge) return;                                 // si no existe, salir
  const map = {                                       // mapeo demo -> ícono y texto
    minecraft: { icon: 'bi-box', text: 'Minecraft' },
    map:       { icon: 'bi-map', text: 'Map Controls' },
    orbit:     { icon: 'bi-joystick', text: 'Orbit Controls' },
    pointer:   { icon: 'bi-cursor', text: 'Pointer Lock' }
  };
  const d = map[demo] || map.minecraft;               // usa demo o fallback a minecraft
  badge.innerHTML = `<i class="bi ${d.icon}"></i> ${d.text}`; // inserta ícono y texto
}

// ====== Navegación lateral (tabs con 1 iframe) ======
document.querySelectorAll('.sidebar .nav .nav-link').forEach(btn => { // selecciona todos los botones del menú lateral
  btn.addEventListener('click', () => {                               // al hacer click en uno:
    // active: quitar .active a todos, luego añadir al seleccionado
    document.querySelectorAll('.sidebar .nav .nav-link').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    // cambiar src del iframe y actualizar badge
    const src = btn.getAttribute('data-src');   // obtiene el src desde atributo data
    const demo = btn.getAttribute('data-demo'); // obtiene qué demo es
    setFrameSrc(src);                            // cambia el iframe
    setBadge(demo);                              // cambia el badge
  });
});

// ====== Botones de acción ======
// Botón recargar iframe
document.getElementById('btnReload')?.addEventListener('click', reloadFrame);

// ====== Tema (skin) con persistencia ======
const htmlEl = document.documentElement;         // referencia al <html>
const themeLabel = document.getElementById('themeLabel'); // span que muestra el tema actual

// Aplica un tema visual (skin) y lo guarda en localStorage
function applySkin(skin) {
  htmlEl.setAttribute('data-skin', skin);          // asigna atributo al <html> (usado en CSS)
  localStorage.setItem('hub-skin', skin);          // guarda preferencia
  themeLabel.textContent =                         // cambia el texto del label
    skin === 'sunset'  ? 'Sunset'  :
    skin === 'emerald' ? 'Emerald' : 'Aurora';     // fallback: Aurora
}

// Escucha clicks en las opciones de tema
document.querySelectorAll('.theme-opt').forEach(opt => {
  opt.addEventListener('click', () => {
    const skin = opt.getAttribute('data-skin'); // lee qué skin eligió
    applySkin(skin);                            // aplica y guarda
  });
});

// Cargar skin guardado en visitas anteriores
const saved = localStorage.getItem('hub-skin'); // lee de localStorage
if (saved) applySkin(saved);                    // si existe, aplicar

// Ajustar altura del iframe si el teclado móvil empuja el viewport (opcional)
window.addEventListener('resize', () => {
  // aquí podrías recalcular altura del iframe,
  // pero se delega a Bootstrap + CSS
});

// ====== Botón de Home (logo) ======
// Al hacer click en el logo vuelve a la pantalla de bienvenida
document.getElementById('btnHomeLogo')?.addEventListener('click', ()=>{
  document.querySelector('.app').classList.add('d-none'); // oculta la app
  document.getElementById('welcome').classList.remove('d-none'); // muestra bienvenida
});
