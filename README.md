# Menu Desitec

Menú principal de navegación del sitio Desitec: un **menú completo** construido con **Vite**, HTML semántico, **CSS puro aislado** y **JavaScript vanilla**.

La migración eliminó por completo Tailwind CSS: todos los estilos quedan encapsulados dentro del componente, sin colisionar con WordPress, Elementor ni el tema.

## Características

- **CSS 100 % encapsulado** bajo `#desitec-mega-menu` (sin selectores globales; única excepción documentada: `body:has(...)` para el bloqueo de scroll en móvil).
- **Sin Tailwind**: nomenclatura propia `dt-menu-*`, resets base por lista explícita de elementos, sin `:root`, `body`, `html` ni `*` en el CSS.
- **Tokens de color propios** `--dt-surface`, `--dt-content`, `--dt-accent`, `--dt-border`, `--dt-input`, definidos solo dentro del componente, con dark mode automático vía `prefers-color-scheme`.
- **Escritorio**: desplegable por *hover* con columnas posicionadas por `data-menu-column`.
- **Móvil**: navegación por *vistas* (profundidad `data-menu-depth`) con botón "Atrás" y bloqueo del scroll del body.
- **Accesibilidad**: atributos ARIA, *focus trap*, navegación por teclado y `:focus-visible`.
- **Busqueda** incluida (formulario nativo) y URLs reales del catálogo Desitec.
- **Fuentes autocontenidas**: Archivo (OFL) en WOFF2 dentro de `fonts/`, cargadas con `@font-face` y `font-display: swap`. Sin dependencia de Google Fonts ni de un `<head>` externo (funciona igual dentro del plugin WordPress).

## Estructura

```
menu/
├── index.html           # Marcado del menú (origen)
├── main.js              # Entrada de Vite (importa style.css + app.js)
├── app.js               # Lógica del menú (vanilla, sin dependencias)
├── style.css            # Estilos aislados bajo #desitec-mega-menu
├── src/
│   └── assets/          # Imágenes (logo, etc.)
├── fonts/               # Archivo 400/500/600/700 autocontenidas (WOFF2, OFL)
├── vite.config.ts       # Configuración de build
├── package.json
├── package-lock.json
├── scripts/
│   └── build-plugin.mjs   # Workflow: genera el plugin WordPress (desitec-mega-menu/)
└── .gitignore
```

## Requisitos

- Node.js 20+ o superior.

> El workflow `build:wp` funciona igual en **Windows nativo, WSL y Unix** (solo requiere `node` y `npm`). En WSL sin `node` nativo, el script usa automáticamente el `node.exe` de Windows.

## Puesta en marcha

```bash
npm install
npm run dev        # servidor de desarrollo
npm run build      # genera dist/
```

El build emite en `dist/`:

- `menu.css` — estilos compilados.
- `menu.js` — lógica compilada.
- `index.html` y los assets referenciados.

El ítem activo de la primera fila se resalta automáticamente según la URL actual (`aria-current="page"`).

## Plugin WordPress (`desitec-mega-menu/`)

```bash
npm run build:wp           # genera el plugin WordPress en ../desitec-mega-menu/
npm run build:zip          # además empaqueta .build/desitec-mega-menu.zip
```

> `npm run build:wp -- --zip` dispara `Unknown cli flag` según cómo npm/PowerShell pasa argumentos; por eso el zip tiene su propia tarea `build:zip`. Internamente el script sigue aceptando el flag directo: `node scripts/build-plugin.mjs --zip`.

`npm run build:wp` ejecuta `scripts/build-plugin.mjs`, que genera la carpeta `desitec-mega-menu/`, un plugin WordPress listo con esta estructura:

```
desitec-mega-menu/
├── desitec-mega-menu.php   # Bootstrap: enqueue de assets + shortcode [desitec_menu]
├── templates/menu.php      # Marcado del menú extraído de index.html
├── dist/                   # menu.css + menu.js (build de Vite)
├── src/                    # fuentes del menú + logo
├── package.json
├── package-lock.json
└── vite.config.js
```

