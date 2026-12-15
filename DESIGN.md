---
name: NyS Residencial — Panel Administrativo (/admin) [Estado Actual]
description: Documentación de línea base (as-is) del sistema de diseño actual implementado en /admin, sus tokens globales compartidos, patrones UI y brechas visuales/WCAG 2.2 AA.
colors:
  nys-magenta: "#CE1156"
  nys-magenta-foreground: "#FFFFFF"
  nys-cyan: "#26C6DA"
  nys-cyan-foreground-light: "#FFFFFF"
  nys-cyan-foreground-dark: "#0F172A"
  canvas-light: "#FFFFFF"
  canvas-dark: "#0F172A"
  surface-card-light: "#FFFFFF"
  surface-card-dark: "#1E293B"
  ink-primary-light: "#1E293B"
  ink-primary-dark: "#F8FAFC"
  ink-strong-light: "#0F172A"
  surface-muted-light: "#F1F5F9"
  surface-muted-dark: "#334155"
  ink-muted-light: "#64748B"
  ink-muted-dark: "#94A3B8"
  border-light: "#E2E8F0"
  border-dark: "#334155"
  status-destructive: "#EF4444"
  status-success: "#10B981"
  status-warning: "#F59E0B"
  chart-orange: "#F97316"
  chart-violet: "#8B5CF6"
typography:
  page-title:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: "-0.025em"
  section-heading:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: "-0.015em"
  card-title:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 700
    lineHeight: 1.375
    letterSpacing: "0em"
  body-default:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"
  table-body:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.35
    letterSpacing: "0em"
  table-header:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0.05em"
  micro-label:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.625rem"
    fontWeight: 900
    lineHeight: 1.2
    letterSpacing: "0.05em"
  mono-identifier:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
    fontSize: "0.6875rem"
    fontWeight: 400
    lineHeight: 1.35
    letterSpacing: "0em"
rounded:
  token-sm: "0.06rem"
  token-md: "0.08rem"
  token-lg: "0.1rem"
  token-xl: "0.14rem"
  token-2xl: "0.18rem"
  token-3xl: "0.22rem"
  token-4xl: "0.26rem"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  base: "16px"
  lg: "24px"
  xl: "32px"
  sidebar-expanded: "256px"
  sidebar-collapsed: "80px"
  topbar-height: "64px"
components:
  button-primary-pill:
    backgroundColor: "{colors.nys-magenta}"
    textColor: "{colors.nys-magenta-foreground}"
    typography: "{typography.body-default}"
    rounded: "{rounded.pill}"
    padding: "8px 24px"
  button-primary-admin:
    backgroundColor: "{colors.nys-magenta}"
    textColor: "{colors.nys-magenta-foreground}"
    typography: "{typography.table-body}"
    rounded: "{rounded.token-xl}"
    padding: "8px 16px"
  button-secondary-admin:
    backgroundColor: "{colors.surface-card-light}"
    textColor: "{colors.ink-primary-light}"
    typography: "{typography.table-body}"
    rounded: "{rounded.token-xl}"
    padding: "8px 14px"
  sidebar-item-active:
    backgroundColor: "{colors.nys-magenta}"
    textColor: "{colors.nys-magenta-foreground}"
    typography: "{typography.table-body}"
    rounded: "{rounded.token-xl}"
    padding: "10px 12px"
  sidebar-item-idle:
    backgroundColor: "transparent"
    textColor: "{colors.ink-muted-light}"
    typography: "{typography.table-body}"
    rounded: "{rounded.token-xl}"
    padding: "10px 12px"
  input-admin-text:
    backgroundColor: "{colors.canvas-light}"
    textColor: "{colors.ink-primary-light}"
    typography: "{typography.table-body}"
    rounded: "{rounded.token-xl}"
    padding: "10px 16px"
  card-admin:
    backgroundColor: "{colors.surface-card-light}"
    textColor: "{colors.ink-primary-light}"
    rounded: "{rounded.token-2xl}"
    padding: "16px 20px"
  badge-status-pill:
    backgroundColor: "{colors.surface-muted-light}"
    textColor: "{colors.ink-primary-light}"
    typography: "{typography.micro-label}"
    rounded: "{rounded.pill}"
    padding: "4px 10px"
---

# Design System: NyS Residencial — Panel Administrativo (`/admin`)

> **Alcance y naturaleza de este documento:** Esta es una documentación de **estado actual (as-is)** generada exclusivamente para el panel administrativo interno (`/admin` y sus subrutas), respetando todas las restricciones de `PRODUCT.md`. Describe los tokens, componentes, patrones y brechas existentes hoy en el código fuente — **no es una propuesta de rediseño ni autoriza modificaciones al código**. El sitio público (`/`) y la Oficina Virtual de Clientes (`/oficina-virtual`) quedan fuera de alcance.

## Overview

**Creative North Star: "La Consola Operativa Corporativa (Estado Actual)"**

El panel administrativo actual de NyS Residencial opera como una consola web de escritorio de alta densidad sobre **Tailwind CSS v4**, variables semánticas heredadas de **shadcn (`base-nova` / `@base-ui/react`)** y la identidad cromática corporativa basada en **Magenta NyS (`#CE1156`)** sobre neutros **Slate**. Su interfaz busca centralizar 17 rutas operativas (corretaje, arriendos, contratos, reajustes, vouchers, propietarios, órdenes de trabajo y contabilidad) dentro de un shell unificado con barra lateral colapsable y barra superior fija.

