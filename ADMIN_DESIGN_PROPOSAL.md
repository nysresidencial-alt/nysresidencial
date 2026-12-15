# Propuesta de Modernización y Sistema de Diseño Administrativo (`/admin`)

> **Documento de Fase 0 (`/impeccable shape` + `UI/UX Pro Max`) — Solo diseño y planificación.**
> - Este documento define la **propuesta futura** para el panel administrativo interno (`/admin`) y su módulo piloto **Propiedades y Arriendos (`/admin/arriendos`)**.
> - El archivo `DESIGN.md` permanece intacto como línea base del estado original (*as-is*).
> - Respeta al 100% las restricciones vinculantes de `PRODUCT.md`: alcance exclusivo `/admin`, protección total del sitio público (`/`) y Oficina Virtual (`/oficina-virtual`), preservación íntegra de funcionalidades, lógica de negocio, cálculos financieros, PDFs, Supabase, Prisma y permisos.
> - **No se ha implementado ningún cambio de código todavía.** Requiere aprobación explícita antes de iniciar la Fase 1.

---

## 1. Dirección Visual Propuesta

**Concepto director (*Creative North Star*): "La Consola Fiduciaria"**
Una superficie operativa de precisión quirúrgica concebida para jornadas prolongadas de administración inmobiliaria y contabilidad multi-sociedad: sobria, rápida, escaneable y sin ruido decorativo, donde la identidad **Magenta NyS (`#CE1156`)** actúa como señal ejecutiva de marca y foco —nunca como adorno saturado— sobre superficies neutras limpias en modo claro y carbón profundo estilo Vercel en modo oscuro.

### Síntesis de Referencias Aplicadas a NyS
| Referencia | Qué adoptamos en `/admin` | Qué evitamos (antipatrones) |
|---|---|---|
| **Linear** | Navegación lateral silenciosa de 1px, jerarquía de texto limpia, densidad controlada y atajos de teclado no intrusivos (`/` buscar, `Esc` cerrar, `Alt+←/→` navegar). | Micro-texto `<11px` ilegible o chrome demasiado tenue que pierda contraste AA. |
| **Stripe** | Claridad financiera absoluta (`tabular-nums`, alineación derecha rigurosa), badges semánticos de estado con punto + texto, formularios estructurados y paneles de detalle con metadatos limpios. | Exceso de gradientes de marketing o tarjetas sobredimensionadas que desperdicien ancho. |
| **Attio** | Tablas administrativas de alto rendimiento, barra de filtros componible con chips activos y limpieza en 1 clic, encabezados fijos y columnas congeladas. | Ocultar acciones clave solo bajo hover inaccesible por teclado. |
| **Ramp** | Eficiencia administrativa orientada a reducir clics: KPIs compactos accionables, acciones claras por jerarquía (1 primario, 1–2 secundarios, resto en menú) y flujos continuos de revisión (`Guardar y Siguiente`). | Sobrecargar cada fila con múltiples botones competidores. |
| **Vercel** | Modo oscuro neutro (carbón `#0A0A0C` / `#111114` / `#18181B` con bordes nítidos de 1px y texto `#F4F4F5`) sin tintes azulados cansadores, con contraste elevado para texto y acentos. | Usar el mismo magenta oscuro `#CE1156` como texto directo sobre fondos oscuros (`2.67:1`). |
| **Notion** | Personalización intuitiva de vistas y columnas: presets operativos (`Ejecutiva`, `Recaudación`, `Auditoría`, `Completa`), selector de densidad (`Compacta` / `Cómoda`) y persistencia de preferencias. | Esconder funciones críticas detrás de menús de tres puntos poco descubribles. |

**Principio de modo `Operate` (Impeccable) + `Minimalism & Swiss Style` / `Data-Dense Dashboard` (UI/UX Pro Max):**
La herramienta desaparece para dejar pasar la tarea. Familiaridad ganada, cero decoración gratuita, bordes nítidos sobre superficies tonales en capas y consistencia absoluta entre pantallas.

---

## 2. Sistema de Diseño Administrativo (`.admin-shell`)

### 2.1 Radios, Bordes, Sombras y Espaciados
A diferencia del `globals.css` actual (`--radius: 0.1rem`), `.admin-shell` define su propia geometría técnica sin alterar el sitio público:

| Categoría | Token propuesto | Valor | Uso exacto en `/admin` |
|---|---|---|---|
| **Radios** | `--adm-radius-xs` | `4px` | Checkboxes, etiquetas de código/ROL, indicadores internos |
| | `--adm-radius-sm` | `6px` | Badges de estado, chips de filtro, ítems de menú/sidebar, botones compactos |
| | `--adm-radius-md` | `8px` | Botones estándar, inputs, selects, buscador, controles segmentados |
| | `--adm-radius-lg` | `12px` | Tarjetas de contenido, contenedor de tabla, popovers, diálogos y Drawers |
| | `--adm-radius-full` | `9999px` | Solo avatares de iniciales, puntos indicadores (`status dot`) y barras de progreso |
| **Bordes** | `--adm-border-subtle` | `1px solid` | Divisores de filas de tabla, separadores internos y grupos del sidebar |
| | `--adm-border-default` | `1px solid` | Contorno de tarjetas, contenedores de tabla, barra lateral y topbar |
| | `--adm-border-control` | `1px solid` | Contorno de inputs, selects y checkboxes (contrastado ≥ `3:1` WCAG SC 1.4.11) |
| **Sombras** | `--adm-shadow-none` | `none` | Tarjetas base y tablas (separación por tono de superficie + borde 1px) |
| | `--adm-shadow-sm` | `0 1px 2px rgb(0 0 0 / 0.05)` | Botones secundarios, segmento activo, KPIs |
| | `--adm-shadow-md` | `0 8px 24px -4px rgb(0 0 0 / 0.12)` | Popovers, menús desplegables y toasts |
| | `--adm-shadow-drawer` | `-12px 0 32px -8px rgb(0 0 0 / 0.18)` | Panel lateral (Drawer) y `AdminConfirmDialog` |
| **Espaciado** | Escala base `4px` | `4 / 8 / 12 / 16 / 20 / 24px` | Padding único de `<main>`: `16px` móvil, `20px` tablet, `24px` escritorio (eliminando el doble padding) |

### 2.2 Botones (Principales, Secundarios, Destructivos y Fantasma)
Construidos sobre `@base-ui/react/button` + `cva` en `src/components/admin/ui/AdminButton.tsx` (sin tocar `src/components/ui/button.tsx`):
- **Primario (`primary`):** fondo `--adm-brand` (`#CE1156`), texto `#FFFFFF`, hover `#B00E49`, altura `36px` (`h-9`), padding `0 14px`, radio `8px`, peso `600`, `13px`. **Regla:** máximo 1 CTA primario por barra/contexto (ej. `+ Crear propiedad`, `Guardar y Siguiente`).
- **Secundario (`secondary`):** fondo `--adm-surface`, borde `--adm-border-control`, texto `--adm-ink`, hover `--adm-surface-hover`, altura `36px`, radio `8px`. Para acciones frecuentes (`Descargar Excel`, `Columnas`, `Acciones`, `Cancelar`).
- **Destructivo (`destructive`):** en acciones inline de fila usa variante sutil (`destructive-ghost`: texto `--adm-danger-ink`, hover `--adm-danger-bg`); en confirmación irreversible usa sólido (`#DC2626` + texto `#FFFFFF`, `4.83:1`).
- **Fantasma / Icono (`ghost` / `icon`):** tamaño mínimo `32×32px` en escritorio y `36×36px` en táctil (`≥ 24×24px` WCAG 2.2 SC 2.5.8), siempre con `aria-label` y tooltip accesible en `:hover` y `:focus-visible`.
- **Estados obligatorios:** `default`, `hover`, `active`, `focus-visible` (anillo sólido `2px` con `offset 2px`), `disabled` (`opacity-50`, `cursor-not-allowed`) y `loading` (`aria-busy="true"` + spinner inline sin cambiar ancho).

