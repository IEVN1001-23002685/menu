(() => {
    "use strict";

    const header = document.getElementById("desitec-mega-menu");
    const region = document.getElementById("menu-region");
    const links = document.getElementById("nav-links");
    const mobileToggle = document.getElementById("mobile-toggle");
    const mobileClose = document.getElementById("mobile-close");
    const mobileBack = document.getElementById("mobile-back");
    const menuLive = document.getElementById("menu-live");
    const hamburgerIcon = mobileToggle?.querySelector(".dt-menu-hamburger");
    const closeIcon = mobileToggle?.querySelector(".dt-menu-close");

    if (!header || !region || !links || !mobileToggle) return;

    // Evita inicializar dos veces el mismo menú.
    if (region.dataset.initialized === "true") return;
    region.dataset.initialized = "true";

    const desktop = window.matchMedia("(min-width: 1024px)");
    const mouse = window.matchMedia("(hover: hover) and (pointer: fine)");

    const toggles = [...region.querySelectorAll("[data-menu-toggle]")];
    const rows = [...region.querySelectorAll("[data-menu-row]")];
    const targets = new Map();

    for (const button of toggles) {
        const target = document.getElementById(button.getAttribute("aria-controls"));

        if (!target) continue;

        targets.set(button, target);
        target.hidden = true;
        button.setAttribute("aria-expanded", "false");
    }

    // 0 = Servicios/Tienda.
    // 1 = categoría de la primera columna.
    // 2 = categoría de la segunda columna.
    const active = [null, null, null];

    let closeTimer;
    let switchTimer;
    let openedByHover = null;
    let keyboardMode = false;
    let mobileDepth = 0;

    const levelOf = (button) => Number(button.dataset.level);

    const buttonIn = (row) =>
        row.querySelector(
            ":scope > [data-menu-toggle], :scope > .dt-menu-branch--top > [data-menu-toggle]"
        );

    const clearSwitch = () => window.clearTimeout(switchTimer);
    const clearClose = () => window.clearTimeout(closeTimer);

    const canHover = (event) =>
        desktop.matches &&
        mouse.matches &&
        event.pointerType === "mouse";

    function firstFocusable(element) {
        return element?.querySelector(
            "a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex='-1'])"
        );
    }

    function focusFirst(button) {
        firstFocusable(targets.get(button))?.focus();
    }

    /**
     * Oculta el nivel solicitado y todos los niveles posteriores.
     * Esta función sigue siendo la base del comportamiento de escritorio
     * y también permite regresar niveles en móvil.
     */
    function closeFrom(level) {
        const fallback = active[level];

        const focusWillBeHidden = active.slice(level).some(
            (button) =>
                button &&
                targets.get(button)?.contains(document.activeElement)
        );

        if (focusWillBeHidden && desktop.matches) {
            fallback?.focus({ preventScroll: true });
        }

        for (let index = active.length - 1; index >= level; index--) {
            const button = active[index];

            if (!button) continue;

            const target = targets.get(button);
            if (target) target.hidden = true;

            button.setAttribute("aria-expanded", "false");

            button
                .closest("[data-menu-row]")
                ?.removeAttribute("aria-current");

            active[index] = null;

            if (openedByHover === button) {
                openedByHover = null;
            }
        }

        if (menuLive && level === 0) {
            menuLive.textContent = "";
        }
    }

    /**
     * Abre el panel asociado sin decidir cómo se presenta.
     * Desktop lo muestra como columna; móvil lo usa como la siguiente vista.
     */
    function open(button, fromHover = false) {
        clearClose();

        const level = levelOf(button);

        if (active[level] === button) return;

        closeFrom(level);

        active[level] = button;
        targets.get(button).hidden = false;
        button.setAttribute("aria-expanded", "true");

        button
            .closest("[data-menu-row]")
            ?.setAttribute("aria-current", "true");

        if (menuLive) {
            const label = button.getAttribute("aria-label") || button.textContent;
            menuLive.textContent = label.trim() + " abierto";
        }

        openedByHover = fromHover ? button : null;
    }

    function closeMenus() {
        clearClose();
        clearSwitch();
        closeFrom(0);
        setMobileDepth(0, false);
    }

    /**
     * Controla la vista móvil actual.
     * 0 = navegación principal.
     * 1 = primera columna de Servicios/Tienda.
     * 2 = segunda columna de la rama seleccionada.
     * 3 = tercera columna de la rama seleccionada.
     */
    function setMobileDepth(depth, moveFocus = true) {
        mobileDepth = Math.max(0, Math.min(3, depth));
        region.dataset.mobileDepth = String(mobileDepth);

        if (mobileBack) {
            mobileBack.hidden = mobileDepth === 0;
        }

        if (!moveFocus || desktop.matches) return;

        window.requestAnimationFrame(() => {
            let focusTarget = null;

            if (mobileDepth === 0) {
                focusTarget = firstFocusable(links);
            } else {
                const owner = active[mobileDepth - 1];
                focusTarget = owner ? firstFocusable(targets.get(owner)) : null;
            }

            focusTarget?.focus({ preventScroll: true });
        });
    }

    function trapFocus(event) {
        if (event.key !== "Tab") return;
        const focusable = [...header.querySelectorAll(
            'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )].filter((el) => el.getClientRects().length > 0);
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
        }
    }

    function setMobile(open) {
        if (
            !open &&
            !desktop.matches &&
            region.contains(document.activeElement)
        ) {
            mobileToggle.focus({ preventScroll: true });
        }

        header.dataset.mobileOpen = String(open);

        links.classList.toggle("is-open", open);

        mobileToggle.setAttribute("aria-expanded", String(open));
        mobileToggle.setAttribute(
            "aria-label",
            open ? "Cerrar navegación" : "Abrir navegación"
        );

        if (mobileClose) {
            mobileClose.classList.toggle("is-open", open);
        }

        // Se conserva para escritorio/casos donde el CSS no sustituya el botón.
        if (hamburgerIcon && closeIcon) {
            hamburgerIcon.classList.toggle("is-hidden", open);
            closeIcon.classList.toggle("is-hidden", !open);
        }

        if (open) {
            document.addEventListener("keydown", trapFocus);
        } else {
            document.removeEventListener("keydown", trapFocus);
            closeFrom(0);
            setMobileDepth(0, false);
        }
    }

    /**
     * En móvil, entrar a una rama sustituye la vista actual en vez de
     * desplegarla debajo. En escritorio no interviene.
     */
    function enterMobileView(button) {
        if (desktop.matches) return;

        const level = levelOf(button);
        open(button);
        setMobileDepth(level + 1);
    }

    function backMobileView() {
        if (desktop.matches || mobileDepth === 0) return;

        const levelToClose = mobileDepth - 1;
        const owner = active[levelToClose];

        closeFrom(levelToClose);
        setMobileDepth(levelToClose, false);

        window.requestAnimationFrame(() => {
            // El disparador del nivel que acabamos de abandonar vuelve a
            // ser visible en la vista anterior (o en la raíz si es 0).
            owner?.focus({ preventScroll: true });
        });
    }

    // Hover progresivo exclusivo de escritorio.
    for (const row of rows) {
        row.addEventListener("pointerenter", (event) => {
            if (!canHover(event)) return;

            keyboardMode = false;
            clearClose();
            clearSwitch();

            const level = Number(row.dataset.menuRow);
            const button = buttonIn(row);

            if (button && active[level] === button) return;

            switchTimer = window.setTimeout(() => {
                if (button) {
                    open(button, true);
                } else {
                    closeFrom(level);
                }
            }, active[level] ? 100 : 0);
        });

        row.addEventListener("pointerleave", clearSwitch);
    }

    /**
     * Botones de Servicios/Tienda y chevrons internos.
     */
    for (const button of toggles) {
        button.addEventListener("click", (event) => {
            clearSwitch();
            clearClose();

            if (!desktop.matches) {
                event.preventDefault();
                enterMobileView(button);
                return;
            }

            const level = levelOf(button);
            const alreadyOpen = active[level] === button;

            const firstClickAfterHover =
                event.detail > 0 &&
                openedByHover === button;

            if (alreadyOpen && !firstClickAfterHover) {
                closeFrom(level);
            } else {
                open(button);
            }

            openedByHover = null;
        });
    }

    /**
     * Los enlaces siempre conservan su navegación normal, incluso cuando
     * pertenecen a una categoría que tiene hijos. Abrir una siguiente vista
     * queda reservado exclusivamente al botón [data-menu-toggle].
     */
    region.addEventListener("click", (event) => {
        const anchor = event.target.closest("a[href]");
        if (!anchor) return;

        // No se usa preventDefault: el enlace navega a su propia URL.
        closeMenus();
        setMobile(false);
    });

    /**
     * El cierre por abandonar el área completa sigue siendo solo de escritorio.
     */
    region.addEventListener("pointerenter", clearClose);

    region.addEventListener("pointerleave", () => {
        if (!desktop.matches || !mouse.matches) return;

        clearSwitch();

        closeTimer = window.setTimeout(() => {
            if (!keyboardMode) {
                closeMenus();
            }
        }, 220);
    });

    mobileToggle.addEventListener("click", () => {
        const openMenu =
            mobileToggle.getAttribute("aria-expanded") !== "true";

        closeMenus();
        setMobile(openMenu);

        if (openMenu) {
            setMobileDepth(0);
        }
    });

    if (mobileClose) {
        mobileClose.addEventListener("click", () => {
            closeMenus();
            setMobile(false);
            mobileToggle.focus({ preventScroll: true });
        });
    }

    if (mobileBack) {
        mobileBack.addEventListener("click", backMobileView);
    }

    document.addEventListener("pointerdown", (event) => {
        keyboardMode = false;

        if (!header.contains(event.target)) {
            closeMenus();
            setCartOpen(false);
            setMobile(false);
        }
    });

    region.addEventListener("focusout", () => {
        window.setTimeout(() => {
            if (
                desktop.matches &&
                !region.contains(document.activeElement)
            ) {
                closeMenus();
            }
        }, 0);
    });

    /**
     * Escape en móvil retrocede una vista; desde la raíz cierra el menú.
     * En escritorio conserva el retroceso por niveles anterior.
     */
    document.addEventListener("keydown", (event) => {
        if (["Escape", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Tab"].includes(event.key)) {
            keyboardMode = true;
        }

        if (event.key !== "Escape") return;

        if (cart?.dataset.cartOpen === "true") {
            event.preventDefault();
            setCartOpen(false);
        }

        if (!desktop.matches) {
            if (mobileToggle.getAttribute("aria-expanded") !== "true") return;

            event.preventDefault();

            if (mobileDepth > 0) {
                backMobileView();
            } else {
                setMobile(false);
                mobileToggle.focus({ preventScroll: true });
            }
            return;
        }

        const level = [2, 1, 0].find((index) => active[index]);

        if (level !== undefined) {
            event.preventDefault();
            clearSwitch();
            clearClose();

            const button = active[level];

            closeFrom(level);
            button.focus({ preventScroll: true });
        }
    });

    /**
     * Navegación con flechas se conserva únicamente para escritorio.
     */
    region.addEventListener("keydown", (event) => {
        if (!desktop.matches) return;

        const row = event.target.closest("[data-menu-row]");
        if (!row) return;

        const button = buttonIn(row);

        const enterColumn =
            event.key === "ArrowRight" ||
            (
                event.key === "ArrowDown" &&
                button?.dataset.level === "0"
            );

        if (button && enterColumn) {
            event.preventDefault();
            clearSwitch();

            open(button);
            focusFirst(button);
        } else if (event.key === "ArrowLeft") {
            const column = event.target.closest("[data-menu-column]");
            if (!column) return;

            const level = Number(column.dataset.menuColumn) - 1;
            const owner = active[level];
            if (!owner) return;

            event.preventDefault();
            clearSwitch();

            closeFrom(level);
            owner.focus({ preventScroll: true });
        }
    });

    /**
     * Restablece el estado al cruzar el breakpoint móvil/escritorio.
     */
    desktop.addEventListener("change", () => {
        const focus = document.activeElement;

        const returnToMobile =
            !desktop.matches &&
            region.contains(focus);

        const returnToDesktop =
            desktop.matches &&
            focus === mobileToggle;

        closeMenus();
        setMobile(false);
        applyCompact();

        if (returnToMobile) {
            mobileToggle.focus({ preventScroll: true });
        } else if (returnToDesktop) {
            links
                .querySelector("a[href], button")
                ?.focus();
        }
    });

    /**
     * Compactación del header en escritorio: al superar el umbral de scroll
     * (COMPACT_SCROLL_OFFSET = 80) el nav pasa de max(20vh, 11.25rem) a
     * max(10vh, 5.75rem), se oculta el input de búsqueda y #menu-region se
     * reacomoda a top: 1.5rem. Al volver arriba (scrollY = 0) se restaura.
     * Solo aplica en >= 1024px; en móvil no interviene.
     */
    const COMPACT_SCROLL_OFFSET = 80;

    // ─── Búsqueda en estado compacto ───
    const searchInput = header.querySelector(".dt-menu-search-input");
    const searchButton = header.querySelector(".dt-menu-search button[type='submit']");

    const isSearching = () =>
        document.activeElement === searchInput ||
        (searchInput && searchInput.value.trim() !== "");

    const applyCompact = () => {
        if (isSearching()) return; // no compactar mientras no se termine de buscar
        const wasCompact = header.dataset.compact === "true";
        const scrolled = wasCompact
            ? window.scrollY > 0
            : window.scrollY > COMPACT_SCROLL_OFFSET;

        const compact =
            desktop.matches &&
            header.dataset.mobileOpen !== "true" &&
            scrolled;

        if (wasCompact !== compact) {
            header.dataset.compact = String(compact);
        }
    };

    applyCompact();
    document.addEventListener("scroll", applyCompact, { passive: true });

    if (searchButton && searchInput) {
        searchButton.addEventListener("click", (event) => {
            // En compacto la lupa devuelve la navegación a su primera posición.
            if (desktop.matches && header.dataset.compact === "true") {
                event.preventDefault();
                header.dataset.compact = "false";
                window.requestAnimationFrame(() => searchInput.focus());
                return;
            }
            // Con la barra visible evita navegar a /?s= con la búsqueda vacía.
            if (searchInput.value.trim() === "") {
                event.preventDefault();
                searchInput.focus();
            }
        });
        searchInput.addEventListener("blur", () => {
            if (searchInput.value.trim() === "") applyCompact();
        });
    }

    // Estado inicial explícito.
    header.dataset.mobileOpen = "false";
    region.dataset.mobileDepth = "0";
    if (mobileBack) mobileBack.hidden = true;

    // ─── aria-current="page" dinámico según URL ───
    const stripSlash = (path) => (path.length > 1 ? path.replace(/\/+$/, "") : path);
    const currentPath = stripSlash(new URL(location.href).pathname);

    for (const anchor of document.querySelectorAll("#nav-links > li[data-menu-row='0'] a.dt-menu-link")) {
        const linkPath = stripSlash(new URL(anchor.href).pathname);
        if (linkPath === "/") continue;
        if (currentPath === linkPath || currentPath.startsWith(linkPath + "/")) {
            anchor.setAttribute("aria-current", "page");
        }
    }

    // ─── Carrito: toggle en móvil ───
    const cart = header.querySelector(".dt-menu-cart");
    const setCartOpen = (open) => {
        if (!cart) return;
        cart.dataset.cartOpen = String(open);
        cart.querySelector(".dt-menu-cart-link")?.setAttribute("aria-expanded", String(open));
    };

    if (cart) {
        cart.addEventListener("click", (event) => {
            if (!event.target.closest(".dt-menu-cart-link")) return;
            if (desktop.matches) return;
            event.preventDefault();
            setCartOpen(cart.dataset.cartOpen !== "true");
        });

        const count = cart.querySelector(".dt-menu-cart-count");
        if (count && count.textContent.trim() === "") {
            count.textContent = "0";
        }

        const content = cart.querySelector(".dt-menu-cart-content");
        if (content && content.textContent.trim() === "") {
            content.textContent = "No hay productos en el carrito.";
        }
    }
})();
