#!/usr/bin/env node
/**
 * build-plugin.mjs
 *
 * Genera el plugin WordPress "Menú Desitec" (carpeta desitec-mega-menu/) a partir de la
 * fuente Vite de este repositorio. La orquestación del plugin (enqueue en todo
 * el frontend, shortcode [desitec_menu], include del template) se mantiene
 * intacta; sólo se regeneran los artefactos y el bootstrap PHP.
 *
 * Funciona en Windows nativo, WSL y Unix (solo requiere node/npm/vite).
 *
 * Uso:
 *   node scripts/build-plugin.mjs            # genera desitec-mega-menu/
 *   node scripts/build-plugin.mjs --zip      # además genera .build/desitec-mega-menu.zip
 */

import { spawnSync } from 'node:child_process'
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ZIP = process.argv.includes('--zip')

// Versión única del plugin (header PHP, package.json y fallback de assets).
const PLUGIN_VERSION = '2.0.1'

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url))
const SOURCE = resolve(SCRIPT_DIR, '..')
const DEST = resolve(SOURCE, '..', 'desitec-mega-menu')

// ---------------------------------------------------------------------------
// Guards de seguridad (case-insensitive): nunca rm fuera de desitec-mega-menu
// ---------------------------------------------------------------------------
if (basename(SOURCE).toLowerCase() !== 'menu') {
  console.error(`ERROR: fuente inesperada: ${SOURCE}`)
  process.exit(1)
}

if (basename(DEST).toLowerCase() !== 'desitec-mega-menu') {
  console.error(`ERROR: destino inesperado: ${DEST}`)
  process.exit(1)
}

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------
function run(cmd, args = [], opts = {}) {
  const quote = (a) => (/\s/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a)
  const line = args.length > 0
    ? `${cmd} ${args.map(quote).join(' ')}`
    : cmd

  const r = spawnSync(line, { stdio: 'inherit', shell: true, ...opts })
  if (r.error) {
    console.error(`ERROR ejecutando ${cmd}: ${r.error.message}`)
    process.exit(1)
  }
  if (r.status !== 0) {
    console.error(`ERROR: ${cmd} ${args.join(' ')} terminó con código ${r.status}`)
    process.exit(r.status ?? 1)
  }
}

function ok(file) {
  if (existsSync(file)) {
    console.log(`OK   ${file}`)
    return 1
  }
  console.log(`FAIL ${file}`)
  return 0
}

// ---------------------------------------------------------------------------
// 0. Limpiar y recrear el destino
// ---------------------------------------------------------------------------
rmSync(DEST, { recursive: true, force: true })
mkdirSync(join(DEST, 'src', 'assets'), { recursive: true })
mkdirSync(join(DEST, 'templates'), { recursive: true })

// ---------------------------------------------------------------------------
// 1. Copiar fuentes
// ---------------------------------------------------------------------------
for (const f of ['app.js', 'style.css', 'main.js']) {
  const src = join(SOURCE, f)
  if (!existsSync(src)) {
    console.error(`ERROR: falta ${src}`)
    process.exit(1)
  }
  copyFileSync(src, join(DEST, 'src', f))
}

const logo = join(SOURCE, 'src', 'assets', 'Logotipo_Short_Desitec.png')
if (!existsSync(logo)) {
  console.error(`ERROR: falta ${logo}`)
  process.exit(1)
}
copyFileSync(logo, join(DEST, 'src', 'assets', 'Logotipo_Short_Desitec.png'))
console.log('Logo copiado.')

const fontsDir = join(SOURCE, 'fonts')
if (!existsSync(fontsDir)) {
  console.error(`ERROR: falta ${fontsDir}`)
  process.exit(1)
}
cpSync(fontsDir, join(DEST, 'src', 'fonts'), { recursive: true })
console.log('Fuentes (src/fonts) copiadas.')

// ---------------------------------------------------------------------------
// 2. package.json + vite.config.js del plugin
// ---------------------------------------------------------------------------
const pluginPackage = {
  name: 'menu-desitec-plugin',
  version: PLUGIN_VERSION,
  private: true,
  type: 'module',
  scripts: {
    build: 'vite build',
  },
  devDependencies: {
    vite: '^8.3.0',
  },
}
writeFileSync(join(DEST, 'package.json'), JSON.stringify(pluginPackage, null, 2) + '\n')

