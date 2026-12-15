# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Personal interno de **NyS Residencial** (`NyS Negocios y Soluciones Inmobiliarias`) que opera diariamente el **Panel Administrativo interno (`/admin` y sus subrutas)**, organizado por roles:

- **Superadmin:** control total del sistema, usuarios, permisos y configuración.
- **Comercial:** gestión de inventario de propiedades, publicación, portafolio PDF y solicitudes.
- **Contabilidad:** administración de arriendos, contratos, vouchers/recibos mensuales, reajustes, recaudación, propietarios/asignatarios y control financiero.
- **Mantencion:** emisión y seguimiento de Órdenes de Trabajo, generación de PDF y directorio de maestros/contratistas.

**Situación y tarea principal:** operación intensiva en computadores de escritorio durante la jornada laboral, gestionando altos volúmenes de registros (propiedades, contratos, liquidaciones mensuales, saldos, reajustes y mantenciones) donde cada segundo, clic y dato mal interpretado tiene impacto operativo directo.

**Fuera de alcance:** los visitantes del sitio público (`/`, `/propiedades`, `/nosotros`, `/equipo`, `/contacto`, `/publicar`, `/solicitud`) y los usuarios de la Oficina Virtual de Clientes (`/oficina-virtual`) quedan completamente excluidos de esta iniciativa.

## Product Purpose

Centralizar en una única plataforma administrativa interna (`/admin`) la operación completa de corretaje, administración de arriendos, recaudación/vouchers, reajustes contractuales, propietarios/asignatarios, mantención y gestión de contenidos de NyS Residencial.

**Qué significa el éxito:**
- Mejorar la facilidad de uso, claridad de la información, legibilidad y rapidez de las operaciones diarias.
- Reducir clics y fricción operativa al trabajar con grandes volúmenes de datos, sin generar sobrecarga visual.
- Conservar intactas todas las funcionalidades, cálculos, documentos y reglas de negocio actuales.

## Positioning

Plataforma corporativa integral que unifica en un solo sistema interno **corretaje + administración de arriendos + liquidación de vouchers/recaudación + gestión de mantención** para múltiples sociedades propietarias (`OwnerCompany`) y administradoras (`ManagementCompany`, como NyS y Administración Sunrise).

Debe operar como una herramienta corporativa moderna, profesional, confiable e intuitiva que transmita **orden, precisión, seguridad y eficiencia** para el equipo administrativo y contable.

## Operating Context

- **Entorno de uso:** uso intensivo principalmente en computadores de escritorio, manteniendo una adaptación correcta a otras resoluciones cuando se requiere consulta o trabajo en pantallas menores.
- **Módulos bajo `/admin`:**
  - Piloto inicial definido: **Propiedades** (`/admin`, `/admin/propiedades/*`) y **Arriendos / Inmuebles** (`/admin/arriendos`).
  - Resto del ecosistema administrativo: Vouchers / Recibos (`/admin/vouchers`), Reajustes (`/admin/reajustes`), Contratos y Renovaciones (`/admin/contratos`), Propietarios / Asignatarios (`/admin/propietarios`), Órdenes de Trabajo (`/admin/ordenes-trabajo`), Dashboard Contable (`/admin/dashboard`), Portafolio PDF (`/admin/portafolio`), Oficina Virtual • Clientes (`/admin/clientes`), Solicitudes (`/admin/solicitudes`), Carrusel (`/admin/carrusel`), Contenidos Web (`/admin/contenido`), Oficinas (`/admin/oficinas`), Correos (`/admin/correos`), Datos y Exportación (`/admin/datos`), Usuarios y Roles (`/admin/usuarios`).
- **Documentos y rituales operativos críticos:** auditoría de contratos contra respaldo físico, emisión mensual de vouchers y recibos en PDF/correo, cálculo y notificación de reajustes, liquidaciones y resúmenes para propietarios, emisión de Órdenes de Trabajo en PDF con datos bancarios de contratistas, exportación a Excel y dossier comercial PDF.

## Capabilities and Constraints

Las siguientes restricciones obligatorias **prevalecen sobre cualquier recomendación de Impeccable o UI/UX Pro Max**:

1. **Alcance estricto (`/admin` únicamente):** limitar todas las modificaciones exclusivamente al panel administrativo (`/admin` y sus subrutas). No modificar el sitio público ni la Oficina Virtual de Clientes (`/oficina-virtual`), ni directa ni indirectamente.
2. **Aislamiento total del sistema de diseño administrativo:** aislar estilos, componentes y tokens de diseño de `/admin` respecto del resto de la aplicación para evitar cualquier efecto colateral visual en las interfaces públicas y de clientes.
3. **Preservación funcional completa:** mantener todas las funcionalidades, campos, filtros, columnas, botones y acciones existentes.
4. **Cero cambios en lógica ni infraestructura:** no modificar lógica de negocio, cálculos financieros, Supabase, Edge Functions, endpoints/API, Prisma, autenticación ni matriz de roles y permisos.
5. **Preservación documental:** conservar intactos los formatos existentes de vouchers, recibos, documentos y PDFs generados.
6. **Prioridad operativa sobre estética decorativa:** priorizar facilidad de uso, claridad, legibilidad, eficiencia operativa y reducción de clics por encima de la estética.
7. **Movimiento y rendimiento:** incorporar únicamente animaciones sutiles y funcionales; evitar dependencias innecesarias y preservar el rendimiento.
8. **Convenciones de dominio (Chile / multi-sociedad):** preservar terminología y convenciones locales (UF, CLP, RUT, IPC, reajustes, gastos comunes, saldos arrastrados, órdenes de trabajo) y la operación multi-sociedad propietaria/administradora.
9. **Seguridad de datos en pruebas:** no realizar pruebas que modifiquen datos reales de clientes o registros contables.
10. **Gobernanza y flujo de trabajo:**
    - Trabajar de forma progresiva, comenzando con **Propiedades** y **Arriendos** como módulo piloto.
    - Solicitar aprobación explícita antes de implementar cambios.
    - No realizar commits, push ni despliegues en producción sin autorización.
    - Etapa actual autorizada: únicamente documentación y análisis (sin modificar código funcional).

## Brand Commitments

- **Identidad corporativa vinculante:** mantener el nombre, la identidad corporativa, el color principal y los logotipos oficiales de **NyS Residencial** (`public/logo-nys.png`, `public/logo.png`, `public/logo-white.png`), así como el soporte de logotipos de empresas administradoras (`ManagementCompany.logoUrl`) en documentos emitidos.
- **Temas claro y oscuro:** garantizar una experiencia consistente en ambos modos (`light` y `dark`).

## Evidence on Hand

- **Código fuente productivo:** aplicación Next.js (`src/app/admin/`, `src/components/admin/`, `src/lib/permissions-config.ts`, `prisma/schema.prisma`) con 17 rutas administrativas activas y sistema RBAC implementado.
- **Activos oficiales de marca:** `public/logo-nys.png`, `public/logo.png`, `public/logo-white.png`, `public/icon.png`, `public/favicon.ico`.
- **Datos reales:** los registros en base de datos corresponden a operación real y no deben alterarse en pruebas; no fabricar métricas, testimonios ni datos ficticios.

## Product Principles

1. **Eficiencia y claridad por sobre la ornamentación:** cada pantalla debe facilitar el escaneo rápido de información densa y reducir clics en las tareas repetitivas.
2. **Aislamiento absoluto del entorno administrativo:** ninguna mejora en `/admin` puede alterar estilos, componentes ni comportamientos del sitio público o la Oficina Virtual.
3. **Continuidad operacional sin regresiones:** la modernización es estrictamente de interfaz y experiencia administrativa; la lógica de negocio, permisos, cálculos y PDFs son intocables.
4. **Ergonomía sostenida en escritorio (claro y oscuro):** diseñar para jornadas prolongadas con contraste consistente en ambos temas y movimiento mínimo estrictamente funcional.
5. **Despliegue incremental y controlado:** avanzar módulo por módulo desde el piloto (**Propiedades** y **Arriendos**) con aprobación previa antes de tocar código funcional.

## Accessibility & Inclusion

- **Prioridad ergonómica:** alta legibilidad para grandes volúmenes de información en escritorio, consistencia total en modo claro y modo oscuro, y adaptación correcta a otras resoluciones sin pérdida de funcionalidad.
- **Movimiento controlado:** únicamente animaciones sutiles y funcionales para evitar fatiga o sobrecarga visual.
- **Decisión abierta:** no se ha fijado aún un estándar formal de certificación externa (ej. nivel WCAG específico más allá de legibilidad, contraste y usabilidad operativa).