Sin embargo, el escaneo completo de los **67 archivos `.tsx` administrativos** (`src/app/admin/` y `src/components/admin/`) revela un sistema visual **híbrido y fragmentado**: convive una capa temprana basada en primitivos `@/components/ui/*` (visible en `/admin` Propiedades y `PropertyForm`, con bordes redondeados tipo píldora y tarjetas amplias) con una capa operativa más densa y reciente (Arriendos, Vouchers, Reajustes, Dashboard Contable, Órdenes de Trabajo) construida casi por completo con elementos HTML nativos (`<button>`, `<input>`, `<select>`, `<table>`, `<div>` modales) y utilidades Tailwind ad-hoc. Además, **todos los tokens CSS base se comparten hoy con el sitio público y la Oficina Virtual** a través de un único `src/app/globals.css`, sin aislamiento de estilos para `/admin`.

**Key Characteristics:**
- **Alta densidad tabular:** el tamaño dominante en el panel es `12px` (`text-xs`, 805 ocurrencias) acompañado de micro-etiquetas de `10px`–`11px` (519 ocurrencias combinadas).
- **Acento corporativo único dominante:** `#CE1156` (`primary`, 837 ocurrencias) concentra la marca, estados activos de navegación, CTAs primarios y resaltados financieros, mientras `--secondary` (`#26C6DA`) prácticamente no se usa (3 ocurrencias).
- **Baja adopción de primitivos centralizados:** solo 29 imports de `@/components/ui/*` en 67 archivos administrativos; `Table`, `Card`, `Select` y `Textarea` de `ui/` tienen 0 usos directos dentro de `src/app/admin` y `src/components/admin`.
- **Geometría comprimida por `--radius: 0.1rem`:** el token raíz de radio en `globals.css` hace que `rounded-lg`..`rounded-3xl` rendericen esquinas casi rectas (`1.6px`–`3.5px`), en contraste con `rounded-full` (`9999px`) aplicado en 202 lugares.
- **Accesibilidad y modo oscuro incompletos:** 0 usos de `role="dialog"`, `aria-modal` o `aria-label` en 67 archivos admin; 25 diálogos nativos `alert`/`confirm`; brechas de contraste WCAG 2.2 AA en modo oscuro y en textos secundarios/destructivos.

## Colors

La paleta actual combina el acento corporativo magenta de NyS con una escala neutra Slate para claro/oscuro y múltiples familias semánticas de Tailwind aplicadas directamente por componente (sin tokens CSS dedicados para éxito, advertencia o información).

### Primary
- **Magenta NyS (`#CE1156`, `--primary` / `--ring` / `--sidebar-primary`):** Identidad corporativa central. Se usa en el ítem activo del sidebar, botones CTA principales, badges destacados, cabeceras monetarias clave (`Total a Pagar`), enlaces interactivos, bordes de foco y serie `Pagado` en gráficos. En ambos modos mantiene texto blanco (`#FFFFFF`, `--primary-foreground`), lo que cumple contraste sobre fondo magenta (`5.47:1`), pero falla como color de texto directo sobre tarjetas oscuras (`#1E293B`, `2.67:1`).

### Secondary (Declarado globalmente, subutilizado en `/admin`)
- **Cian NyS (`#26C6DA`, `--secondary` / `--chart-2`):** Definido en `:root` y `.dark`, prácticamente ausente en la UI administrativa (solo 3 usos de clases `secondary`, además de la leyenda `Enviado` en `AccountingDashboard` como hex literal). En modo claro su `--secondary-foreground` es `#FFFFFF` (`2.06:1`, contraste insuficiente).

### Neutral
- **Canvas Claro (`#FFFFFF`, `--background` / `--card` / `--popover` / `--sidebar`):** Superficie base plana en modo claro; no existe diferenciación tonal entre el fondo general de la página y el fondo de tarjetas/sidebar (la separación depende de `1px solid #E2E8F0` y sombras suaves).
- **Canvas Oscuro (`#0F172A`, `--background` en `.dark`):** Fondo base profundo en modo oscuro, diferenciado del plano de tarjetas (`#1E293B`).
- **Superficie Tarjeta Oscura (`#1E293B`, `--card` / `--popover` en `.dark`):** Eleva tarjetas, modales y barra lateral (`bg-card`) sobre el canvas `#0F172A`.
- **Tinta Primaria (`#1E293B` claro / `#F8FAFC` oscuro, `--foreground`):** Texto principal de tablas, encabezados y formularios; en claro se refuerza ocasionalmente con `#0F172A` (`--accent-foreground`).
- **Superficie Muted (`#F1F5F9` claro / `#334155` oscuro, `--muted` / `--accent`):** Fondos de cabeceras de tabla (`bg-muted/40`), contenedores de tabs/filtros, barras de progreso y hovers suaves.
- **Tinta Muted (`#64748B` claro / `#94A3B8` oscuro, `--muted-foreground`):** Subtítulos, encabezados de columna, etiquetas secundarias y metadatos.
- **Borde e Input (`#E2E8F0` claro / `#334155` oscuro, `--border` / `--input`):** Divisores de filas, marcos de tarjetas, inputs y separadores de layout.
- **Neutros hardcodeados (fuera de tokens):** Presencia recurrente de `zinc` (122 usos), `slate` (78 usos), `bg-white` (23 usos) y hex literales (`#09090b`, `#18181b`, `#52525b`, `#d4d4d8`) principalmente en `/admin/login`, encabezados de comprobantes/impresión y placeholders.

### Colores Semánticos Observados (Sin Tokens CSS Propios)
Los estados de negocio no tienen variables en `:root`/`.dark` (salvo `--destructive`), por lo que cada módulo aplica utilidades Tailwind o hex directamente:
- **Éxito / Al día / Pagado / Revisado:** familia `emerald` (362 usos) y `green` (20 usos), más `#10B981` (`--chart-5` y gráfico de barras).
- **Advertencia / Pendiente / Incompleto / Prueba:** familia `amber` (300 usos), `yellow` (11 usos) y `orange` (12 usos), más `#F59E0B` y `#b45309`.
- **Error / Mora / Eliminación / No Disponible:** `--destructive` (`#EF4444`, 89 usos), familia `rose` (89 usos) y familia `red` (52 usos).
- **Informativo / Edición / Clasificación:** familia `blue` (111 usos), `sky` (12 usos, ej. ícono de tipo de inmueble en Arriendos) y `purple` (46 usos, ej. etiquetas de clasificación/roles).

