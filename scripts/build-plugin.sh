#!/usr/bin/env bash
#
# build-plugin.sh
#
# Genera el plugin WordPress "Menú Desitec" (carpeta menuFinal/) a partir de la
# fuente Vite de este repositorio. La orquestación del plugin (enqueue en todo el
# frontend, shortcode [desitec_menu], include del template) se mantiene intacta;
# sólo se regeneran los artefactos y el bootstrap PHP.
#
# Uso:
#   bash scripts/build-plugin.sh            # genera menuFinal/
#   bash scripts/build-plugin.sh --zip      # además genera .build/desitec-mega-menu.zip
#
set -euo pipefail

ZIP=0
for arg in "$@"; do
    if [ "$arg" = "--zip" ]; then
        ZIP=1
    fi
done

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SOURCE="$(cd "${SCRIPT_DIR}/.." && pwd)"

SOURCE_LC="$(printf '%s' "${SOURCE}" | tr '[:upper:]' '[:lower:]')"
case "${SOURCE_LC}" in
    *'/proyectos/desitec/menu') ;;
    *) echo "ERROR: fuente inesperada: ${SOURCE}" >&2; exit 1 ;;
esac

DEST="$(cd "${SOURCE}/.." && pwd)/menuFinal"
DEST_LC="$(printf '%s' "${DEST}" | tr '[:upper:]' '[:lower:]')"
case "${DEST_LC}" in
    *'/proyectos/desitec/menufinal') ;;
    *) echo "ERROR: destino inesperado: ${DEST}" >&2; exit 1 ;;
esac

# ---------------------------------------------------------------------------
# Entorno: detectar node (nativo o node.exe de Windows en WSL)
# ---------------------------------------------------------------------------
NODE=""
if command -v node >/dev/null 2>&1; then
    NODE="node"
elif command -v nodejs >/dev/null 2>&1; then
    NODE="nodejs"
else
    for cand in \
        /mnt/c/Users/*/AppData/Roaming/fnm/aliases/default/node.exe \
        /mnt/c/Program*/nodejs/node.exe; do
        if [ -f "${cand}" ]; then
            NODE="${cand}"
            break
        fi
    done
fi

if [ -z "${NODE}" ] || [ ! -e "${NODE}" ]; then
    echo "ERROR: no se encontró node (ni node.exe de Windows)." >&2
    exit 1
fi

is_windows_node=0
case "${NODE}" in
    *.exe) is_windows_node=1 ;;
esac

command -v python3 >/dev/null 2>&1 || { echo "ERROR: se requiere python3." >&2; exit 1; }

# ---------------------------------------------------------------------------
# 0. Limpiar y recrear el destino (guaraseguro, DEST ya validado)
# ---------------------------------------------------------------------------
rm -rf "${DEST}"
mkdir -p "${DEST}/src" "${DEST}/templates"

# ---------------------------------------------------------------------------
# 1. Copiar fuentes
# ---------------------------------------------------------------------------
cp "${SOURCE}/app.js"            "${DEST}/src/app.js"
cp "${SOURCE}/style.css"         "${DEST}/src/style.css"
cp "${SOURCE}/main.js"           "${DEST}/src/main.js"
mkdir -p "${DEST}/src/assets"
cp "${SOURCE}/src/assets/Logotipo_Short_Desitec.png" "${DEST}/src/assets/Logotipo_Short_Desitec.png"
echo "Fuentes copiadas."

# ---------------------------------------------------------------------------
# 2. package.json + vite.config.js del plugin
# ---------------------------------------------------------------------------
cat > "${DEST}/package.json" <<'JSON'
{
  "name": "menu-desitec-plugin",
  "version": "1.0.3",
  "private": true,
  "type": "module",
  "scripts": {
    "build": "vite build"
  },
  "devDependencies": {
    "vite": "^8.3.0"
  }
}
JSON

cat > "${DEST}/vite.config.js" <<'JS'
import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'