writeFileSync(
  join(DEST, 'vite.config.js'),
  `import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'

export default defineConfig({
  base: './',
  build: {
    cssCodeSplit: false,
    rollupOptions: {
      input: fileURLToPath(new URL('./src/main.js', import.meta.url)),
      output: {
        entryFileNames: 'menu.js',
        assetFileNames: (assetInfo) =>
          assetInfo.name?.endsWith('.css')
            ? 'menu.css'
            : 'assets/[name]-[hash][extname]',
      },
    },
  },
})
`
)
console.log('package.json y vite.config.js generados.')

// ---------------------------------------------------------------------------
// 3. Instalar dependencias (genera node_modules + package-lock.json)
// ---------------------------------------------------------------------------
run('npm', ['install', '--no-audit', '--no-fund'], { cwd: DEST })
console.log('Dependencias instaladas (package-lock.json generado).')

// ---------------------------------------------------------------------------
// 4. Compilar -> dist/menu.css + dist/menu.js
// ---------------------------------------------------------------------------
run('npm', ['run', 'build'], { cwd: DEST })

rmSync(join(DEST, 'node_modules'), { recursive: true, force: true })
console.log('Build completado (dist/menu.css, dist/menu.js).')

// ---------------------------------------------------------------------------
// 5. Generar templates/menu.php a partir del bloque <header> de index.html
// ---------------------------------------------------------------------------
const html = readFileSync(join(SOURCE, 'index.html'), 'utf-8')
const m = /<header id="desitec-mega-menu">[\s\S]*?<\/header>/.exec(html)
if (!m) {
  console.error('ERROR: no se encontró el bloque <header id="desitec-mega-menu">')
  process.exit(1)
}

let block = m[0]
block = block.replace('<header id="desitec-mega-menu">', '<div id="desitec-mega-menu">')
const headerEnd = block.lastIndexOf('</header>')
if (headerEnd !== -1) {
  block = block.slice(0, headerEnd) + '</div>' + block.slice(headerEnd + '</header>'.length)
}
block = block.replace(
  './src/assets/Logotipo_Short_Desitec.png',
  `<?php echo esc_url(DESITEC_MEGA_MENU_URL . 'src/assets/Logotipo_Short_Desitec.png'); ?>`
)

// Marcadores del carrito WooCommerce -> render PHP en el template.
block = block.replace(
  '<!-- @desitec-cart-count -->',
  `<?php echo esc_html(desitec_mega_menu_cart_count()); ?>`
)
block = block.replace(
  '<!-- @desitec-cart-content -->',
  `<?php desitec_mega_menu_cart_content(); ?>`
)

writeFileSync(join(DEST, 'templates', 'menu.php'), block)
console.log('templates/menu.php generado.')