### 2.3 Tablas Administrativas y Modos de Densidad
- **Contenedor único compartido (`AdminDataTable`):** cabecera fija (`sticky top-0 z-20`), fondo `--adm-surface-subtle`, borde inferior `1px`, texto `11px` uppercase `font-semibold tracking-[0.04em]` (contraste ≥ `6.9:1`).
- **Columnas congeladas (en `Vista Matriz` y opcional en `Vista Propiedades`):** `Inmueble / Unidad` fija a la izquierda (`sticky left-0 z-10` con borde derecho sutil y sombra dinámica cuando hay scroll horizontal) y `Acciones` fija a la derecha (`sticky right-0 z-10`).
- **Dos modos de densidad persistidos en `localStorage` (`nys-admin-table-density`):**
  - **Compacta (recomendada para auditoría/contabilidad masiva):** altura de fila `40px` (`py-2 px-3`), texto principal `12.5px` / secundario `11.5px`. Permite ver ~16–18 propiedades simultáneamente en 1080p.
  - **Cómoda (revisión general):** altura de fila `52px` (`py-3 px-4`), texto principal `13px` / secundario `12px`.
- **Cifras monetarias y códigos:** 100% alineados a la derecha con `font-variant-numeric: tabular-nums` y `whitespace-nowrap`. RUT y ROL en fuente monoespaciada `12px`.
- **Interacción accesible de filas:** en lugar de `<tr onClick>` inaccesible, el nombre de la propiedad es un `<button>` semántico principal enfocable con teclado (con soporte opcional de clic en celda no interactiva sin capturar clics de checkboxes, selects o botones).

### 2.4 Filtros, Buscadores y Selectores
- **Jerarquía de 2 niveles (reduciendo de 14 controles dispersos a 2 franjas ordenadas):**
  1. **Franja principal (siempre visible, `1` sola línea en escritorio):** Buscador amplio con placeholder descriptivo (`"Buscar por edificio, unidad, arrendatario, RUT, ROL, teléfono o correo..."`), atajo `/` visible, botón `X` de limpieza rápida + botón `Filtros (N)` + switch segmentado `Vista Propiedades | Vista Matriz` + selector de densidad + `Columnas / Presets`.
  2. **Franja secundaria (filtros en cascada + auditoría):** los 5 `<select>` dependientes (`Empresa`, `Edificio`, `Tipo`, `Estado Propiedad`, `Estado Pago`) con etiquetas asociadas (`htmlFor`/`id`) + pills de `Auditoría Física` + barra de progreso compacta.
- **Chips de filtros activos + `"Limpiar filtros"`:** aparece automáticamente debajo cuando hay ≥1 filtro aplicado y como botón de recuperación en el estado vacío.
- **Conservación de estado:** cambiar entre `Vista Propiedades` y `Vista Matriz`, o abrir y cerrar el Drawer lateral, preserva intactos búsqueda, filtros, página actual, posición de scroll y preferencias de columnas/densidad.

### 2.5 Indicadores Compactos (KPIs)
- **Franja de 4 tarjetas KPI compactas (altura ~`68px`, `grid-cols-2 lg:grid-cols-4`, `gap-3`):**
  1. **Cartera Activa** (total + distribución ocupadas/disponibles)
  2. **Canon Mensual Vigente** (cifra CLP en `tabular-nums`, sin alterar la fórmula actual `stats.totalMonthlyIncome`)
  3. **Auditoría Física** (`X / Y` + porcentaje + barra lineal `4px`, clicable para filtrar `Pendientes`)
  4. **Calidad de Fichas / Alertas** (resumen informativo de estado actual, listo para activar filtros rápidos solo si se autoriza en Fase 4)