- **Orquestación intacta**: los assets se encolan en todo el frontend y el menú se renderiza vía shortcode `[desitec_menu]`.
- **Cache-busting automático**: la versión de los assets usa `filemtime()` de `dist/`; cada build invalida la caché sin editar el PHP.
- **Guardias**: si `dist/` falta, no se encolan assets y se muestra un aviso en el admin; el shortcode evita renders duplicados.
- El template hereda las referencias `#demo-*` ya comentadas en la fuente (ocultas del menú).
- `build:zip` empaqueta `.build/desitec-mega-menu.zip` en versión **slim** (solo runtime: `desitec-mega-menu.php`, `templates/menu.php`, `dist/` y `src/assets/` logo; sin `package.json`, `vite.config.js`, `src/*.js` ni `style.css`).
- **Carrito WooCommerce**: si WooCommerce está activo, el icono del carrito muestra el contador real y el mini-carrito servido (`woocommerce_mini_cart()`); se enqueue `wc-cart-fragments` y se registran fragmentos propios (`a.dt-menu-cart-link`, `div.dt-menu-cart-content`) sin tocar los del tema. Sin WooCommerce el carrito cae a estado vacío.

## Versiones

Versión actual del plugin: **2.0.3**

- `scripts/build-plugin.mjs` (`PLUGIN_VERSION`) es la **fuente canónica** de la versión: de ahí salen el header `Version:` del PHP generado y el fallback de `desitec_mega_menu_asset_version()`.
- `package.json` y `package-lock.json` deben mantenerse sincronizados con `PLUGIN_VERSION`.
- El build de Vite no inyecta versión en los assets: el cache-busting usa `filemtime()` de `dist/`.

### Changelog

#### 2.0.3

- Agrega la categoría **Sistema Amerex para cocina** al submenú **Tienda → Agentes extintores**.
- Corrige etiquetas del catálogo para que coincidan con los nombres reales del sitio: **Arneses**, **Materiales para tierra física**, **Torres y mástiles**, **Herramientas y accesorios**, **Módulos y accesorios**, **Emergencia y primeros auxilios**, **Cámaras fisheye** y **Sistema de control de acceso**.
- Sincroniza `package.json`, `package-lock.json` y `PLUGIN_VERSION` en `2.0.3`.

#### 2.0.2

- Agrega la categoría **Jacks y plugs de red** al submenú **Tienda → Telecomunicaciones → Cableado estructurado**.
- Sincroniza `package.json`, `package-lock.json` y `PLUGIN_VERSION` en `2.0.2`.

#### 2.0.1

- Búsqueda compacta en escritorio.
- Corrección de enlaces del catálogo (sensores de flama y fundas para extintores).
- Mejoras de accesibilidad: *focus trap*, `aria-current` dinámico y estilos móviles.
- Ajuste de la posición *sticky* del menú con la barra de administración de WordPress.

#### 2.0.0

- Migración a Vite + CSS puro encapsulado bajo `#desitec-mega-menu` (sin Tailwind).
- Integración con WooCommerce: contador y mini-carrito.
- Plugin WordPress `desitec-mega-menu/`: shortcode `[desitec_menu]`, cache-busting por `filemtime()` y build *slim* para `build:zip`.

## Notas de migración

- Nomenclatura de clases con prefijo `dt-menu-*` (estados: `is-open` / `is-hidden`).
- Única excepción global en el CSS: `body:has(#desitec-mega-menu[data-mobile-open="true"])` para el bloqueo de scroll en móvil (documentada en `style.css`).
- Se eliminaron las dependencias `tailwindcss` y `@tailwindcss/vite`; Vite queda como único build tool.
- `scripts/build-plugin.mjs` es la fuente canónica de regeneración del plugin `desitec-mega-menu/` (no se edita a mano).

## Licencia

[MIT](./LICENSE)