// ---------------------------------------------------------------------------
// 6. Generar desitec-mega-menu.php (orquestación actual + filemtime + guards)
// ---------------------------------------------------------------------------
writeFileSync(
  join(DEST, 'desitec-mega-menu.php'),
  `<?php

/**
 * Plugin Name: Menú Desitec
 * Description: Menú completo de navegación Desitec.
 * Version: ${PLUGIN_VERSION}
 * Author: Saul Guerra
 */

if (!defined('ABSPATH')) {
    exit;
}

define('DESITEC_MEGA_MENU_URL', plugin_dir_url(__FILE__));
define('DESITEC_MEGA_MENU_PATH', plugin_dir_path(__FILE__));

/**
 * Versión de un artefacto compilado: filemtime del archivo (cache-busting
 * automático en cada build). Fallback a la versión del plugin si no existe.
 */
function desitec_mega_menu_asset_version($file)
{
    $path = DESITEC_MEGA_MENU_PATH . $file;

    if (file_exists($path)) {
        return (string) filemtime($path);
    }

    return '${PLUGIN_VERSION}';
}

/**
 * Cargar archivos compilados
 */
function desitec_mega_menu_assets()
{
    if (
        !file_exists(DESITEC_MEGA_MENU_PATH . 'dist/menu.css')
        || !file_exists(DESITEC_MEGA_MENU_PATH . 'dist/menu.js')
    ) {
        return;
    }

    wp_enqueue_style(
        'desitec-mega-menu',
        DESITEC_MEGA_MENU_URL . 'dist/menu.css',
        [],
        desitec_mega_menu_asset_version('dist/menu.css')
    );

    wp_enqueue_script(
        'desitec-mega-menu',
        DESITEC_MEGA_MENU_URL . 'dist/menu.js',
        [],
        desitec_mega_menu_asset_version('dist/menu.js'),
        true
    );

    if (class_exists('WooCommerce')) {
        wp_enqueue_script('wc-cart-fragments');
    }
}

add_action('wp_enqueue_scripts', 'desitec_mega_menu_assets');

/**
 * WP Rocket: impedir que retrase, combine o minifique el JS del menú.
 * El delay de WP Rocket impide que el listener de scroll (estado compacto)
 * se registre al arranque, por lo que la animación del header no se aplica
 * en producción. Si WP Rocket no está activo, los filtros se ignoran.
 */
function desitec_mega_menu_wp_rocket_exclusions($excluded)
{
    $excluded[] = 'plugins/desitec-mega-menu/dist/menu.js';
    return $excluded;
}
add_filter('rocket_delay_js_exclusions', 'desitec_mega_menu_wp_rocket_exclusions');
add_filter('rocket_exclude_js', 'desitec_mega_menu_wp_rocket_exclusions');

/**
 * Aviso en el admin si los artefactos compilados faltan.
 */
function desitec_mega_menu_missing_dist_notice()
{
    if (!current_user_can('manage_options')) {
        return;
    }

    $missing = [];

    foreach (['dist/menu.css', 'dist/menu.js'] as $asset) {
        if (!file_exists(DESITEC_MEGA_MENU_PATH . $asset)) {
            $missing[] = $asset;
        }
    }

    if (empty($missing)) {
        return;
    }

    printf(
        '<div class="notice notice-warning"><p><strong>Menú Desitec:</strong> faltan los archivos compilados (%s). Regenera el plugin desde la fuente del repositorio con <code>npm run build:wp</code>.</p></div>',
        esc_html(implode(', ', $missing))
    );
}

add_action('admin_notices', 'desitec_mega_menu_missing_dist_notice');

/**
 * Carrito WooCommerce dentro del menú (clases propias dt-menu-cart-*).
 * Fallback a estado "vacío" si WooCommerce no está activo.
 */
function desitec_mega_menu_cart_count()
{
    if (!class_exists('WooCommerce') || !function_exists('WC') || !WC()->cart) {
        return 0;
    }

    return WC()->cart->get_cart_contents_count();
}

function desitec_mega_menu_cart_content()
{
    if (!class_exists('WooCommerce')) {
        echo '<p class="woocommerce-mini-cart__empty-message">El carrito de compras no está disponible.</p>';
        return;
    }

    woocommerce_mini_cart();
}

function desitec_mega_menu_cart_link_html()
{
    if (class_exists('WooCommerce') && function_exists('wc_get_cart_url')) {
        $url = wc_get_cart_url();
    } else {
        $url = home_url('/carrito/');
    }

    $count = (int) desitec_mega_menu_cart_count();
    $svg = 'M0 1.5A.5.5 0 0 1 .5 1H2a.5.5 0 0 1 .485.379L2.89 3H14.5a.5.5 0 0 1 .491.592l-1.5 8A.5.5 0 0 1 13 12H4a.5.5 0 0 1-.491-.408L2.01 3.607 1.61 2H.5a.5.5 0 0 1-.5-.5M5 12a2 2 0 1 0 0 4 2 2 0 0 0 0-4m7 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4m-7 1a1 1 0 1 1 0 2 1 1 0 0 1 0-2m7 0a1 1 0 1 1 0 2 1 1 0 0 1 0-2';

    return sprintf(
        '<a class="dt-menu-cart-link dt-menu-icon-btn" href="%s" aria-label="Ver carrito de compras" aria-haspopup="true" aria-expanded="false"><svg width="20" height="20" fill="currentColor" viewBox="0 0 16 16" aria-hidden="true"><path d="%s" /></svg><span class="dt-menu-cart-count" aria-hidden="true">%d</span></a>',
        esc_url($url),
        esc_attr($svg),
        $count
    );
}

function desitec_mega_menu_cart_fragments($fragments)
{
    if (!class_exists('WooCommerce')) {
        return $fragments;
    }

    $fragments['a.dt-menu-cart-link'] = desitec_mega_menu_cart_link_html();

    ob_start();
    woocommerce_mini_cart();
    $mini = ob_get_clean();

    $fragments['div.dt-menu-cart-content'] = '<div class="dt-menu-cart-content">' . $mini . '</div>';

    return $fragments;
}

add_filter('woocommerce_add_to_cart_fragments', 'desitec_mega_menu_cart_fragments');

/**
 * Shortcode
 */
function desitec_mega_menu_shortcode()
{
    static $rendered = false;

    if ($rendered) {
        return '';
    }

    $rendered = true;

    ob_start();

    include DESITEC_MEGA_MENU_PATH . 'templates/menu.php';
    return ob_get_clean();
}

add_shortcode('desitec_menu', 'desitec_mega_menu_shortcode');
`
)
console.log('desitec-mega-menu.php generado.')