export default defineConfig({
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
JS
echo "package.json y vite.config.js generados."

# ---------------------------------------------------------------------------
# 3. Instalar dependencias (genera node_modules + package-lock.json)
# ---------------------------------------------------------------------------
if [ "${is_windows_node}" = "1" ]; then
    # node.exe de Windows: usar npm-cli.js explícito con --prefix en ruta Windows
    NPM_CLI=""
    for cand in \
        /mnt/c/Users/*/AppData/Roaming/fnm/aliases/default/node_modules/npm/bin/npm-cli.js \
        /mnt/c/Users/*/AppData/Local/fnm_multishells/*/node_modules/npm/bin/npm-cli.js \
        /mnt/c/Program*/nodejs/node_modules/npm/bin/npm-cli.js; do
        if [ -f "${cand}" ]; then
            NPM_CLI="${cand}"
            break
        fi
    done

    if [ -z "${NPM_CLI}" ]; then
        echo "ERROR: no se encontró npm-cli.js (node.exe)." >&2
        exit 1
    fi

    if command -v wslpath >/dev/null 2>&1; then
        NPM_CLI="$(wslpath -w "${NPM_CLI}")"
    else
        echo "ERROR: node.exe requiere wslpath para rutas Windows." >&2
        exit 1
    fi

    WIN_DEST="$(
        cd "${DEST}" && "${NODE}" -p 'process.cwd()'
    )"

    (cd "${SOURCE}" && "${NODE}" "${NPM_CLI}" install --no-audit --no-fund --prefix "${WIN_DEST}")
else
    (cd "${DEST}" && npm install --no-audit --no-fund)
fi
echo "Dependencias instaladas (package-lock.json generado)."

# ---------------------------------------------------------------------------
# 4. Compilar -> dist/menu.css + dist/menu.js
# ---------------------------------------------------------------------------
(cd "${DEST}" && "${NODE}" node_modules/vite/bin/vite.js build)

# Limpiar node_modules del plugin (no forma parte del paquete)
rm -rf "${DEST}/node_modules"
echo "Build completado (dist/menu.css, dist/menu.js)."

# ---------------------------------------------------------------------------
# 5. Generar templates/menu.php a partir del bloque <header> de index.html
# ---------------------------------------------------------------------------
python3 - "${SOURCE}/index.html" "${DEST}/templates/menu.php" <<'PY'
import re
import sys

src, dst = sys.argv[1], sys.argv[2]
html = open(src, encoding='utf-8').read()

m = re.search(r'<header id="desitec-mega-menu".*?</header>', html, re.S)
if not m:
    sys.exit('ERROR: no se encontró el bloque <header id="desitec-mega-menu">')

block = m.group(0)
block = block.replace('<header id="desitec-mega-menu">', '<div id="desitec-mega-menu">', 1)
idx = block.rfind('</header>')
if idx >= 0:
    block = block[:idx] + '</div>' + block[idx + len('</header>'):]

block = block.replace(
    './src/assets/Logotipo_Short_Desitec.png',
    '<?php echo esc_url(DESITEC_MEGA_MENU_URL . \'src/assets/Logotipo_Short_Desitec.png\'); ?>',
)

with open(dst, 'w', encoding='utf-8') as f:
    f.write(block)

print('templates/menu.php generado.')
PY

# ---------------------------------------------------------------------------
# 6. Generar desitec-mega-menu.php (orquestación actual + filemtime + guards)
# ---------------------------------------------------------------------------
cat > "${DEST}/desitec-mega-menu.php" <<'PHP'
<?php

/**
 * Plugin Name: Menú Desitec
 * Description: Menú completo de navegación Desitec.
 * Version: 1.0.3
 * Author: Desite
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

    return '1.0.3';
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
}

add_action('wp_enqueue_scripts', 'desitec_mega_menu_assets');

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
        '<div class="notice notice-warning"><p><strong>Menú Desitec:</strong> faltan los archivos compilados (%s). Ejecuta <code>npm run build</code> en la fuente del plugin.</p></div>',
        esc_html(implode(', ', $missing))
    );
}

add_action('admin_notices', 'desitec_mega_menu_missing_dist_notice');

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
PHP
echo "desitec-mega-menu.php generado."

# ---------------------------------------------------------------------------
# 7. Verificación
# ---------------------------------------------------------------------------
checks=0
for f in \
    "${DEST}/dist/menu.css" \
    "${DEST}/dist/menu.js" \
    "${DEST}/templates/menu.php" \
    "${DEST}/desitec-mega-menu.php" \
    "${DEST}/package.json" \
    "${DEST}/package-lock.json"; do
    if [ -f "${f}" ]; then
        echo "OK   ${f}"
        checks=$((checks + 1))
    else
        echo "FAIL ${f}"
    fi
done

if python3 - "${DEST}/templates/menu.php" <<'PY'
import re
import sys

data = open(sys.argv[1], encoding='utf-8').read()
in_comment = False
active = []

for i, line in enumerate(data.split('\n'), 1):
    rest = line
    j = 0
    while j < len(rest):
        if not in_comment:
            start = rest.find('<!--', j)
            hit = rest.find('#demo-', j)
            if start != -1 and (hit == -1 or start < hit):
                in_comment = True
                j = start + 4
            elif hit != -1:
                active.append(i)
                j = hit + 6
            else:
                break
        else:
            end = rest.find('-->', j)
            if end == -1:
                break
            in_comment = False
            j = end + 3

sys.exit(1 if active else 0)
PY
then
    echo "OK    template sin #demo- activos (comentados = ocultos del menú)"
    checks=$((checks + 1))
else
    echo "FAIL  el template contiene refs #demo- activas (fuera de comentario)"
fi

echo "---- ${checks}/7 verificaciones correctas ----"

# ---------------------------------------------------------------------------
# 8. (opcional) --zip
# ---------------------------------------------------------------------------
if [ "${ZIP}" = "1" ]; then
    STAGE="${SOURCE}/.build"
    rm -rf "${STAGE}/desitec-mega-menu"
    mkdir -p "${STAGE}/desitec-mega-menu"

    cp -r "${DEST}/." "${STAGE}/desitec-mega-menu/"

    (cd "${STAGE}" && rm -f desitec-mega-menu.zip \
        && zip -qr desitec-mega-menu.zip desitec-mega-menu)

    rm -rf "${STAGE}/desitec-mega-menu"
    echo "Zip generado: ${STAGE}/desitec-mega-menu.zip"
fi

echo "Listo: ${DEST}"