### Modos Claro y Oscuro (Estado Actual)
- **Mecanismo compartido:** `ThemeProvider` (`src/components/ThemeProvider.tsx`) persiste el tema en `localStorage.getItem("theme")` y alterna las clases `.light` / `.dark` sobre `<html>`. Por defecto en `RootLayout` (`src/app/layout.tsx`) inicia en `defaultTheme="light"` con `enableSystem={false}`.
- **Controles duplicados:** en `/admin`, el botón de cambio de tema aparece dos veces simultáneamente en escritorio (en la topbar superior y en el footer del sidebar).
- **Brechas detectadas en `.dark` (`src/app/globals.css`):**
  1. `.dark` **no redefine** `--sidebar`, `--sidebar-foreground`, `--sidebar-accent`, `--sidebar-border`, `--destructive` ni `--chart-1..5`. (El sidebar se salva visualmente hoy solo porque `AdminSidebarClient` usa `bg-card` en lugar de `bg-sidebar`.)
  2. `/admin/login/page.tsx` está completamente hardcodeado a modo claro (`from-slate-100 via-stone-50`, `bg-white/95`, `text-slate-900`, `bg-slate-50`), rompiendo la continuidad si el usuario tiene modo oscuro activo.
  3. Varios estados y tarjetas usan `bg-white` (23 veces) o clases sin par `dark:` (por ejemplo, `PropertyForm` modal de éxito/error con `bg-green-100 text-green-600` y `bg-red-100 text-red-600`, o `AdminSidebarClient` ícono luna `text-slate-700`).

### Named Rules
**The Shared Global Root Rule.** Actualmente `:root` y `.dark` en `src/app/globals.css` gobiernan indistintamente el sitio público, la Oficina Virtual y `/admin`; cualquier edición a un token raíz impacta de inmediato las superficies excluidas.

**The Ad-Hoc Semantic Split Rule.** Mientras `primary` y `destructive` dependen de tokens CSS, los estados operativos críticos (pagado, pendiente, mora, auditoría) están dispersos en 8 familias de color Tailwind sin contrato semántico único.

## Typography

**Display / Body / Label-Mono Fonts:** `Inter` (cargada mediante `next/font/google` con subset `latin` en `src/app/layout.tsx` y aplicada vía `inter.className` en `<body>`), junto con la pila monoespaciada por defecto del navegador (`font-mono`) para identificadores como RUT, ROL y códigos de empresa.

**Desalineación técnica detectada en fuentes:** `src/app/globals.css` declara `--font-sans: var(--font-sans);`, `--font-mono: var(--font-geist-mono);` y `--font-heading: var(--font-sans);`, pero `src/app/layout.tsx` no expone ni `--font-sans` ni `--font-geist-mono` como variables CSS. Como consecuencia, `font-mono` cae a la fuente monoespaciada genérica del sistema operativo y `font-heading` / `html { @apply font-sans; }` no resuelven hacia `Inter` vía token.

### Hierarchy (Frecuencias Reales Medidas en 67 Archivos de `/admin`)
- **Page Title (`text-3xl` / `text-2xl`, 30px / 24px, `font-bold` 700 o `font-extrabold` 800, tracking `-0.025em`):** Encabezado principal de módulo (`Propiedades`, `Dashboard`, `Vouchers`, `Reajustes`). 65 ocurrencias combinadas.
- **Section Heading (`text-xl` / `text-lg`, 20px / 18px, `font-bold` 700 o `font-black` 900):** Títulos de secciones en formularios (`PropertyForm`), precios destacados en tarjetas de Propiedades y cifras KPI principales (48 ocurrencias).
- **Card / Modal Title (`text-base`, 16px, `font-bold` 700 o `font-semibold` 600):** Títulos de tarjetas de propiedad, sub-encabezados de modales y totales secundarios (40 ocurrencias).
- **Body Default (`text-sm`, 14px, `font-normal` 400 a `font-semibold` 600):** Descripciones de módulo, labels de formularios clásicos, notificaciones y botones de `ui/button` (236 ocurrencias).
- **Table & Control Body (`text-xs`, 12px, `font-medium` 500 a `font-bold` 700):** Nivel tipográfico dominante del panel (805 ocurrencias): ítems de navegación del sidebar, botones operativos, filtros, buscadores, celdas de tabla y acciones.
- **Table Header & Compact Label (`text-[11px]`, 11px, `font-semibold` 600 / `font-bold` 700, frecuentemente `uppercase tracking-wider`):** Encabezados de tabla (`<thead>`), etiquetas de filtros en cascada, subtítulos de celda y metadatos (313 ocurrencias).
- **Micro-Label & Badge (`text-[10px]` / `text-[9px]` / `text-[8px]`, 10px–8px, `font-bold` 700 a `font-black` 900, `uppercase tracking-wider`):** Títulos de grupo en sidebar, badges de rol, estado de pago, etiquetas de KPI y leyendas de gráfico (225 ocurrencias combinadas).
- **Mono Identifier (`font-mono`, `11px`–`12px`):** RUTs de arrendatarios/propietarios, códigos de empresa y números de ROL. El uso de `tabular-nums` es muy puntual (presente en el contador de auditoría física en Arriendos, pero ausente en la mayoría de columnas monetarias de tablas).

## Layout

El panel utiliza un shell de aplicación persistente provisto por `src/app/admin/layout.tsx` → `AdminSidebarClient.tsx` (excepto en `/admin/login`, que renderiza pantalla completa centrada sin shell).