// ---------------------------------------------------------------------------
// 7. Verificación
// ---------------------------------------------------------------------------
let checks = 0
checks += ok(join(DEST, 'dist', 'menu.css'))
checks += ok(join(DEST, 'dist', 'menu.js'))
checks += ok(join(DEST, 'templates', 'menu.php'))
checks += ok(join(DEST, 'desitec-mega-menu.php'))
checks += ok(join(DEST, 'package.json'))
checks += ok(join(DEST, 'package-lock.json'))

const template = readFileSync(join(DEST, 'templates', 'menu.php'), 'utf-8')
if (hasActiveDemoRefs(template)) {
  console.log('FAIL  el template contiene refs #demo- activas (fuera de comentario)')
} else {
  console.log('OK    template sin #demo- activos (comentados = ocultos del menú)')
  checks += 1
}

if (/@desitec-cart-(count|content)/.test(template)) {
  console.log('FAIL  quedaron marcadores @desitec-cart- sin reemplazar en el template')
} else {
  console.log('OK    marcadores @desitec-cart- reemplazados en el template')
  checks += 1
}

console.log(`---- ${checks}/8 verificaciones correctas ----`)
if (checks !== 8) {
  process.exit(1)
}

// ---------------------------------------------------------------------------
// 8. (opcional) --zip
// ---------------------------------------------------------------------------
if (ZIP) {
  const stage = join(SOURCE, '.build')
  const wpDir = join(stage, 'desitec-mega-menu')
  const zipPath = join(stage, 'desitec-mega-menu.zip')

  rmSync(wpDir, { recursive: true, force: true })
  cpSync(DEST, wpDir, { recursive: true })

  // Zip slim: eliminar archivos de build que no se usan en producción.
  const slim = [
    'package.json',
    'package-lock.json',
    'vite.config.js',
    'src/app.js',
    'src/main.js',
    'src/style.css',
    'src/fonts',
  ]
  for (const f of slim) {
    rmSync(join(wpDir, f), { recursive: true, force: true })
  }
  console.log(`Zip slim: eliminados ${slim.join(', ')} del plugin empaquetado.`)

  if (process.platform === 'win32') {
    const ps = [
      `$w='${wpDir.replace(/'/g, "''")}'`,
      `$z='${zipPath.replace(/'/g, "''")}'`,
      'if (Test-Path $z) { Remove-Item $z -Force }',
      'Compress-Archive -Path $w -DestinationPath $z -Force',
    ].join('; ')
    run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps])
  } else {
    run('zip', ['-qr', 'desitec-mega-menu.zip', 'desitec-mega-menu'], { cwd: stage })
  }

  rmSync(wpDir, { recursive: true, force: true })
  console.log(`Zip generado: ${zipPath}`)
}

console.log(`Listo: ${DEST}`)

// ---------------------------------------------------------------------------
// Detector de #demo- activos (fuera de <!-- ... -->)
// ---------------------------------------------------------------------------
function hasActiveDemoRefs(text) {
  let inComment = false
  const active = []

  for (const line of text.split('\n')) {
    let j = 0
    while (j < line.length) {
      if (!inComment) {
        const start = line.indexOf('<!--', j)
        const hit = line.indexOf('#demo-', j)
        if (start !== -1 && (hit === -1 || start < hit)) {
          inComment = true
          j = start + 4
        } else if (hit !== -1) {
          active.push(hit)
          j = hit + 6
        } else {
          break
        }
      } else {
        const end = line.indexOf('-->', j)
        if (end === -1) break
        inComment = false
        j = end + 3
      }
    }
  }

  return active.length > 0
}