### 2.6 Formularios, Notificaciones y Mensajes de Error
- **Estructura de campo (`AdminFormField`):** `<label htmlFor>` siempre arriba (`12px font-medium --adm-ink-secondary`), input `h-9` (`36px`) con borde contrastado `≥ 3:1`, ayuda contextual opcional abajo (`11.5px`) y error inline (`aria-describedby` + `aria-invalid="true"`).
- **Resumen de errores enfocable (UI/UX Pro Max UX #109):** al fallar validación en submit, un banner con `role="alert"` fijo sobre el footer del Drawer lista los campos faltantes con enlace directo que cambia a la pestaña correcta y enfoca el campo.
- **Notificaciones (`AdminToaster`):** toasts flotantes `bottom-right` (`z-[70]`, siempre visibles sobre Drawers/modales), `role="status"` / `aria-live="polite"` (o `assertive` en error), botón de cierre manual y pausa del temporizador al pasar el mouse o enfocar.

### 2.7 Paneles Laterales (Drawer) y Ventanas Modales
- **Panel Lateral Amplio (`AdminDrawer`, propuesta principal para ficha de propiedad/contrato):**
  - Ancho adaptable: `w-[70vw] min-w-[720px] max-w-[1040px]` en escritorio (`≥1280px`), `w-[82vw]` en `1024–1279px`, y pantalla completa `w-full` en `<1024px`.
  - Mantiene visible a la izquierda el 25–35% del listado de propiedades con la fila activa resaltada (`--adm-brand-tint` + borde izquierdo `#CE1156`), permitiendo saber exactamente qué unidad se está revisando durante el flujo `Guardar y Siguiente`.
  - Estructura en 3 zonas rígidas (`flex-col h-dvh`):
    1. **Header fijo (`shrink-0`):** título `Edificio N° Unidad`, badges de estado, switch `Modo Lectura / Modo Edición`, contador de auditoría (`12 de 84`) con botones `← Anterior` / `Siguiente →`, indicador `Cambios sin guardar` (si `isDirty`) y botón `Cerrar (Esc)`.
    2. **Cuerpo scrollable (`flex-1 overflow-y-auto`):** pestañas claras (`1. Inmueble y Administración`, `2. Arrendatario y Contactos`, `3. Valores y Condiciones`, `4. Órdenes de Trabajo (N)`) con acordeones en bloques opcionales de Tab 2 y 3 sub-tarjetas ordenadas en Tab 3.
    3. **Footer fijo (`shrink-0 border-t`):** siempre accesible sin scrollear (`Cancelar` / `Guardar Cambios` / `Guardar y Siguiente` en edición; `Cerrar` / `Editar ficha` en lectura).
- **Confirmaciones críticas (`AdminConfirmDialog` sobre `@base-ui/react/alert-dialog`):** reemplaza los `window.confirm()` nativos (cuando se autorice la migración UI) con variantes `warning` y `destructive`, foco inicial seguro en `Cancelar` y resumen claro de consecuencias.

### 2.8 Microinteracciones y Transiciones Sutiles
- **Duraciones:** `150ms cubic-bezier(0.2, 0, 0, 1)` para hovers, estados de botón, filtros y filas; `220ms cubic-bezier(0.16, 1, 0.3, 1)` para apertura de Drawer y popovers; `160ms ease-in` para salidas (salida siempre más rápida que entrada, regla UI/UX Pro Max).
- **Propiedades aceleradas por GPU únicamente:** `transform` y `opacity` (nunca animar `width`/`top`/`left` en elementos complejos; en sidebar mantener transición breve `200ms`).
- **Movimiento reducido obligatorio:** `@media (prefers-reduced-motion: reduce)` dentro de `.admin-shell` desactiva transiciones y desplazamientos instantáneamente.

### 2.9 Accesibilidad (Objetivo WCAG 2.2 Nivel AA)
- **SC 1.4.3 (Contraste texto ≥ 4.5:1) y SC 1.4.11 (Contraste bordes/controles ≥ 3:1):** 100% de los pares de la Sección 3 verificados matemáticamente por encima del mínimo.
- **SC 1.4.1 (Sin color exclusivo):** todo estado operativo combina **color + ícono/punto + etiqueta textual**.
- **SC 2.1.1 / 2.1.2 / 2.4.3 / 4.1.2 (Teclado, Focus Trap y ARIA):** `<nav aria-label>`, `aria-current="page"`, `role="dialog"` + `aria-modal="true"` en Drawer y diálogos, `Escape` con guardia `isDirty`, `htmlFor`/`id` en 100% de formularios y `aria-label` en todo botón solo-ícono.
- **SC 2.4.7 / 2.4.11 (Foco visible y no oculto):** anillo `2px solid var(--adm-focus-ring)` con `outline-offset: 2px` + `scroll-padding-top: 64px` / `scroll-padding-bottom: 72px` para que el header y footer sticky jamás tapen un campo enfocado.
- **SC 2.5.8 (Tamaño mínimo de objetivo ≥ 24×24px):** objetivos mínimos `32×32px` en acciones de tabla y `36px` en botones/inputs principales.

---

## 3. Paletas y Tipografías Concretas (Verificadas WCAG 2.2 AA)

### 3.1 Paleta de Colores — Modo Claro (`.admin-shell`)
*Inspiración: Stripe + Attio + identidad NyS `#CE1156`.*

| Rol | Variable CSS | Hex | Uso | Contraste verificado |
|---|---|---|---|---|
| Canvas base | `--adm-bg` | `#F8FAFC` | Fondo general de `<main>` (diferenciación tonal frente a tarjetas) | — |
| Superficie primaria | `--adm-surface` | `#FFFFFF` | Tarjetas, contenedor de tabla, Drawer, inputs | `17.85:1` con `--adm-ink` |
| Superficie secundaria | `--adm-surface-subtle` | `#F1F5F9` | Sidebar, cabecera de tabla `<thead>`, fondos de tabs | `6.92:1` con `--adm-ink-secondary` |
| Hover de superficie | `--adm-surface-hover` | `#E2E8F0` / `#F1F5F9` | Hover de filas (`#F8FAFC`) y botones secundarios (`#F1F5F9`) | — |
| Tinta primaria | `--adm-ink` | `#0F172A` | Títulos, nombres de propiedad, cifras CLP, valores | `17.85:1` sobre `#FFFFFF` (AAA) |
| Tinta secundaria | `--adm-ink-secondary` | `#475569` | Labels, encabezados de tabla, metadatos, ítems sidebar | `7.58:1` sobre `#FFFFFF` / `6.92:1` sobre `#F1F5F9` |
| Tinta terciaria | `--adm-ink-muted` | `#526074` | Placeholders, texto de ayuda, timestamps | `6.39:1` sobre `#FFFFFF` (AA+) |
| Borde estructural | `--adm-border` | `#E2E8F0` | Divisores de filas, tarjetas, sidebar | Decorativo / estructural |
| Borde de control | `--adm-border-control` | `#8290A2` | Contorno de inputs, selects, checkboxes (hover `#64748B`) | **`3.25:1`** sobre `#FFFFFF` (Cumple SC 1.4.11) |
| **Marca NyS (CTA)** | `--adm-brand` | `#CE1156` | Botón CTA primario, ítem activo sidebar, borde activo | **`5.47:1`** con `#FFFFFF` (AA) |
| Marca Hover | `--adm-brand-hover` | `#B00E49` | Hover de botón primario y texto/link de marca | **`6.99:1`** sobre `#FFFFFF` (AA+) |
| Marca Tint | `--adm-brand-tint` | `#FDF2F6` | Fondo sutil de fila activa / badge de marca (texto `#A60D45`) | **`6.95:1`** (`#A60D45` sobre `#FDF2F6`) |
| Anillo de foco | `--adm-focus-ring` | `#CE1156` | `outline: 2px solid` en `:focus-visible` | **`5.47:1`** sobre `#FFFFFF` |

### 3.2 Paleta de Colores — Modo Oscuro (`.dark .admin-shell`)
*Inspiración: Vercel (carbón neutro sin tinte azul fatigante) + Magenta NyS accesible.*

| Rol | Variable CSS | Hex | Uso | Contraste verificado |
|---|---|---|---|---|
| Canvas base | `--adm-bg` | `#0A0A0C` | Fondo general de `<main>` y sidebar | — |
| Superficie primaria | `--adm-surface` | `#111114` | Tarjetas, tablas, Drawer, inputs | `17.15:1` con `--adm-ink` |
| Superficie secundaria | `--adm-surface-subtle` | `#18181B` | Cabecera `<thead>`, tabs, barras auxiliares, hover de fila | `6.91:1` con `--adm-ink-secondary` |
| Hover de superficie | `--adm-surface-hover` | `#222227` | Hover en botones secundarios y menú | — |
| Tinta primaria | `--adm-ink` | `#F4F4F5` | Títulos, valores CLP, textos principales | `18.00:1` sobre `#0A0A0C` / `17.15:1` sobre `#111114` |
| Tinta secundaria | `--adm-ink-secondary` | `#A1A1AA` | Labels, encabezados, ítems inactivos sidebar | `7.35:1` sobre `#111114` / `6.91:1` sobre `#18181B` |
| Tinta terciaria | `--adm-ink-muted` | `#9CA3AF` | Placeholders y ayuda contextual | `6.98:1` sobre `#18181B` (AA+) |
| Borde estructural | `--adm-border` | `#27272A` | Divisores 1px nítidos estilo Vercel | Estructural |
| Borde de control | `--adm-border-control` | `#666672` | Inputs, selects y checkboxes | **`3.15:1+`** sobre `#18181B` / `#111114` (Cumple SC 1.4.11) |
| **Marca NyS (CTA)** | `--adm-brand` | `#CE1156` | Botón primario y acento sólido con texto `#FFFFFF` | **`5.47:1`** con `#FFFFFF` (AA) |
| **Marca Texto Dark** | `--adm-brand-text` | `#F4729B` | Enlaces, `Total a Pagar`, pestaña activa y texto de marca | **`6.94:1`** sobre `#111114` (resuelve el fallo `2.67:1` actual) |
| Marca Tint Dark | `--adm-brand-tint` | `#2A121B` | Fondo de badge/fila seleccionada (texto `#F990B2`) | **`8.04:1`** (`#F990B2` sobre `#2A121B`) |
| Anillo de foco Dark | `--adm-focus-ring` | `#F4729B` | `outline: 2px solid` en `:focus-visible` | **`6.94:1`** sobre `#111114` |

### 3.3 Colores Semánticos para Estados Operativos (Claro / Oscuro)
| Estado operativo | Claro (Fondo / Texto / Borde) | Ratio Claro | Oscuro (Fondo / Texto / Borde) | Ratio Oscuro |
|---|---|---|---|---|
| **Éxito** (`Ocupado`, `Pagado`, `Revisado`) | `#ECFDF5` / `#047857` / `#A7F3D0` | **5.21:1** | `#06281E` / `#34D399` / `#065F46` | **8.21:1** |
| **Advertencia** (`Pendiente`, `En Retiro`, `Saldo Pendiente`) | `#FFFBEB` / `#92400E` / `#FDE68A` | **6.84:1** | `#2B1C06` / `#FBBF24` / `#78350F` | **9.89:1** |
| **Advertencia Pill Activa** (ej. filtro `Pendientes`) | `#B45309` / `#FFFFFF` / `#B45309` | **5.02:1** | `#F59E0B` / `#0A0A0C` / `#F59E0B` | **9.21:1** |
| **Error / Crítico** (`Atrasado`, `Mora`, `Eliminar`) | `#FEF2F2` / `#B91C1C` / `#FECACA` | **5.91:1** | `#2D0F12` / `#F87171` / `#7F1D1D` | **6.39:1** |
| **Informativo** (`Disponible`, `Saldo a Favor` alternativo) | `#EFF6FF` / `#1D4ED8` / `#BFDBFE` | **6.16:1** | `#0C1E38` / `#60A5FA` / `#1E3A8A` | **6.56:1** |
| **Enajenado / Especial** (`Vendido`) | `#F5F3FF` / `#6D28D9` / `#DDD6FE` | **6.48:1** | `#1F1135` / `#C084FC` / `#581C87` | **6.68:1** |
| **Neutro** (`Sin asignar`, `Vacante`) | `#F1F5F9` / `#475569` / `#CBD5E1` | **6.92:1** | `#18181B` / `#A1A1AA` / `#3F3F46` | **6.91:1** |

### 3.4 Tipografía y Escala Fija (`Operate Mode`)
*Fundamento: Impeccable `operate.md` (familia única sans + ratio compacto 1.15–1.2, escala `rem` fija sin `clamp()`) + UI/UX Pro Max `Minimal Swiss` (`Inter`) + `Developer Mono` (`JetBrains Mono` / `ui-monospace`).*
- **UI & Datos:** `Inter` (ya cargada por `next/font/google`, sin nuevas dependencias pesadas; en `.admin-shell` se fija explícitamente `--adm-font-sans: var(--font-inter), "Inter", ui-sans-serif, system-ui, sans-serif;`).
- **Códigos / RUT / ROL:** `--adm-font-mono: ui-monospace, "Cascadia Mono", "SFMono-Regular", Menlo, Consolas, monospace;` (cero peso de descarga adicional y solución inmediata al `--font-geist-mono` roto).

| Nivel | Tamaño / Line-height | Peso | Tracking / Feature | Uso exacto |
|---|---|---|---|---|
| **Page Title (`h1`)** | `22px` (`1.375rem`) / `1.25` | `700` | `-0.02em` | Título del módulo (`Propiedades y Arriendos`) |
| **Drawer / Section Title (`h2`)** | `16px` (`1rem`) / `1.35` | `600` | `-0.01em` | Cabecera de Drawer, encabezados de sub-tarjetas |
| **KPI Value** | `20px` (`1.25rem`) / `1.2` | `700` | `-0.02em`, `tabular-nums` | Cifras en tarjetas KPI y resumen económico del Drawer |
| **Body / Form Input** | `13.5px`–`14px` (`0.875rem`) / `1.45` | `400–500` | `0` | Inputs, formularios, descripciones, lectura en Drawer |
| **Table Primary Cell** | `13px` (`0.8125rem`) / `1.35` | `500–600` | `0`, `tabular-nums` en montos | Edificio/unidad, arrendatario, montos CLP |
| **Table Secondary / Label** | `12px` (`0.75rem`) / `1.35` | `400–500` | `0` | Subtítulos de celda, labels de filtros, botones compactos |
| **Table Header / Badge** | `11px` (`0.6875rem`) / `1.2` | `600` | `+0.04em`, `uppercase` | `<thead>`, etiquetas de categoría en sidebar, pills de estado *(piso mínimo absoluto: `11px`, eliminando `8px–10px`)* |

---

## 4. Wireframes y Bocetos de las Interfaces Propuestas

### 4.1 Navegación y Estructura Administrativa (Shell `.admin-shell`)
```text
┌──────────────────────┬──────────────────────────────────────────────────────────────────────────────┐
│ [Logo NyS] NyS Admin │ [≡] Finanzas & Arriendos / Propiedades y Arriendos   [Ver Sitio ↗] [☀/☾] [CA]│  ← h-14 (56px) Sticky
│ [←] Colapsar         ├──────────────────────────────────────────────────────────────────────────────┤
├──────────────────────┤                                                                              │
│ FINANZAS & ARRIENDOS │  <main class="p-4 sm:p-5 lg:p-6">   (PADDING ÚNICO — recupera +128px)        │
│   Dashboard Contable │                                                                              │
│ ▌ Propiedades y Arr. │  ┌────────────────────────────────────────────────────────────────────────┐  │
│   Contratos y Renov. │  │                                                                        │  │
│   Reajustes          │  │                    CONTENIDO DEL MÓDULO ACTIVO                         │  │
│   Vouchers y Recibos │  │                    (Ancho completo sin doble padding)                  │  │
│   Propietarios       │  │                                                                        │  │
│                      │  └────────────────────────────────────────────────────────────────────────┘  │
│ HERRAMIENTAS & DATOS │                                                                              │
│   Carga de Datos     │  * Un solo toggle de tema (Topbar)                                           │
│   Notificaciones     │  * Un solo avatar/menú de usuario + Salir (Footer sidebar o popover topbar)  │
│                      │  * <nav aria-label="Navegación administrativa"> + aria-current="page"        │
│ GESTIÓN INMOBILIARIA │  * Sidebar: 240px expandida / 64px colapsada con tooltips accesibles         │
│   Portafolio Web     │                                                                              │
│   Solicitudes Web    │                                                                              │
│   Portafolio PDF     │                                                                              │
│                      │                                                                              │
│ MANTENCIÓN / WEB /   │                                                                              │
│ SISTEMA              │                                                                              │
├──────────────────────┤                                                                              │
│ [CA] Carmen A.       │                                                                              │
│      Contabilidad    │                                                                              │
│ [⎋ Cerrar sesión]    │                                                                              │
└──────────────────────┴──────────────────────────────────────────────────────────────────────────────┘
```

### 4.2 Vista Propiedades (`/admin/arriendos` — Modo Ejecutivo)
```text
┌─────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ Propiedades y Arriendos                                    [Acciones ▾]  [Excel ↓]  [+ Crear prop.] │
│ Cartera operativa multi-sociedad · 184 propiedades registradas                                      │
├─────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ ┌────────────────────┐ ┌────────────────────┐ ┌────────────────────┐ ┌────────────────────────────┐ │
│ │ CARTERA ACTIVA     │ │ CANON MENSUAL EST. │ │ AUDITORÍA FÍSICA   │ │ REGISTROS EN VISTA         │ │
│ │ 184  (162 ocup.)   │ │ $64.280.000        │ │ 112 / 184  (61%)   │ │ 184 filtradas              │ │
│ │ 22 disponibles     │ │ Base + reajustes   │ │ ██████████░░░░░    │ │ 18 con datos por completar │ │
│ └────────────────────┘ └────────────────────┘ └────────────────────┘ └────────────────────────────┘ │
├─────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ [🔍 Buscar por edificio, unidad, arrendatario, RUT, ROL, teléfono...      (/) [×]]                  │
│ [Empresa ▾] [Edificio ▾] [Tipo ▾] [Estado Prop. ▾] [Estado Pago ▾]     [⚙ Filtros activos: 2 · ×]   │
│ Auditoría: (Todas 184) (Pendientes 72) (Revisadas 112) │ [Propiedades | Matriz] [Densidad: ≡] [?]   │
├─────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ [ ] │ Tipo │ Inmueble y Dirección         │ Propietario     │ Arrendatario    │ Monto CLP │ Estado │ Acciones │
├─────┼──────┼──────────────────────────────┼─────────────────┼─────────────────┼───────────┼────────┼──────────┤
│ [ ] │ [🏢] │ AMALFI, E-502                │ Inversiones JR  │ María González  │  $485.000 │ ● Ocup.│ [👁][✎][⋮]│
│     │      │ 1 Poniente 635 · [✓ Rev][2 OT]│ JR              │ 14.321.450-K    │           │ ● Pag. │          │
│ [ ] │ [🏠] │ LIBERTADOR, 1316             │ Buses Cipreses  │ Juan Pérez S.   │  $520.000 │ ● Ocup.│ [👁][✎][⋮]│
│     │      │ 2 Sur 1120 · [Pend. aud.]    │ BC              │ 16.982.110-2    │           │ ● Pend.│          │
├─────┴──────┴──────────────────────────────┴─────────────────┴─────────────────┴───────────┴────────┴──────────┤
│ Mostrando 1–25 de 184 propiedades   ·   Por pág: [25 ▾]             [«] [‹]  Pág. 1 de 8  [›] [»]   │
└─────────────────────────────────────────────────────────────────────────────────────────────────────┘
* Mantiene checkbox, ícono tipológico, badges claros y acciones consistentes (incluyendo menú estado/acciones).
* En Fase 2 (solo UI) conserva las condiciones actuales de datos hasta que se autoricen los ajustes de Fase 4.
```

### 4.3 Vista Matriz (`/admin/arriendos` — Modo Tabular Completo)
```text
┌─────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ [Mismo Header + KPIs + Barra de Filtros — CERO pérdida de filtros al cambiar de vista]              │
│ Presets: (Ejecutiva) (Recaudación) (Auditoría) (● Completa) │ [Columnas 14/25] [Compacta | Cómoda] │
├────────────────────────┬───────────────────────────────────────────────────────────────┬────────────┤
│  STICKY LEFT (220px)   │                 ÁREA SCROLL HORIZONTAL                        │STICKY RIGHT│
├────────────────────────┼──────┬────────┬──────────────────┬───────────┬───────┬────────┼────────────┤
│ [ ] Inmueble / Unidad  │ Emp. │ Tipo   │ Arrendatario/RUT │ Base CLP  │Valor T│ Saldo  │ Acciones   │ ← Sticky top
├────────────────────────┼──────┼────────┼──────────────────┼───────────┼───────┼────────┼────────────┤
│ [ ] AMALFI N° E-502    │ [JR] │ Depto  │ María González   │  $470.000 │$485.000│     $0│ [👁][✎][🗑]│
│     ROL 491-022 · Rev  │      │        │ 14.321.450-K     │           │       │        │            │
│ [ ] LIBERTADOR N° 1316 │ [BC] │ Depto  │ Juan Pérez S.    │  $520.000 │$520.000│$520.000│ [👁][✎][🗑]│
│     ROL 1193-213       │      │        │ 16.982.110-2     │           │       │        │            │
├────────────────────────┴──────┴────────┴──────────────────┴───────────┴───────┴────────┴────────────┤
│ ← Indicador sutil de sombra lateral al scrollear · Todos los montos en tabular-nums right-aligned → │
└─────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

### 4.4 Panel Lateral Amplio — Drawer de Propiedad y Contrato (`65–75%` Desktop)
```text
┌───────────────────────────┬─────────────────────────────────────────────────────────────────────────┐
│ CONTEXTO VISIBLE (25–35%) │  PANEL LATERAL (DRAWER — 65–75% ancho, h-dvh, shadow-drawer)            │
│ (Listado atenuado leve)   ├─────────────────────────────────────────────────────────────────────────┤
│                           │ AMALFI · Unidad E-502   [● Ocupado] [● Revisado]     [12 / 184] [←] [→] │
│   AMALFI, E-501           │ Inversiones JR · Administración NyS     [Lectura | ● Edición]  [× Esc]  │
│ ▌ AMALFI, E-502  ◀ ACTIVA ├─────────────────────────────────────────────────────────────────────────┤
│   AMALFI, E-503           │ [1. Inmueble] [2. Arrendatario] [● 3. Valores y Cond.] [4. OTs (2)]     │
│   AMALFI, E-504           ├─────────────────────────────────────────────────────────────────────────┤
│   LIBERTADOR, 1316        │  ┌─ Resumen Económico (en Modo Lectura muestra Base, Valor T, Recibo,   │
│                           │  │  Estado de Pago y Saldo Pendiente en tabular-nums) ───────────────┐  │
│                           │  └───────────────────────────────────────────────────────────────────┘  │
│                           │                                                                         │
│                           │  ┌─ Sub-tarjeta A: Vigencia y Renovación ────────────────────────────┐  │
│                           │  │ Fecha Inicio [DD/MM/AAAA] │ Término [DD/MM/AAAA] │ Renov. [1 AÑO] │  │
│                           │  └───────────────────────────────────────────────────────────────────┘  │
│                           │  ┌─ Sub-tarjeta B: Reglas de Reajuste y Pago ────────────────────────┐  │
│                           │  │ Tipo [Por Tasa ▾] │ Frec. [6 meses ▾] │ Día pago [5] │ Aviso [30] │  │
│                           │  └───────────────────────────────────────────────────────────────────┘  │
│                           │  ┌─ Sub-tarjeta C: Montos, Garantía y Gastos Comunes ────────────────┐  │
│                           │  │ Arriendo Base [$470.000] │ % Reaj. [...] │ Valor T [$485.000]     │  │
│                           │  └───────────────────────────────────────────────────────────────────┘  │
│                           │  ┌─ Auditoría Física contra Contrato ────────────────────────────────┐  │
│                           │  │ [✓] Marcar contrato revisado · Notas de auditoría                 │  │
│                           │  └───────────────────────────────────────────────────────────────────┘  │
│                           ├─────────────────────────────────────────────────────────────────────────┤
│                           │ ● Cambios sin guardar           [Cancelar] [Guardar] [Guardar y Sig. →] │ ← FOOTER STICKY
└───────────────────────────┴─────────────────────────────────────────────────────────────────────────┘
* En Tab 2 (Arrendatario): Titular siempre abierto; Rep. Legal, Contactos Adicionales y Aval en acordeones con contador.
* Al cerrar: conserva exactamente scroll, página, búsqueda y filtros del listado.
* En pantallas <1024px: el Drawer ocupa 100% del viewport manteniendo header y footer fijos.
```

### 4.5 Comparativa Modo Claro vs. Modo Oscuro
```text
MODO CLARO (.admin-shell)                         MODO OSCURO (.dark .admin-shell — estilo Vercel)
───────────────────────────────────────────────   ───────────────────────────────────────────────────
Canvas:   #F8FAFC (Slate muy tenue)               Canvas:   #0A0A0C (Carbón profundo neutro)
Sidebar:  #F1F5F9 + borde #E2E8F0                 Sidebar:  #0A0A0C + borde #27272A
Tarjeta:  #FFFFFF + borde #E2E8F0                 Tarjeta:  #111114 + borde #27272A
Thead:    #F1F5F9 + texto #475569 (6.92:1)        Thead:    #18181B + texto #A1A1AA (6.91:1)
Input:    #FFFFFF + borde #8290A2 (3.25:1)        Input:    #111114 + borde #666672 (3.15:1+)
CTA:      #CE1156 + texto #FFFFFF (5.47:1)        CTA:      #CE1156 + texto #FFFFFF (5.47:1)
Link/Acc: #B00E49 sobre #FFFFFF (6.99:1)          Link/Acc: #F4729B sobre #111114 (6.94:1)
Foco:     outline 2px #CE1156 offset 2px          Foco:     outline 2px #F4729B offset 2px
```

---

## 5. Justificación de las Decisiones UI/UX (Impeccable + UI/UX Pro Max)

| Decisión de diseño | Fundamento **Impeccable** (`operate.md` / `shape.md` / `critique-rubric.md`) | Fundamento **UI/UX Pro Max** (datasets locales) |
|---|---|---|
| **Conservación de 2 vistas diferenciadas sobre infraestructura compartida** | Reduce carga cognitiva extrínseca (*Inconsistent Pattern*) y preserva hábitos operativos consolidados sin destruir funcionalidades. | `styles.csv` (`Data-Dense Dashboard` + `Minimalism & Swiss Style`) + `stacks/shadcn.csv` (#24–26: estructura semántica única de tabla). |
| **Drawer lateral (`65–75%`) evaluable frente a modal centrado** | `operate.md` advierte *"Modal as first thought — exhaust progressive alternatives"*; mantener visible el listado evita el *Memory Bridge* durante auditorías consecutivas con `Guardar y Siguiente`. | `stacks/shadcn.csv` (#14–15: usar `Sheet` lateral para paneles de inspección/edición con contexto; `Dialog` solo para confirmaciones). |
| **Paleta neutra carbón en dark + `#F4729B` para texto acento** | Resuelve la brecha `2.67:1` de `#CE1156` sobre oscuro y mantiene el modo *Restrained* de `operate.md` (acento solo en acciones primarias y selección). | `ui-reasoning.csv` (#6 Financial Dashboard, #14 Fintech, #105 Invoice & Billing) + `styles.csv` (`Dark Mode OLED` + `Accessible & Ethical`). |
| **Escala tipográfica fija `Inter` + `tabular-nums` + piso `11px`** | `operate.md`: una sola familia sans bien afinada, escala `rem` fija (no `clamp()`), ritmo compacto `1.15–1.2`. | `typography.csv` (#5 `Minimal Swiss`: Inter única familia para dashboards) + `ux-guidelines.csv` (#74 escala modular, #86 formato numérico). |
| **Footer sticky + Acordeones en Tab 2 + Sub-tarjetas en Tab 3** | Aplica *Chunking* (≤4 bloques por grupo) y *Progressive Disclosure* sin eliminar ni un solo campo. | `ux-guidelines.csv` (#100 Focus Not Obscured con `scroll-padding`, #109 Focusable Error Summary) + `stacks/shadcn.csv` (#27–30 Tabs y Accordion). |
| **Popovers/Dropdowns en Portal + `@base-ui/react`** | `operate.md`: *"Overlays escape their container"* (evita el recorte actual en `overflow-x-auto`). | `stacks/shadcn.csv` (#34–38 Popover/Dropdown/Tooltip, #68 composición Base UI con `render`, #53 focus management automático) + cero dependencias nuevas (`@base-ui/react` ya está instalado). |

---

## 6. Arquitectura de Componentes Aislados y Protección Técnica

### 6.1 Estrategia de Aislamiento CSS (`.admin-shell`)
Para garantizar **0 impacto** en `/` (web pública) y `/oficina-virtual`:
1. **No se modifica `src/app/globals.css`.** Sus variables `:root`, `.dark`, `--radius: 0.1rem` y `@media print` permanecen 100% intactas.
2. **Hoja CSS exclusiva del panel administrativo:** se crea `src/app/admin/admin.css` importada **únicamente** en `src/app/admin/layout.tsx`.
3. **Encapsulación total bajo `.admin-shell`:**
   - El contenedor raíz de `AdminSidebarClient` agrega la clase `admin-shell`.
   - Todas las variables de diseño (`--adm-*`) y los overrides locales de radios/tipografía/foco/scrollbars/reduced-motion se declaran estrictamente bajo `.admin-shell` y `.dark .admin-shell` (nunca en `:root`, `html`, `body` ni `*`).
   - Los bloques de impresión (`@media print` de vouchers y PDFs) no se tocan y `.admin-shell` respeta `print:bg-white print:text-black`.

### 6.2 Mitigación de `ThemeProvider` Compartido
- **Riesgo actual:** `ThemeProvider` (`src/components/ThemeProvider.tsx`) escribe en `localStorage("theme")` y alterna `.dark` en `<html>` para toda la aplicación.
- **Solución sin romper nada:**
  - En las fases iniciales del piloto, `.dark .admin-shell` escucha la clase `.dark` existente en `<html>` sin tocar `ThemeProvider.tsx` ni alterar la web pública.
  - Como opción de aislamiento total (si deseas que el tema elegido en `/admin` no cambie el tema al abrir la web pública en el mismo navegador), se puede añadir un `AdminThemeScope` local en `src/app/admin/layout.tsx` que persista `localStorage("nys-admin-theme")` y aplique `data-admin-theme="dark" | "light"` únicamente sobre `.admin-shell` — **sin tocar `ThemeProvider.tsx` ni `src/app/layout.tsx`**.

### 6.3 Catálogo de Primitivos Exclusivos (`src/components/admin/ui/`)
Todos construidos sobre `@base-ui/react` (ya presente en `package.json`, **cero dependencias externas nuevas**) + `cva` + `cn`, dejando **intocables** `src/components/ui/*`:

```text
src/
├── app/admin/
│   ├── admin.css                        [NUEVO] Tokens .admin-shell (claro/oscuro, radios, foco, reduced-motion)
│   └── layout.tsx                       [AJUSTE MÍNIMO] Importar ./admin.css
└── components/admin/
    ├── ui/                              [NUEVO — 100% exclusivo de /admin, reutilizable en los 17 módulos]
    │   ├── AdminButton.tsx              (primary, secondary, ghost, destructive, icon; loading + focus-visible)
    │   ├── AdminBadge.tsx               (status semántico con dot + ícono + texto en claro/oscuro AA)
    │   ├── AdminInput.tsx               (input, search con clear + atajo /, textarea, bordes ≥3:1)
    │   ├── AdminSelect.tsx              (select estilizado y accesible con borde ≥3:1 y chevron)
    │   ├── AdminFormField.tsx           (label con htmlFor/id automático, hint, error aria-describedby)
    │   ├── AdminDrawer.tsx              (panel lateral 65–75% sobre @base-ui/react/dialog, header/footer sticky, Esc + isDirty)
    │   ├── AdminDialog.tsx              (modal accesible para Columnas / Confirmación con focus trap y Esc)
    │   ├── AdminPopover.tsx             (portal fuera de overflow-x-auto para menús de estado y acciones)
    │   ├── AdminTable.tsx               (infraestructura compartida: sticky header, sticky left/right, densidad compacta/cómoda)
    │   ├── AdminKpiCard.tsx             (tarjetas métricas compactas con tabular-nums)
    │   └── AdminToast.tsx               (notificaciones flotantes aria-live z-[70] sobre Drawers)
    └── arriendos/                       [NUEVO — subcomponentes limpios para modularizar ArriendosManager]
        ├── ArriendosHeader.tsx          (título, acciones consolidadas y KPIs compactos)
        ├── ArriendosFilterBar.tsx       (buscador + 5 selects en cascada + auditoría + chips + presets/densidad)
        ├── ArriendosPropertiesTable.tsx (Vista Propiedades diferenciada sobre AdminTable)
        ├── ArriendosMatrixTable.tsx     (Vista Matriz diferenciada con columnas congeladas y presets)
        └── ContractDetailDrawer.tsx     (wrapper evaluable Drawer 65–75% con respaldo reversible del modal actual)
```

---

## 7. Plan de Implementación por Fases (Seguridad Git y Reversibilidad)

> **Importante:** Ninguna de las acciones Git ni de código listadas aquí se ha ejecutado todavía. Se ejecutarán solo tras tu aprobación explícita, paso a paso.

### Pre-vuelo de Seguridad y Reversibilidad (Antes de tocar 1 línea de código)
1. **Verificación previa de Git:** ejecutar `git status`, `git branch -a` y `git log -n 5` para confirmar árbol limpio (o resguardar `PRODUCT.md`, `DESIGN.md`, `.impeccable/design.json` y `ADMIN_DESIGN_PROPOSAL.md` si se autoriza commitear la documentación).
2. **Punto de restauración etiquetado:** crear un tag local de respaldo antes de cualquier edición (`git tag backup/pre-admin-modernization-2026-12-14`) sobre el último commit estable de `main`.
3. **Rama independiente:** crear la rama `feat/admin-ui-pilot-arriendos` desde `main` (`git checkout -b feat/admin-ui-pilot-arriendos`). Nunca trabajar directo en `main` ni ejecutar `git push` ni despliegues a producción sin autorización expresa.
4. **Capturas de línea base ("Antes"):** capturar pantallas de referencia en local (solo lectura, sin mutar datos) en modo claro y oscuro de `/admin/arriendos` (Vista Propiedades, Vista Matriz, Ficha abierta), `/` (Home pública) y `/oficina-virtual/login`.

### Fases Pequeñas, Verificables y Reversibles

| Fase | Alcance exacto | Criterio de verificación y reversibilidad |
|---|---|---|
| **Fase 1: Fundación Aislada `.admin-shell` + Primitivos Base** | Crear `src/app/admin/admin.css`, activar clase `.admin-shell` en `AdminSidebarClient` (corrigiendo solo shell: `<nav>`, `aria-current`, `py-0.5`, duplicación de toggle tema, tooltip colapsado) y crear los primitivos en `src/components/admin/ui/`. | `npm run build` OK + cero diffs en `globals.css`, `src/app/(public)/`, `src/app/oficina-virtual/` y `src/components/ui/`. Reversible en 1 paso retirando el import de `admin.css`. |
| **Fase 2: Cabecera, KPIs, Filtros y Tablas de `/admin/arriendos`** | Eliminar doble padding en `arriendos/page.tsx`, aplicar `AdminTable` compartida manteniendo **Vista Propiedades** y **Vista Matriz** diferenciadas, añadir columnas congeladas, encabezados fijos, presets de columnas, densidad compacta/cómoda, `"Limpiar filtros"`, `tabular-nums`, badges semánticos unificados y popovers en portal (`AdminPopover`). | Comparación visual Antes/Después en claro y oscuro (`1440px`, `1280px`, `1024px`, `768px`). Todas las acciones, filtros en cascada, paginación y exportación Excel funcionan idéntico. |
| **Fase 3: Evaluación del Drawer Lateral (`65–75%`) para Ficha de Propiedad/Contrato** | Implementar `ContractDetailDrawer` con footer fijo (`Guardar` / `Guardar y Siguiente`), detección `isDirty`, `Escape` seguro, acordeones en Tab 2, sub-tarjetas en Tab 3, `Estado de Pago` y `Saldo Pendiente` en Modo Vista, `htmlFor`/`id` completos, `AdminToast` flotante y atajos de teclado. Mantener un flag interno temporal (`useDrawer = true`) que permita comparar o revertir al modal original al instante hasta tu aprobación final. | Verificación de flujo consecutivo de auditoría sin modificar registros reales (solo lectura/cancelación o pruebas controladas sin persistir), prueba de teclado completa (`Tab`, `Esc`, `Enter`), preservación de filtros y scroll al cerrar. |
| **Fase 4: Bandeja Separada de Hallazgos Funcionales *(NO AUTORIZADA TODAVÍA)*** | **Bloqueada hasta autorización explícita por ítem:** `F4` (falso `AL DÍA`/`Propiedad OK`), `F9`/`F20` (`% Reajuste` decimal vs porcentaje y recálculo), `F3` (`Etiquetas` y `Ver archivadas` sin lógica), `F2` (error silencioso en auditoría rápida), `F5` (`"Talca, Maule"` y fallbacks), `F18` (texto libre en estado), `F28` (exportar solo seleccionados), `F31` (botón `filterIncompleteOnly`). | Cada ítem se aprobará, implementará y verificará individualmente solo cuando lo indiques. |
| **Fase 5: Auditoría Final, Regresión Pública y Pulido** | Ejecutar `/impeccable audit` (WCAG 2.2 AA claro/oscuro), `/impeccable polish`, comparar capturas Antes/Después, validar regresión visual en `/` y `/oficina-virtual`, y re-ejecutar `/impeccable critique` para medir la mejora de puntaje. | Reporte de contraste, teclado, responsive y diff final listo para tu revisión antes de cualquier merge o despliegue. |

---

## 8. Archivos que Sería Necesario Crear o Modificar

### Archivos Nuevos (100% Aislados en `/admin`)
- `src/app/admin/admin.css`
- `src/components/admin/ui/AdminButton.tsx`
- `src/components/admin/ui/AdminBadge.tsx`
- `src/components/admin/ui/AdminInput.tsx`
- `src/components/admin/ui/AdminSelect.tsx`
- `src/components/admin/ui/AdminFormField.tsx`
- `src/components/admin/ui/AdminDrawer.tsx`
- `src/components/admin/ui/AdminDialog.tsx`
- `src/components/admin/ui/AdminPopover.tsx`
- `src/components/admin/ui/AdminTable.tsx`
- `src/components/admin/ui/AdminKpiCard.tsx`
- `src/components/admin/ui/AdminToast.tsx`
- `src/components/admin/arriendos/` (subcomponentes modulares de tabla/filtros/drawer si se aprueba dividir los 4.026 líneas entre `ArriendosManager.tsx` y `ContractEditModal.tsx`)

### Archivos Administrativos Existentes a Modificar (en Fases 1–3)
- `src/app/admin/layout.tsx` *(importar `./admin.css` y montar `<AdminToaster />`)*
- `src/components/admin/AdminSidebarClient.tsx` *(añadir clase `.admin-shell`, corregir landmarks `<nav>`/`aria-current`, clase `py-0.5`, tooltip colapsado y consolidar toggle de tema)*
- `src/app/admin/arriendos/page.tsx` *(eliminar únicamente el wrapper de doble padding `p-4 sm:p-6 lg:p-8`)*
- `src/components/admin/ArriendosManager.tsx` *(adoptar primitivos `Admin*`, presets, densidad, columnas congeladas, encabezados fijos, `"Limpiar filtros"`, `tabular-nums`, `AdminPopover` y conexión con `ContractDetailDrawer`)*
- `src/components/admin/ContractEditModal.tsx` *(adaptar presentación a `AdminDrawer` evaluable con footer sticky, `isDirty`, `Escape`, acordeones, sub-tarjetas, `Estado de Pago`/`Saldo Pendiente` en Modo Vista y `htmlFor`/`id`, manteniendo 100% intactos los campos y payloads enviados a Server Actions)*

### Archivos Estrictamente Prohibidos / Intocables
- `src/app/globals.css` y `src/app/layout.tsx`
- `src/components/ThemeProvider.tsx`
- `src/components/ui/*` (`button.tsx`, `input.tsx`, `label.tsx`, `badge.tsx`, `textarea.tsx`, `card.tsx`, `table.tsx`, `select.tsx`)
- Todo `src/app/(public)/*`, `src/components/public/*`, `src/components/Navbar.tsx`, `src/components/Hero.tsx`, `src/components/PropertyCard.tsx`
- Todo `src/app/oficina-virtual/*` y `src/components/client-portal/*`
- Todo `prisma/*`, `src/app/admin/*/actions.ts`, `src/app/api/*`, `src/lib/admin-auth.ts`, `src/lib/permissions-config.ts`, `src/lib/*pdf*.ts`, `src/lib/*email*.ts` y configuración de Supabase.

---

## 9. Riesgos y Medidas de Mitigación

| Riesgo | Impacto | Mitigación concreta |
|---|---|---|
| **Filtración de estilos de `/admin` a `/` o `/oficina-virtual`** | Alto | Cero ediciones a `globals.css` y `src/components/ui/*`; todo CSS nuevo vive bajo `.admin-shell` en `src/app/admin/admin.css`; verificación explícita de `git diff` y prueba visual de regresión en `/` y `/oficina-virtual`. |
| **Colisión de tema claro/oscuro con sitio público** | Medio | Opcionalmente aislar `data-admin-theme` en `AdminThemeScope` local (`localStorage("nys-admin-theme")`) para que alternar modo oscuro en `/admin` nunca modifique la preferencia de la web pública. |
| **Regresión en impresión de vouchers (`@media print`)** | Alto | No tocar las reglas `@media print` de `globals.css`; aplicar `print:hidden` / `print:bg-white` en `.admin-shell` y validar vista previa de impresión en `/admin/vouchers`. |
| **Pérdida de fluidez al escribir (INP) al refactorizar `ContractEditModal`** | Medio | Preservar intactos `FastTextarea`, sub-formularios memoizados (`React.memo`) y refs no controlados existentes en `ContractEditModal.tsx`. |
| **Incomodidad del Drawer en pantallas de menor resolución (`1024px–1280px`)** | Medio | Ancho fluido (`70vw` con `min-w-[720px]` en `≥1280px`, `82vw` en `1024px`, `100%` en `<1024px`) y respaldo reversible del modal hasta validación operativa real con Contabilidad. |
| **Alteración accidental de lógica financiera o datos reales** | Crítico | Hallazgos funcionales (`F2, F3, F4, F5, F9, F18, F20, F28, F31`) bloqueados en Fase 4; cero ediciones a `actions.ts`, APIs o Prisma; cero pruebas de escritura contra registros reales. |

---

## 10. Criterios de Aceptación y Plan de Pruebas

### Criterios de Aceptación del Piloto (Fases 1–3)
1. **Aislamiento verificado:** `git diff` muestra **0 líneas modificadas** en `globals.css`, `src/components/ui/*`, `src/app/(public)/*`, `src/app/oficina-virtual/*`, `prisma/*`, `actions.ts` y `src/lib/*`.
2. **Paridad funcional 100%:** todas las columnas (`25`), filtros en cascada (`5`), pestañas, campos de ficha, OTs vinculadas, paginación y exportación Excel siguen disponibles y operando con los mismos contratos de datos.
3. **Dos vistas diferenciadas y coherentes:** `Vista Propiedades` y `Vista Matriz` permanecen diferenciadas, comparten estilos/filtros/preferencias, incorporan columnas congeladas, `<thead>` fijo, presets de columnas y densidad compacta/cómoda.
4. **Drawer evaluable completo:** mantiene visible el listado a la izquierda en escritorio (`≥1280px`), conserva 100% de campos, incluye footer fijo con `Guardar` / `Guardar y Siguiente`, alerta `isDirty`, `Escape` seguro y restaura posición/filtros al cerrar.
5. **Cumplimiento WCAG 2.2 AA:** 100% de combinaciones texto/fondo ≥ `4.5:1` y bordes de control ≥ `3:1` en claro y oscuro; navegación completa por teclado (`Tab`, `Enter`, `Esc`, `/`, `Alt+←/→`); `role="dialog"`, `aria-modal`, `aria-live`, `htmlFor`/`id` y `aria-label` completos; respeto a `prefers-reduced-motion`.
6. **Build limpio:** `npm run build` y `npm run lint` finalizan sin errores ni warnings nuevos.

### Matriz de Pruebas Previas a Aprobación Final
- **Pruebas visuales Antes/Después:** capturas comparativas en modo claro y modo oscuro en `1440×900`, `1280×800`, `1024×768` y `375×812` de: Shell/Sidebar (expandida y colapsada), `Vista Propiedades`, `Vista Matriz` (con scroll horizontal y densidad compacta vs cómoda) y `Drawer` (Modo Vista y Modo Edición).
- **Pruebas funcionales seguras (solo lectura / sin mutar datos reales):** búsqueda, filtros en cascada, `"Limpiar filtros"`, cambio entre `Vista Propiedades` y `Vista Matriz` verificando persistencia de filtros, presets de columnas, densidad, apertura/cierre de Drawer con `Esc` y navegación `Anterior`/`Siguiente`, y prueba de alerta `isDirty` cancelando sin guardar.
- **Pruebas de accesibilidad:** recorrido 100% por teclado sin mouse, verificación de foco visible no tapado por header/footer sticky, verificación de lectores/atributos ARIA y simulación de `prefers-reduced-motion: reduce`.
- **Pruebas de regresión de web pública y Oficina Virtual:** abrir `/`, `/propiedades`, `/nosotros`, `/contacto` y `/oficina-virtual/login` en claro y oscuro comprobando identidad visual idéntica al baseline antes de los cambios.