### Arquitectura del Shell y Contenedores
- **Barra lateral izquierda (Desktop `≥ 1024px`):** fija (`fixed inset-y-0 left-0 z-40`), ancho expandido `256px` (`w-64`) y colapsado `80px` (`w-20`), con transición de `300ms` y persistencia en `localStorage("nys-admin-sidebar-collapsed")`.
- **Barra superior (Topbar):** fija en scroll (`sticky top-0 z-30`), altura `64px` (`h-16`), padding horizontal `16px`–`24px`, con breadcrumb contextual, botón `Ver Sitio`, toggle de tema y pill de usuario.
- **Área de contenido (`<main>`):** desplazamiento lateral `lg:pl-64` o `lg:pl-20` y padding base `16px` (`p-4`), `24px` (`sm:p-6`), `32px` (`lg:p-8`).
- **Drawer móvil (`< 1024px`):** panel deslizable izquierdo de `288px` (`w-72 max-w-[85vw]`) sobre backdrop `bg-black/60`.

### Espaciados, Densidad y Anchos de Contenido
- **Ritmo vertical:** los módulos principales emplean `space-y-6` (`24px`) o `space-y-5` (`20px`); los formularios largos (`PropertyForm`) suben a `space-y-12` (`48px`) entre secciones y `gap-6` (`24px`) entre campos.
- **Inconsistencia de contenedores y doble padding:**
  - `/admin` (Propiedades) envuelve su contenido en `p-4 md:p-8 max-w-7xl mx-auto` **dentro** de un `<main>` que ya aplica `p-4 sm:p-6 lg:p-8`, generando hasta `64px` de margen horizontal acumulado en escritorio.
  - `AccountingDashboard` añade `max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-5`, también sumando padding interior extra.
  - `ArriendosManager` y `VouchersManager` ocupan el 100% del ancho disponible dentro de `<main>` sin doble padding, priorizando espacio horizontal para tablas densas.
