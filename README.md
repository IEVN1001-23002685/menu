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

## Estructura

```
menu/
├── index.html           # Marcado del menú (origen)
├── main.js              # Entrada de Vite (importa style.css + app.js)
├── app.js               # Lógica del menú (vanilla, sin dependencias)
├── style.css            # Estilos aislados bajo #desitec-mega-menu
├── src/
│   └── assets/          # Imágenes (logo, etc.)
├── public/              # Favicon y sprites (entorno de desarrollo)
├── vite.config.ts       # Configuración de build
├── package.json
├── package-lock.json
└── .gitignore
```

## Requisitos

- Node.js 20+ o superior.

> En WSL sin `node` nativo, usa el `node.exe` de Windows y ejecuta Vite directo:
> `node.exe node_modules/vite/bin/vite.js build`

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

## Notas de migración

- Nomenclatura de clases con prefijo `dt-menu-*` (estados: `is-open` / `is-hidden`).
- Única excepción global en el CSS: `body:has(#desitec-mega-menu[data-mobile-open="true"])` para el bloqueo de scroll en móvil (documentada en `style.css`).
- Se eliminaron las dependencias `tailwindcss` y `@tailwindcss/vite`; Vite queda como único build tool.

## Licencia

[MIT](./LICENSE)