- **Densidad tabular vs tarjetas:** las tablas operativas usan celdas compactas (`py-3 px-3` / `py-3.5 px-4`, texto `12px`), mientras la grilla de Propiedades (`/admin`) usa 1–4 columnas (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4`, `gap-4 md:gap-6`) con tarjetas de imagen fija `h-48` (`192px`) y cuerpo `p-5` (`20px`).
- **Impresión:** `globals.css` define `@media print` (`size: letter portrait; margin: 8mm 12mm`) que oculta todo el shell salvo `#voucher-printable-card` cuando se imprime un comprobante.

## Elevation & Depth

El panel combina **bordes estructurales de `1px`** (`border-border`), **capas tonales suaves** (`bg-muted/20`, `bg-muted/40`, `bg-card/85`), **desenfoque translúcido** (`backdrop-blur-*`, 41 usos) y una escala dispersa de **sombras de Tailwind** sin niveles estandarizados por rol:

- **Nivel 0 (Plano / Enmarcado):** Tablas, inputs y bloques secundarios delimitados por `border-border` y fondos `bg-muted/20..50`.
- **Nivel 1 (Micro-elevación — `shadow-2xs`: 97 usos, `shadow-xs`: 75 usos, `shadow-sm`: 43 usos):** Topbar, sidebar, tarjetas de filtros, badges, botones secundarios y tarjetas KPI.
- **Nivel 2 (Elevación interactiva — `shadow-md`: 36 usos, `shadow-lg`: 8 usos):** Botón CTA principal en Arriendos, hover de tarjetas y tooltips de gráficos.
- **Nivel 3 (Superficies flotantes — `shadow-xl`: 24 usos, `shadow-2xl`: 38 usos):** Menús desplegables, tooltip del sidebar colapsado, drawer móvil, tarjeta de login y los 37 overlays modales (`bg-black/60 backdrop-blur-sm`).

## Shapes

### Hallazgo Crítico: Impacto Global de `--radius: 0.1rem`
En `src/app/globals.css`, la variable raíz `--radius` está fijada en **`0.1rem` (`1.6px`)** y el bloque `@theme inline` recalcula toda la escala de Tailwind a partir de ella:
- `rounded-sm` = `0.06rem` (`~0.96px`)
- `rounded-md` = `0.08rem` (`~1.28px`)
- `rounded-lg` = `0.1rem` (`~1.6px`)
- `rounded-xl` = `0.14rem` (`~2.24px`) — **461 usos en `/admin`**
- `rounded-2xl` = `0.18rem` (`~2.88px`) — **172 usos en `/admin`**
- `rounded-3xl` = `0.22rem` (`~3.52px`) — **27 usos en `/admin`**
- `rounded-4xl` = `0.26rem` (`~4.16px`)
- `rounded-full` = `9999px` — **202 usos en `/admin`** (no depende de `--radius`)

**Efecto visual actual:** Aunque el código de `/admin` utiliza profusamente `rounded-xl`, `rounded-2xl` y `rounded-3xl` con intención de bordes suavemente redondeados, en pantalla todos esos contenedores, tarjetas, botones, inputs y modales se renderizan con esquinas prácticamente cuadradas (`2px`–`3.5px`), mientras que píldoras, botones de `/admin` Propiedades y `AdminSearch` (`rounded-full`) se renderizan completamente circulares. Esto crea un quiebre geométrico agudo entre los elementos `rounded-full` y el resto de la interfaz.

## Components

### 1. Barra Lateral y Navegación (`AdminSidebarClient` y legado `AdminNavbarClient`)
- **Componente activo:** `src/components/admin/AdminSidebarClient.tsx` (770 líneas), montado en `src/app/admin/layout.tsx`.
- **Estructura:** 6 grupos filtrados por rol (`Mantención`, `Finanzas & Arriendos`, `Herramientas & Datos`, `Gestión Inmobiliaria`, `Sitio Web Público`, `Sistema & Seguridad`), ítems con ícono `lucide-react` (`16px`) + texto `12px`. Estado activo: fondo `bg-primary` (`#CE1156`), texto blanco, `font-bold`, `shadow-xs shadow-primary/25`. Estado inactivo: `text-muted-foreground hover:text-foreground hover:bg-muted/70`.
- **Inconsistencias detectadas:**
  - Existe un componente de navegación superior obsoleto (`src/components/admin/AdminNavbarClient.tsx`, 705 líneas) que ya no se monta en `layout.tsx`, pero permanece en el repositorio.
  - La ruta `/admin/clientes` (Oficina Virtual • Clientes) aparece definida en `permissions-config.ts` y en el legado `AdminNavbarClient`, pero **no figura en `rawGroups` de `AdminSidebarClient`**.
  - Uso de clase Tailwind inexistente `py-0.2` en 5 badges del sidebar/topbar.
  - Tooltip de modo colapsado posicionado con `fixed left-20` sin coordenada vertical explícita y visible solo en `:hover`.
  - No utiliza etiqueta semántica `<nav>` para la lista de enlaces ni `aria-current="page"` en la ruta activa.

### 2. Tablas y Gestión de Registros
- **Implementación actual:** Todas las tablas de `/admin` (`ArriendosManager`, `VouchersManager`, `ReajustesManager`, `ContratosRenovacionesManager`, `PropietariosManager`, `WorkOrdersManager`, `UsersAndRolesManager`, etc.) se construyen con `<table>` HTML directo dentro de `div.bg-card.border.rounded-2xl.overflow-hidden > div.overflow-x-auto`. El primitivo `src/components/ui/table.tsx` tiene **0 imports** en `/admin`.
- **Patrón visual recurrente:** cabecera `bg-muted/40 text-muted-foreground uppercase tracking-wider text-[11px] font-semibold border-b`, cuerpo `divide-y divide-border text-xs`, filas con `hover:bg-muted/30`.
- **Módulo piloto Arriendos (`/admin/arriendos`):** ofrece dos vistas alternables (`Vista Propiedades` ejecutiva de 8 columnas con checkbox de selección, ícono de tipo, badges de auditoría/OT y estado; y `Vista Matriz` de hasta 25 columnas personalizables persistidas en `localStorage`), más paginación cliente (`10/25/50/100`) y exportación Excel.
- **Inconsistencias detectadas:**
  - En Arriendos, las filas completas son clicables (`<tr onClick={...}>`) para abrir la ficha, sin soporte de teclado ni rol interactivo; además `Vista Propiedades` muestra la ubicación literal fija `"Talca, Maule"` bajo la dirección.
  - El módulo Propiedades (`/admin`) no usa tabla sino una grilla de tarjetas fotográficas con overlay oscuro translúcido para inmuebles no disponibles.
  - La alineación de columnas numéricas varía entre módulos y rara vez aplica `tabular-nums`.

### 3. Botones y Acciones
- **Dos sistemas paralelos:**
  1. **`@/components/ui/button` (Base UI + CVA):** 16 imports en `/admin` (usado principalmente en `/admin/page.tsx`, `PropertyForm`, `DeletePropertyModal`, `oficinas`, `contenido`). Altura base `h-8` (`32px`), texto `text-sm`, foco `focus-visible:ring-3 focus-visible:ring-ring/50`. En `/admin/page.tsx` se sobrescribe a `rounded-full px-6`.
  2. **Botones `<button>` nativos ad-hoc:** dominantes en Arriendos, Vouchers, Reajustes, Dashboard y Órdenes de Trabajo. Primario: `px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold shadow-md`. Secundario: `px-3.5 py-2 rounded-xl border border-border bg-card hover:bg-muted text-foreground text-xs font-bold shadow-2xs`.
- **Acciones por fila:** botones solo-ícono compactos (`p-1.5 rounded-lg` en tablas de Arriendos/Vouchers vs `Button variant="ghost" size="icon" h-9 w-9 rounded-full` en Propiedades) coloreados por acción (`text-primary`, `text-blue-500`, `text-red-500`, `text-emerald-600`).
- **Estados inconsistentes:** los botones `<button>` nativos carecen mayoritariamente de estilo `focus-visible` explícito y estados `disabled` estandarizados, a diferencia de `ui/button`.

### 4. Filtros y Buscadores
Coexisten **3 patrones distintos** según el módulo:
- **Propiedades (`/admin`):** `AdminSearch` (`Input` de `ui/` sobrescrito a `rounded-full pl-10`, debounce `400ms`, sincronización por URL `?q=`) + tabs de disponibilidad (`bg-muted p-1 rounded-xl`) + contador pill (`rounded-full`).
- **Arriendos (`/admin/arriendos`):** buscador full-width `<input>` nativo (`py-2.5 text-xs rounded-xl`, filtrado instantáneo en memoria, placeholder genérico `"Buscar"`) + panel `bg-card border rounded-2xl p-3.5` con sub-barra de herramientas (ayuda, selector de columnas, archivadas, switch de vista), grilla de **5 `<select>` nativos en cascada** (`grid-cols-2 sm:grid-cols-5`) y barra inferior con pills de `Auditoría Física` + barra de progreso.
- **Vouchers (`/admin/vouchers`):** barra de filtros con dropdowns personalizados multi-selección (Meses, Empresas, Propietarios) con buscador interno, cierre por click-outside (`mousedown`) y botón de reseteo.

### 5. Formularios y Ventanas Modales
- **Formularios de página completa (`PropertyForm.tsx`):** secciones amplias (`bg-card border p-6 md:p-8 rounded-3xl shadow-sm`), campos con `@/components/ui/input`, `Label`, `Select` (Base UI), `RichTextEditor` (TipTap) e `ImageUploader` (drag & drop con compresión), más overlay modal bloqueante propio para estados `saving / success / error`.
- **Formularios en modal (`ContractEditModal.tsx`, `VoucherEditModal.tsx`, `WorkOrderFormModal.tsx`, etc.):** formularios densos con `<input>`, `<select>` y `<textarea>` nativos, combinados con dos componentes especializados de `src/components/ui/`: `ComboboxCustom` (select + modo texto libre) y `DatePickerField` (input flexible + calendario en portal). `ContractEditModal` (2.231 líneas) incluye modo Lectura/Edición, pestañas, navegación Anterior/Siguiente y flujo "Guardar y Siguiente".
- **Arquitectura modal actual:** existen **37 overlays `fixed inset-0`** implementados manualmente en `/admin` (con `z-50` o `z-[100]`, `bg-black/60 backdrop-blur-sm`, animaciones `animate-in fade-in zoom-in-95`). **Ninguno** utiliza un primitivo Dialog accesible (sin `role="dialog"`, sin `aria-modal="true"`, sin focus trap ni restauración de foco). Además persisten **25 llamadas a `window.confirm` / `window.alert`** (como confirmación de cambio de estado o eliminación en Arriendos y reporte en Dashboard).

### 6. Indicadores y Gráficos (`AccountingDashboard` y KPIs)
- **Sin librería de visualización:** no hay dependencias de gráficos en `package.json`; las visualizaciones son HTML/CSS y SVG manuales.
- **Gráfico de barras apiladas (`AccountingDashboard.tsx`):** altura fija `h-40` (`160px`), tope vertical fijo `MAX_CHART_VALUE = 60.000.000` (`$60M`), barras de máximo `20px` de ancho con colores hex hardcodeados (`#EF4444`, `#10B981`, `#CE1156`) y tooltip visible solo en `:hover` (inaccesible por teclado).
- **Donut de Vouchers (`AccountingDashboard.tsx`):** SVG de `112×112px` (`w-28 h-28`) con trazo `#CE1156`, pero con `strokeDashoffset="30"` y etiqueta `"100% Recaudado"` **estáticos en el código** (no calculados dinámicamente desde la proporción real de pagados vs pendientes).
- **Otros indicadores:** barra de progreso lineal (`h-1.5` / `h-2 rounded-full`) en Dashboard y en Auditoría Física de Arriendos; tarjeta de texto resumen con cifras inline coloreadas (`emerald`/`rose`).

### 7. Componentes Reutilizables (`src/components/ui/*` y `src/components/*`)
| Archivo | Uso real en `/admin` | Compartido con público / Oficina Virtual |
|---|---|---|
| `ui/button.tsx` | 16 imports (Propiedades, Oficinas, Contenido, DeletePropertyModal) | **Sí** (público + Oficina Virtual) |
| `ui/badge.tsx` | 3 imports (Propiedades, ImageUploader) | **Sí** (público) |
| `ui/input.tsx` | 3 imports (AdminSearch, PropertyForm, Contenido) | **Sí** (público + Oficina Virtual) |
| `ui/label.tsx` | 2 imports (PropertyForm, Contenido) | **Sí** (público + Oficina Virtual) |
| `ui/DatePickerField.tsx` | 3 imports (ContractEditModal, Contratos, WorkOrderForm) | No |
| `ui/ComboboxCustom.tsx` | 1 import (ContractEditModal) | No |
| `ui/dropdown-menu.tsx` | 1 import | No |
| `ui/select.tsx` | Solo vía `PropertyForm.tsx` | No directo |
| `ui/card.tsx`, `ui/table.tsx`, `ui/textarea.tsx`, `ui/toggle.tsx` | **0 imports** directos en `app/admin` y `components/admin` (`textarea` usado en público; `toggle` solo en `RichTextEditor`) | `textarea` **Sí** (público) |
| `PropertyForm.tsx`, `ImageUploader.tsx`, `RichTextEditor.tsx` | Usados en rutas admin (ubicados en `src/components/` raíz) | No directo, pero importan `ui/*` compartidos |

## Do's and Don'ts

### Do:
- **Do** preservar el color corporativo **Magenta NyS (`#CE1156`)** y los logotipos oficiales (`public/logo-nys.png`, `public/logo.png`, `public/logo-white.png`) como anclas de identidad del panel administrativo.
- **Do** mantener intactas las reglas `@media print` para `#voucher-printable-card` y todos los formatos de vouchers, recibos, liquidaciones y PDFs generados.
- **Do** considerar las brechas documentadas de `globals.css`, contraste en modo oscuro y falta de aislamiento antes de diseñar cualquier token futuro para `/admin`.
- **Do** tratar `PRODUCT.md` como restricción superior: toda evolución futura deberá aislar estilos, tokens y componentes bajo el ámbito exclusivo de `/admin` sin tocar el sitio público ni `/oficina-virtual`.

### Don't:
- **Don't** modificar variables en `:root`, `.dark` o `@theme inline` dentro de `src/app/globals.css` para ajustar `/admin`, ya que afectan directamente el sitio público y la Oficina Virtual.
- **Don't** editar los primitivos compartidos `src/components/ui/button.tsx`, `input.tsx`, `label.tsx`, `badge.tsx` o `textarea.tsx` ni `ThemeProvider.tsx` de forma global cuando se intervenga `/admin`.
- **Don't** asumir que `rounded-xl`/`rounded-2xl`/`rounded-3xl` hoy producen radios de `12px`–`24px` mientras siga vigente `--radius: 0.1rem` en `globals.css`.
- **Don't** usar `#CE1156` (`text-primary`) directamente como texto pequeño sobre superficies oscuras `#1E293B` (`2.67:1`) o `#0F172A` (`3.26:1`).

## Estilos Compartidos con la Web Pública y Riesgos de Aislamiento

Este inventario documenta exactamente qué archivos actuales representan un riesgo de propagación visual hacia `/` (sitio público) y `/oficina-virtual` (Oficina Virtual de Clientes) si se modifican sin aislamiento previo:

| Recurso compartido | Nivel de riesgo | Qué afecta fuera de `/admin` | Detalle técnico del acoplamiento |
|---|---|---|---|
| `src/app/globals.css` | **Crítico** | Todo el sitio público y `/oficina-virtual` | Único CSS raíz. Define `:root`, `.dark`, `@theme inline`, `--radius: 0.1rem`, `@layer base` y `@media print`. Cualquier cambio aquí altera toda la aplicación. |
| `src/app/layout.tsx` | **Crítico** | Todo el sitio público y `/oficina-virtual` | Carga `Inter`, aplica `bg-background text-foreground` en `<body>` y envuelve toda la app en `ThemeProvider`. |
| `src/components/ThemeProvider.tsx` | **Alto** | Sitio público, `/oficina-virtual` y `/admin` | Comparte una sola clave `localStorage("theme")` y la clase `.dark` en `<html>`. Cambiar tema en `/admin` cambia el tema persistido del sitio público en el mismo navegador. |
| `src/components/ui/button.tsx`, `input.tsx`, `label.tsx`, `badge.tsx`, `textarea.tsx` | **Alto** | Formularios y vistas en `(public)` y `oficina-virtual` | Importados directamente por páginas públicas (`/contacto`, `/publicar`, `/solicitud`, `PropertyCard`) y por `/admin` (`Propiedades`, `PropertyForm`, `AdminSearch`). |
| `src/components/PropertyForm.tsx`, `ImageUploader.tsx`, `RichTextEditor.tsx` | **Medio** | Sin uso público directo hoy, pero acoplados a `ui/*` | Residen en `src/components/` raíz e importan `ui/button`, `ui/badge`, `ui/input`, `ui/label`, `ui/select` y `ui/toggle`. |

## Línea Base de Accesibilidad (Referencia WCAG 2.2 AA)

Evaluación técnica del estado actual de `/admin` tomando **WCAG 2.2 Nivel AA** como marco de referencia:

### 1. Contraste de Color (SC 1.4.3 — mínimo `4.5:1` texto normal / `3:1` texto grande) y No Textual (SC 1.4.11 — mínimo `3:1`)
| Combinación actual | Ratio medido | Estado WCAG 2.2 AA | Dónde ocurre hoy en `/admin` |
|---|---|---|---|
| `#FFFFFF` sobre `#CE1156` (Primary button / sidebar activo) | **5.47:1** | Cumple (texto normal y UI) | Botones primarios, ítem activo del sidebar. |
| `#1E293B` sobre `#FFFFFF` (Foreground Light) | **14.68:1** | Cumple (AAA) | Texto principal en modo claro. |
| `#F8FAFC` sobre `#1E293B` (Foreground Dark en Card) | **14.08:1** | Cumple (AAA) | Texto principal en modo oscuro. |
| `#64748B` sobre `#FFFFFF` (Muted Foreground en blanco) | **4.76:1** | Cumple (justo sobre 4.5:1) | Subtítulos sobre fondo blanco puro. |
| `#94A3B8` sobre `#1E293B` (Muted Foreground en Card Dark) | **5.70:1** | Cumple | Subtítulos sobre tarjetas oscuras. |
| `#64748B` sobre `#F1F5F9` (Muted Foreground en Muted Light) | **4.34:1** | **Falla (< 4.5:1)** | Cabeceras de tabla `bg-muted/40`, tabs, títulos de grupo en sidebar (`text-muted-foreground/70` baja a ~`2.9:1`). |
| `#94A3B8` sobre `#334155` (Muted Foreground en Muted Dark) | **4.04:1** | **Falla (< 4.5:1)** | Etiquetas y controles dentro de superficies `bg-muted` en modo oscuro. |
| `#EF4444` sobre `#FFFFFF` (`text-destructive` Light) | **3.76:1** | **Falla texto normal** | Botón `Salir` del sidebar, alertas de error en claro. |
| `#EF4444` sobre `#1E293B` (`text-destructive` Dark) | **3.89:1** | **Falla texto normal** | Botón `Salir` y errores en tarjetas oscuras. |
| `#CE1156` sobre `#0F172A` (`text-primary` en fondo Dark) | **3.26:1** | **Falla texto normal** | Enlaces/etiquetas `text-primary` sobre fondo oscuro. |
| `#CE1156` sobre `#1E293B` (`text-primary` en Card Dark) | **2.67:1** | **Falla texto y UI (< 3:1)** | `NyS Admin`, badge de rol, encabezados `Total a Pagar`, links `Ajustar columnas` en modo oscuro. |
| `#FFFFFF` sobre `#26C6DA` (`--secondary` Light) | **2.06:1** | **Falla severo** | Token `--secondary` declarado en `:root`. |
| `#E2E8F0` sobre `#FFFFFF` (`--border` / `--input` Light) | **1.23:1** | **Falla SC 1.4.11 (< 3:1)** | Bordes de inputs, selects y checkboxes en modo claro. |

### 2. Semántica, Teclado, Foco y Tamaño de Objetivo (WCAG 2.2 AA)
- **Modales sin semántica ni gestión de foco (SC 4.1.2, 2.1.2, 2.4.3):** 37 overlays `fixed inset-0` construidos con `<div>`, con **0** ocurrencias de `role="dialog"` o `aria-modal="true"`, sin focus trap y sin retorno de foco al disparador al cerrar.
- **Ausencia de atributos ARIA (SC 4.1.2, 4.1.3):** **0** usos de `aria-label`, `aria-live`, `aria-expanded`, `aria-current` o `aria-describedby` en los 67 archivos de `/admin`. Botones solo-ícono dependen de `title` (y algunos, como el botón `X` del drawer móvil en `AdminSidebarClient`, no tienen ni `title` ni `aria-label`). Alertas y toasts de estado no anuncian cambios vía `aria-live`.
- **Interacción dependiente del puntero (SC 2.1.1, 1.4.13):** filas de tabla `<tr>` clicables sin activación por teclado (`ArriendosManager`); tooltips del sidebar colapsado y del gráfico de barras en `AccountingDashboard` accesibles únicamente por `:hover`.
- **Jerarquía de encabezados y landmarks (SC 1.3.1):** `AdminSidebarClient` omite `<nav>` en la lista de módulos; `/admin/page.tsx` salta de `<h1>` directamente a `<h3>` en tarjetas; múltiples `<select>` de filtros en Arriendos tienen `<label>` visual sin asociación `htmlFor`/`id`.
- **Foco visible (SC 2.4.7 / 2.4.11):** los controles HTML ad-hoc utilizan `focus:outline-none focus:ring-2 focus:ring-primary/20` (anillo al 20% de opacidad, contraste muy bajo).
- **Legibilidad y micro-tipografía (SC 1.4.4):** 538 ocurrencias de texto inferior a `12px` (`8px`–`11px`) dificultan la lectura prolongada en jornadas extensas.
- **Tamaño de objetivo (SC 2.5.8 — mínimo `24×24px`):** checkboxes de `16×16px` (`w-4 h-4`) y botones de acción compactos (`p-1.5` con ícono `16px`) se ubican en el límite o por debajo del mínimo recomendado cuando están adyacentes.
- **Movimiento reducido (SC 2.3.3):** animaciones `animate-in`, `transition-all` y `group-hover:scale-105` no contemplan desactivación explícita con `prefers-reduced-motion`.

## Catálogo de Inconsistencias Visuales y Técnicas Detectadas

| # | Área | Inconsistencia actual observada | Evidencia en código |
|---|---|---|---|
| 1 | **Radio de bordes** | `--radius: 0.1rem` neutraliza `rounded-xl/2xl/3xl` (~2–3.5px reales) mientras `rounded-full` (202 usos) crea píldoras totalmente redondas. | `src/app/globals.css:73`, 660 usos de `rounded-lg..3xl` vs 202 de `rounded-full`. |
| 2 | **Botones y buscadores** | Propiedades (`/admin`) usa `ui/button` + `AdminSearch` en forma `rounded-full`; Arriendos/Vouchers usan `<button>`/`<input>` nativos en `rounded-xl` con diferente altura y padding. | `src/app/admin/page.tsx`, `AdminSearch.tsx` vs `ArriendosManager.tsx`. |
| 3 | **Aislamiento de estilos** | `/admin` no tiene hoja de estilos, scope CSS ni tokens propios; comparte 100% de `globals.css`, `ThemeProvider` y 5 primitivos `ui/*` con el sitio público y Oficina Virtual. | `src/app/globals.css`, `src/app/layout.tsx`, `src/components/ui/*`. |
| 4 | **Modo oscuro incompleto** | `.dark` omite `--sidebar*`, `--destructive` y `--chart-1..5`; `/admin/login` está fijo en tema claro; `text-primary` falla contraste sobre `#1E293B`; existen 23 `bg-white` en `/admin`. | `src/app/globals.css:95-113`, `src/app/admin/login/page.tsx`. |
| 5 | **Navegación y código legado** | `AdminNavbarClient.tsx` (705 líneas) sigue en el repo sin uso; `/admin/clientes` no está enlazado en `AdminSidebarClient`; el toggle de tema está duplicado en topbar y sidebar; 5 badges usan clase inválida `py-0.2`. | `AdminSidebarClient.tsx`, `AdminNavbarClient.tsx`. |
| 6 | **Doble padding de layout** | `<main>` aplica `p-4 sm:p-6 lg:p-8`, pero `/admin/page.tsx` y `AccountingDashboard.tsx` vuelven a aplicar padding y `max-w-*`, reduciendo espacio útil frente a Arriendos/Vouchers. | `AdminSidebarClient.tsx:764`, `src/app/admin/page.tsx:59`, `AccountingDashboard.tsx:80`. |
| 7 | **Primitivos UI sin adopción** | `ui/table`, `ui/card`, `ui/textarea` no se importan en `/admin`; cada módulo reimplementa tablas, tarjetas, filtros y 37 modales con estilos ligeramente distintos. | Auditoría de 67 archivos en `src/app/admin` y `src/components/admin`. |
| 8 | **Tokens tipográficos rotos** | `globals.css` referencia `--font-sans` (autorreferente) y `--font-geist-mono` (no cargado), mientras `Inter` se inyecta por clase directa en `<body>`. | `src/app/globals.css:8-10`, `src/app/layout.tsx:6,144`. |
| 9 | **Semántica de colores dispersa** | Estados de negocio mezclan `emerald`/`green`, `amber`/`yellow`/`orange`, `destructive`/`rose`/`red` y hex literales sin tokens semánticos consistentes. | 67 archivos admin (`emerald`: 362, `amber`: 300, `rose`: 89, `red`: 52). |
| 10 | **Diálogos nativos vs modales** | Conviven 37 modales custom con 25 llamadas a `window.confirm`/`window.alert` (ej. cambio de estado y borrado en Arriendos; descarga de reporte en Dashboard). | `ArriendosManager.tsx:175,508`, `AccountingDashboard.tsx:99`, `DeletePropertyModal.tsx:33`. |
| 11 | **Gráficos con valores fijos** | El donut de `AccountingDashboard` tiene `strokeDashoffset="30"` y `"100% Recaudado"` fijos; el gráfico de barras fija tope `$60M` y colores hex directos. | `AccountingDashboard.tsx:77,233-249,331-350`. |
| 12 | **Accesibilidad WCAG 2.2 AA** | 0 atributos `role="dialog"`, `aria-modal` o `aria-label` en todo `/admin`; filas clicables sin teclado; 538 textos `< 12px`; fallas de contraste en dark/muted/borders. | Escaneo completo de los 67 archivos `.tsx` administrativos. |
