'use client';

import React, { useState, useEffect, useSyncExternalStore } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import {
  Building,
  Printer,
  Image as ImageIcon,
  FileText,
  MessageSquare,
  FileSpreadsheet,
  Receipt,
  MapPin,
  Shield,
  ExternalLink,
  Sun,
  Moon,
  LogOut,
  Menu,
  X,
  Globe,
  LayoutDashboard,
  Mail,
  ShieldCheck,
  CalendarClock,
  Layers,
  PanelLeftClose,
  PanelLeftOpen,
  Wrench,
  TrendingUp,
  Scale,
  Palette,
  Calculator,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAdminTheme } from '@/components/admin/AdminThemeProvider';
import { AdminTooltip } from '@/components/admin/ui/AdminTooltip';
import { ProfileThemePicker } from '@/components/admin/ProfileThemePicker';
import { PermissionsMatrix } from '@/lib/permissions-config';

interface AdminSidebarProps {
  children: React.ReactNode;
  currentUser?: {
    name: string;
    email: string;
    roleName: string;
    isSuperadmin: boolean;
    permissions: PermissionsMatrix;
  } | null;
}

interface NavItem {
  key: string;
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  description: string;
  badge?: string;
}

interface NavGroup {
  id: string;
  name: string;
  items: NavItem[];
}

const SIDEBAR_STORAGE_KEY = 'nys-admin-sidebar-collapsed';
const SIDEBAR_EVENT = 'nys-admin-sidebar-change';

function subscribeSidebarState(callback: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === SIDEBAR_STORAGE_KEY) callback();
  };
  window.addEventListener('storage', onStorage);
  window.addEventListener(SIDEBAR_EVENT, callback);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(SIDEBAR_EVENT, callback);
  };
}

function readSidebarCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function AdminSidebarClient({ children, currentUser }: AdminSidebarProps) {
  const pathname = usePathname();
  const { adminTheme, toggleAdminTheme, isMounted } = useAdminTheme();
  const [isThemePickerOpen, setIsThemePickerOpen] = useState(false);

  // Estados: Colapso de sidebar desktop (persistido) y Drawer móvil (se cierra automáticamente al cambiar ruta)
  const isCollapsed = useSyncExternalStore(
    subscribeSidebarState,
    readSidebarCollapsed,
    () => false
  );
  const [mobileOpenPath, setMobileOpenPath] = useState<string | null>(null);
  const isMobileOpen = mobileOpenPath === pathname;

  const setIsMobileOpen = (open: boolean) => {
    setMobileOpenPath(open ? pathname : null);
  };

  // Guardar preferencia de colapso
  const toggleCollapse = () => {
    const next = !readSidebarCollapsed();
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
    } catch {
      // Ignorar
    }
    window.dispatchEvent(new Event(SIDEBAR_EVENT));
  };

  // Permitir cerrar drawer móvil con tecla Escape (WCAG 2.2 AA)
  useEffect(() => {
    if (!isMobileOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileOpenPath(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileOpen]);

  // Si estamos en login administrativo, renderizar directo sin layout
  if (pathname?.startsWith('/admin/login')) {
    return <div className="min-h-screen">{children}</div>;
  }

  // Verificación de permisos según rol (conservada exactamente igual)
  function hasPermission(key: string): boolean {
    if (!currentUser) {
      return (
        key !== 'usuarios' &&
        key !== 'vouchers' &&
        key !== 'arriendos' &&
        key !== 'contratos' &&
        key !== 'reajustes' &&
        key !== 'ordenes_trabajo' &&
        key !== 'presupuestos' &&
        key !== 'conciliacion'
      );
    }
    if (currentUser.isSuperadmin) return true;

    // Conciliación Caja Chica: solo visible para Superadmin o si se habilita explícitamente
    if (key === 'conciliacion') {
      return Boolean(currentUser.permissions?.conciliacion?.view);
    }

    // Módulo de Mantención (exclusivo para Mantencion o quien tenga permiso explícito)
    if (key === 'ordenes_trabajo') {
      const explicit = currentUser.permissions?.[key]?.view;
      if (explicit !== undefined) return Boolean(explicit);
      const roleLower = currentUser.roleName?.toLowerCase() || '';
      const isMantencion = roleLower.includes('mantencion') || roleLower.includes('mantención');
      return Boolean(isMantencion);
    }

    if (key === 'presupuestos') {
      const explicit = currentUser.permissions?.presupuestos?.view;
      if (explicit !== undefined) return Boolean(explicit);
      const roleLower = currentUser.roleName?.toLowerCase() || '';
      const isMantencion = roleLower.includes('mantencion') || roleLower.includes('mantención');
      return Boolean(isMantencion || currentUser.permissions?.ordenes_trabajo?.view);
    }

    // Módulos contables (respetan el permiso explícito si está configurado, sino fallback por rol)
    if (
      key === 'dashboard' ||
      key === 'vouchers' ||
      key === 'arriendos' ||
      key === 'contratos' ||
      key === 'reajustes' ||
      key === 'propietarios' ||
      key === 'datos' ||
      key === 'correos' ||
      key === 'contabilidad'
    ) {
      const explicit = currentUser.permissions?.[key]?.view;
      if (explicit !== undefined) return Boolean(explicit);
      const isContabilidad = currentUser.roleName?.toLowerCase().includes('contabilidad');
      return Boolean(isContabilidad);
    }

    const modPerm = currentUser.permissions?.[key];
    return Boolean(modPerm?.view);
  }

  // Definición de grupos y enlaces del sistema (100% conservados)
  const rawGroups: NavGroup[] = [
    {
      id: 'mantencion',
      name: 'Mantención',
      items: [
        {
          key: 'ordenes_trabajo',
          name: 'Órdenes de Trabajo',
          href: '/admin/ordenes-trabajo',
          icon: Wrench,
          description: 'Emisión de órdenes de trabajo, PDF y directorio de maestros',
        },
        {
          key: 'presupuestos',
          name: 'Presupuestos',
          href: '/admin/presupuestos',
          icon: Calculator,
          description: 'Informes de reparación, catálogo de ítems y PDF',
        },
      ],
    },
    {
      id: 'finanzas',
      name: 'Finanzas & Arriendos',
      items: [
        {
          key: 'dashboard',
          name: 'Dashboard Contable',
          href: '/admin/dashboard',
          icon: LayoutDashboard,
          description: 'Métricas, recaudación mensual y proyección',
        },
        {
          key: 'arriendos',
          name: 'Propiedades y Arriendos',
          href: '/admin/arriendos',
          icon: Building,
          description: 'Contratos, valores base y cartera activa',
        },
        {
          key: 'contratos',
          name: 'Contratos y Renovaciones',
          href: '/admin/contratos',
          icon: CalendarClock,
          description: 'Control preventivo de vigencias y cláusulas',
        },
        {
          key: 'reajustes',
          name: 'Reajustes',
          href: '/admin/reajustes',
          icon: TrendingUp,
          description: 'Reajustes semestrales por tasa, IPC y notificaciones',
        },
        {
          key: 'vouchers',
          name: 'Vouchers y Recibos',
          href: '/admin/vouchers',
          icon: Receipt,
          description: 'Liquidaciones mensuales y control de pagos',
        },
        {
          key: 'propietarios',
          name: 'Propietarios',
          href: '/admin/propietarios',
          icon: ShieldCheck,
          description: 'Gestión de Asignatarios, RUT y cartera',
        },
        {
          key: 'conciliacion',
          name: 'Conciliación Caja Chica',
          href: '/admin/contabilidad/conciliacion',
          icon: Scale,
          description: 'Conciliación mensual Caja Chica (.xlsx) vs FORBI (.pdf)',
        },
      ],
    },
    {
      id: 'herramientas',
      name: 'Herramientas & Datos',
      items: [
        {
          key: 'datos',
          name: 'Carga de Datos (Excel)',
          href: '/admin/datos',
          icon: FileSpreadsheet,
          description: 'Importar y exportar la base completa',
        },
        {
          key: 'correos',
          name: 'Notificaciones',
          href: '/admin/correos',
          icon: Mail,
          description: 'Vouchers, reajustes, administraciones y envíos',
        },
      ],
    },
    {
      id: 'gestion_inmobiliaria',
      name: 'Gestión Inmobiliaria',
      items: [
        {
          key: 'propiedades',
          name: 'Portafolio Web',
          href: '/admin',
          icon: Layers,
          description: 'Inmuebles públicos en venta y arriendo',
        },
        {
          key: 'solicitudes',
          name: 'Solicitudes Web',
          href: '/admin/solicitudes',
          icon: MessageSquare,
          description: 'Consultas de contacto y captación',
        },
        {
          key: 'portafolio',
          name: 'Portafolio PDF',
          href: '/admin/portafolio',
          icon: Printer,
          description: 'Generación de catálogos en PDF',
        },
      ],
    },
    {
      id: 'sitio_web',
      name: 'Sitio Web Público',
      items: [
        {
          key: 'contenido',
          name: 'Contenido y Equipo',
          href: '/admin/contenido',
          icon: FileText,
          description: 'Textos institucionales y miembros del equipo',
        },
        {
          key: 'carrusel',
          name: 'Carrusel Principal',
          href: '/admin/carrusel',
          icon: ImageIcon,
          description: 'Imágenes del hero del portal',
        },
        {
          key: 'oficinas',
          name: 'Oficinas y Sucursales',
          href: '/admin/oficinas',
          icon: MapPin,
          description: 'Sedes y mapas de contacto',
        },
      ],
    },
    {
      id: 'sistema',
      name: 'Sistema & Seguridad',
      items: [
        {
          key: 'usuarios',
          name: 'Usuarios y Roles',
          href: '/admin/usuarios',
          icon: Shield,
          description: 'Control de accesos y matriz de permisos',
        },
      ],
    },
  ];

  // Filtrar grupos con permisos activos
  const visibleGroups = rawGroups
    .map((g) => ({
      ...g,
      items: g.items.filter((item) => hasPermission(item.key)),
    }))
    .filter((g) => g.items.length > 0);

  // Determinar la vista activa actual para el Breadcrumb superior
  const currentItem = visibleGroups
    .flatMap((g) => g.items.map((i) => ({ ...i, groupName: g.name })))
    .find((item) => {
      if (item.href === '/admin') {
        return pathname === '/admin';
      }
      return pathname.startsWith(item.href);
    });

  // Iniciales del usuario
  const userInitials = currentUser?.name
    ? currentUser.name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((n) => n[0].toUpperCase())
        .join('')
    : 'US';

  const isDark = isMounted && adminTheme === 'dark';

  return (
    <div
      className="min-h-screen bg-[var(--adm-bg)] text-[var(--adm-ink)] flex print:block print:bg-white print:min-h-0"
      suppressHydrationWarning
    >
      {/* ========================================================================= */}
      {/* 1. SIDEBAR LATERAL IZQUIERDO (DESKTOP) */}
      {/* ========================================================================= */}
      <aside
        className={cn(
          'hidden lg:flex print:hidden flex-col fixed inset-y-0 left-0 z-40',
          'bg-[var(--adm-surface-subtle)] border-r border-[var(--adm-border)]',
          'transition-[width] duration-200 ease-out select-none',
          isCollapsed ? 'w-[68px]' : 'w-60'
        )}
      >
        {/* Header del Sidebar (Logo corporativo NyS) */}
        <div
          className={cn(
            'h-14 flex items-center border-b border-[var(--adm-border)] px-3.5 shrink-0',
            isCollapsed ? 'justify-center' : 'justify-between'
          )}
        >
          <Link
            href="/admin"
            className="adm-focus-ring flex items-center gap-2.5 rounded-[var(--adm-radius-sm)] py-1 group shrink-0"
            aria-label="Ir al inicio de NyS Admin"
          >
            <div className="relative h-7 w-9 shrink-0">
              <Image
                src="/logo-nys.png"
                alt="NyS Admin"
                fill
                priority
                unoptimized
                className="object-contain"
              />
            </div>
            {!isCollapsed && (
              <div className="flex flex-col">
                <span className="font-bold text-[14px] tracking-tight leading-tight text-[var(--adm-ink)] flex items-center gap-1">
                  <span>NyS</span>
                  <span className="text-[var(--adm-brand-text)]">Admin</span>
                </span>
                <span className="adm-aux-text font-medium leading-tight">
                  Gestión Corporativa
                </span>
              </div>
            )}
          </Link>
        </div>

        {/* Cuerpo de Enlaces de Navegación */}
        <nav
          aria-label="Navegación administrativa"
          className="adm-scrollbar flex-1 overflow-y-auto px-2.5 py-3.5 space-y-5"
        >
          {visibleGroups.map((group) => (
            <div key={group.id} className="space-y-1">
              {!isCollapsed ? (
                <div className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--adm-ink-muted)]">
                  {group.name}
                </div>
              ) : (
                <div className="h-px bg-[var(--adm-border)] mx-2 my-2" aria-hidden="true" />
              )}

              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const isActive =
                    item.href === '/admin'
                      ? pathname === '/admin'
                      : pathname.startsWith(item.href);
                  const ItemIcon = item.icon;

                  const linkEl = (
                    <Link
                      href={item.href}
                      aria-current={isActive ? 'page' : undefined}
                      aria-label={isCollapsed ? item.name : undefined}
                      className={cn(
                        'adm-focus-ring flex items-center gap-2.5 px-2.5 py-2 rounded-[var(--adm-radius-sm)] text-[13px] transition-colors duration-150',
                        isActive
                          ? 'bg-[var(--adm-brand)] text-[var(--adm-brand-foreground)] font-semibold shadow-[var(--adm-shadow-sm)]'
                          : 'text-[var(--adm-ink-secondary)] font-medium hover:text-[var(--adm-ink)] hover:bg-[var(--adm-surface-hover)]',
                        isCollapsed && 'justify-center px-0'
                      )}
                    >
                      <ItemIcon
                        className={cn(
                          'size-4 shrink-0',
                          isActive
                            ? 'text-[var(--adm-brand-foreground)]'
                            : 'text-[var(--adm-ink-muted)]'
                        )}
                      />

                      {!isCollapsed && (
                        <span className="flex-1 flex items-center justify-between min-w-0 gap-1.5">
                          <span className="truncate">{item.name}</span>
                          {item.badge && (
                            <span
                              className={cn(
                                'px-1.5 py-0.5 rounded-[var(--adm-radius-full)] text-[11px] font-semibold leading-none',
                                isActive
                                  ? 'bg-white/20 text-white'
                                  : 'bg-[var(--adm-warning-bg)] text-[var(--adm-warning-ink)] border border-[var(--adm-warning-border)]'
                              )}
                            >
                              {item.badge}
                            </span>
                          )}
                        </span>
                      )}
                    </Link>
                  );

                  return (
                    <li key={item.href}>
                      {isCollapsed ? (
                        <AdminTooltip content={item.name} side="right">
                          {linkEl}
                        </AdminTooltip>
                      ) : (
                        linkEl
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Footer del Sidebar (Perfil y Cerrar Sesión — sin duplicar toggle de tema) */}
        <div className="relative p-2.5 border-t border-[var(--adm-border)] space-y-2 shrink-0">
          {currentUser && (
            <>
              <ProfileThemePicker
                open={isThemePickerOpen}
                onClose={() => setIsThemePickerOpen(false)}
                anchorClassName={cn(
                  'absolute bottom-full mb-2',
                  isCollapsed ? 'left-2' : 'left-2.5'
                )}
              />
              <AdminTooltip
                content="Personalizar colores del perfil"
                side="right"
                disabled={!isCollapsed}
              >
                <button
                  type="button"
                  onClick={() => setIsThemePickerOpen((prev) => !prev)}
                  aria-expanded={isThemePickerOpen}
                  aria-label="Personalizar colores del perfil"
                  className={cn(
                    'adm-focus-ring w-full flex items-center gap-2.5 p-2 rounded-[var(--adm-radius-md)] bg-[var(--adm-surface)] border border-[var(--adm-border)] hover:border-[var(--adm-border-control)] hover:bg-[var(--adm-surface-hover)] text-left transition-colors cursor-pointer group',
                    isCollapsed && 'justify-center p-1.5'
                  )}
                >
                  <div
                    className="size-8 rounded-[var(--adm-radius-sm)] bg-[var(--adm-brand-tint)] text-[var(--adm-brand-tint-ink)] border border-[var(--adm-brand-tint-border)] flex items-center justify-center font-bold text-[12px] shrink-0"
                    title={`${currentUser.name} (${currentUser.roleName})`}
                  >
                    {userInitials}
                  </div>

                  {!isCollapsed && (
                    <>
                      <div className="min-w-0 flex-1">
                        <div className="text-[13px] font-semibold text-[var(--adm-ink)] truncate leading-tight">
                          {currentUser.name}
                        </div>
                        <div className="adm-aux-text font-medium truncate mt-0.5">
                          {currentUser.roleName}
                        </div>
                      </div>
                      <Palette
                        className="size-3.5 text-[var(--adm-ink-muted)] group-hover:text-[var(--adm-brand-text)] shrink-0 transition-colors"
                        aria-hidden="true"
                      />
                    </>
                  )}
                </button>
              </AdminTooltip>
            </>
          )}

          <form action="/admin/logout" method="POST">
            <AdminTooltip content="Cerrar sesión" side="right" disabled={!isCollapsed}>
              <button
                type="submit"
                aria-label="Cerrar sesión"
                className={cn(
                  'adm-focus-ring w-full flex items-center gap-2 px-2.5 py-2 rounded-[var(--adm-radius-sm)]',
                  'text-[13px] font-medium text-[var(--adm-danger-ink)] hover:bg-[var(--adm-danger-bg)]',
                  'transition-colors duration-150 cursor-pointer',
                  isCollapsed && 'justify-center px-0'
                )}
              >
                <LogOut className="size-4 shrink-0" aria-hidden="true" />
                {!isCollapsed && <span>Cerrar sesión</span>}
              </button>
            </AdminTooltip>
          </form>
        </div>
      </aside>

      {/* ========================================================================= */}
      {/* 2. DRAWER MÓVIL (PANTALLAS < LG) */}
      {/* ========================================================================= */}
      {isMobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menú de navegación administrativa"
          className="lg:hidden fixed inset-0 z-50 flex"
        >
          {/* Backdrop */}
          <div
            className="adm-animate-fade fixed inset-0 bg-[var(--adm-backdrop)] backdrop-blur-[2px]"
            onClick={() => setIsMobileOpen(false)}
          />

          {/* Panel lateral móvil */}
          <div className="relative w-72 max-w-[85vw] bg-[var(--adm-surface)] border-r border-[var(--adm-border)] h-full flex flex-col z-10 shadow-[var(--adm-shadow-md)]">
            {/* Header móvil */}
            <div className="h-14 flex items-center justify-between px-4 border-b border-[var(--adm-border)] shrink-0">
              <Link
                href="/admin"
                onClick={() => setIsMobileOpen(false)}
                className="flex items-center gap-2.5"
              >
                <div className="relative h-7 w-9 shrink-0">
                  <Image
                    src="/logo-nys.png"
                    alt="NyS Admin"
                    fill
                    unoptimized
                    className="object-contain"
                  />
                </div>
                <div className="flex flex-col">
                  <span className="font-bold text-[14px] text-[var(--adm-ink)] leading-tight">
                    NyS <span className="text-[var(--adm-brand-text)]">Admin</span>
                  </span>
                  <span className="adm-aux-text font-medium">
                    {currentUser?.roleName || 'Portal'}
                  </span>
                </div>
              </Link>
              <button
                type="button"
                onClick={() => setIsMobileOpen(false)}
                aria-label="Cerrar menú"
                className="adm-focus-ring inline-flex size-8 items-center justify-center rounded-[var(--adm-radius-sm)] text-[var(--adm-ink-secondary)] hover:text-[var(--adm-ink)] hover:bg-[var(--adm-surface-hover)] cursor-pointer transition-colors"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>

            {/* Lista de navegación móvil */}
            <nav
              aria-label="Navegación administrativa móvil"
              className="adm-scrollbar flex-1 overflow-y-auto p-3.5 space-y-5"
            >
              {visibleGroups.map((group) => (
                <div key={group.id} className="space-y-1">
                  <div className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--adm-ink-muted)]">
                    {group.name}
                  </div>
                  <ul className="space-y-0.5">
                    {group.items.map((item) => {
                      const isActive =
                        item.href === '/admin'
                          ? pathname === '/admin'
                          : pathname.startsWith(item.href);
                      const ItemIcon = item.icon;
                      return (
                        <li key={item.href}>
                          <Link
                            href={item.href}
                            aria-current={isActive ? 'page' : undefined}
                            onClick={() => setIsMobileOpen(false)}
                            className={cn(
                              'adm-focus-ring flex items-center gap-2.5 px-3 py-2.5 rounded-[var(--adm-radius-sm)] text-[13px] transition-colors',
                              isActive
                                ? 'bg-[var(--adm-brand)] text-[var(--adm-brand-foreground)] font-semibold'
                                : 'text-[var(--adm-ink-secondary)] font-medium hover:text-[var(--adm-ink)] hover:bg-[var(--adm-surface-hover)]'
                            )}
                          >
                            <ItemIcon className="size-4 shrink-0" />
                            <span className="flex-1 truncate">{item.name}</span>
                            {item.badge && (
                              <span className="px-1.5 py-0.5 rounded-[var(--adm-radius-full)] text-[11px] font-semibold bg-[var(--adm-warning-bg)] text-[var(--adm-warning-ink)]">
                                {item.badge}
                              </span>
                            )}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </nav>

            {/* Footer móvil */}
            <div className="relative p-3.5 border-t border-[var(--adm-border)] bg-[var(--adm-surface-subtle)] space-y-3 shrink-0">
              {currentUser && (
                <>
                  <ProfileThemePicker
                    open={isThemePickerOpen}
                    onClose={() => setIsThemePickerOpen(false)}
                    anchorClassName="absolute bottom-full left-3.5 mb-2"
                  />
                  <button
                    type="button"
                    onClick={() => setIsThemePickerOpen((prev) => !prev)}
                    aria-expanded={isThemePickerOpen}
                    aria-label="Personalizar colores del perfil"
                    className="adm-focus-ring w-full flex items-center gap-2.5 p-2 rounded-[var(--adm-radius-md)] bg-[var(--adm-surface)] border border-[var(--adm-border)] hover:border-[var(--adm-border-control)] text-left transition-colors cursor-pointer"
                  >
                    <div className="size-8 rounded-[var(--adm-radius-sm)] bg-[var(--adm-brand-tint)] text-[var(--adm-brand-tint-ink)] flex items-center justify-center font-bold text-[12px] shrink-0">
                      {userInitials}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-semibold text-[var(--adm-ink)] truncate">
                        {currentUser.name}
                      </div>
                      <div className="adm-aux-text truncate">{currentUser.email}</div>
                    </div>
                    <Palette className="size-3.5 text-[var(--adm-ink-muted)] shrink-0" aria-hidden="true" />
                  </button>
                </>
              )}
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={toggleAdminTheme}
                  aria-label={isDark ? 'Cambiar panel a modo claro' : 'Cambiar panel a modo oscuro'}
                  className="adm-focus-ring flex-1 flex items-center justify-center gap-2 h-9 px-3 rounded-[var(--adm-radius-md)] text-[13px] font-medium border border-[var(--adm-border-control)] bg-[var(--adm-surface)] text-[var(--adm-ink)] hover:bg-[var(--adm-surface-hover)] cursor-pointer transition-colors"
                >
                  {isDark ? (
                    <Sun className="size-4 text-[var(--adm-warning-ink)]" aria-hidden="true" />
                  ) : (
                    <Moon className="size-4 text-[var(--adm-ink-secondary)]" aria-hidden="true" />
                  )}
                  <span>{isDark ? 'Claro' : 'Oscuro'}</span>
                </button>
                <form action="/admin/logout" method="POST" className="flex-1">
                  <button
                    type="submit"
                    className="adm-focus-ring w-full flex items-center justify-center gap-2 h-9 px-3 rounded-[var(--adm-radius-md)] text-[13px] font-medium text-[var(--adm-danger-ink)] bg-[var(--adm-danger-bg)] border border-[var(--adm-danger-border)] cursor-pointer transition-colors"
                  >
                    <LogOut className="size-4" aria-hidden="true" />
                    <span>Salir</span>
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. ÁREA DE CONTENIDO PRINCIPAL + HEADER SUPERIOR */}
      {/* ========================================================================= */}
      <div
        className={cn(
          'flex-1 flex flex-col min-w-0 transition-[padding-left] duration-200 ease-out print:pl-0 print:block',
          isCollapsed ? 'lg:pl-[68px]' : 'lg:pl-60'
        )}
      >
        {/* TOPBAR COMPACTA (56px) */}
        <header className="sticky top-0 z-30 h-14 bg-[var(--adm-surface)]/95 backdrop-blur-sm border-b border-[var(--adm-border)] px-4 sm:px-6 flex items-center justify-between gap-3 print:hidden">
          {/* Lado izquierdo: Botón móvil / Toggle sidebar + Breadcrumb */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setIsMobileOpen(true)}
              aria-label="Abrir menú de navegación"
              className="adm-focus-ring lg:hidden inline-flex size-9 items-center justify-center rounded-[var(--adm-radius-md)] border border-[var(--adm-border)] bg-[var(--adm-surface)] hover:bg-[var(--adm-surface-hover)] text-[var(--adm-ink)] cursor-pointer transition-colors"
            >
              <Menu className="size-5" aria-hidden="true" />
            </button>

            <AdminTooltip
              content={isCollapsed ? 'Expandir barra lateral' : 'Contraer barra lateral'}
              side="bottom"
            >
              <button
                type="button"
                onClick={toggleCollapse}
                aria-label={isCollapsed ? 'Expandir barra lateral' : 'Contraer barra lateral'}
                aria-expanded={!isCollapsed}
                className="adm-focus-ring hidden lg:inline-flex size-8 items-center justify-center rounded-[var(--adm-radius-sm)] text-[var(--adm-ink-secondary)] hover:text-[var(--adm-ink)] hover:bg-[var(--adm-surface-hover)] transition-colors cursor-pointer"
              >
                {isCollapsed ? (
                  <PanelLeftOpen className="size-4" aria-hidden="true" />
                ) : (
                  <PanelLeftClose className="size-4" aria-hidden="true" />
                )}
              </button>
            </AdminTooltip>

            <nav aria-label="Ubicación actual" className="flex items-center gap-2 text-[13px] min-w-0">
              <span className="text-[var(--adm-ink-secondary)] hidden sm:inline truncate">
                {currentItem?.groupName || 'Administración'}
              </span>
              <span
                className="text-[var(--adm-border-control)] hidden sm:inline"
                aria-hidden="true"
              >
                /
              </span>
              <span className="font-semibold text-[var(--adm-ink)] truncate">
                {currentItem?.name || 'Panel de Control'}
              </span>
              {currentItem?.badge && (
                <span className="px-2 py-0.5 rounded-[var(--adm-radius-full)] text-[12px] font-semibold bg-[var(--adm-warning-bg)] text-[var(--adm-warning-ink)] border border-[var(--adm-warning-border)]">
                  {currentItem.badge}
                </span>
              )}
            </nav>
          </div>

          {/* Lado derecho: Ver Sitio Web + Toggle Tema Aislado */}
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="adm-focus-ring inline-flex items-center gap-1.5 h-8 px-3 rounded-[var(--adm-radius-sm)] border border-[var(--adm-border)] bg-[var(--adm-surface)] hover:bg-[var(--adm-surface-hover)] text-[12px] font-semibold text-[var(--adm-ink)] transition-colors"
              title="Abrir sitio web público en nueva pestaña"
            >
              <Globe className="size-3.5 text-[var(--adm-brand-text)]" aria-hidden="true" />
              <span className="hidden sm:inline">Ver Sitio</span>
              <ExternalLink className="size-3 text-[var(--adm-ink-muted)]" aria-hidden="true" />
            </Link>

            <AdminTooltip
              content={isDark ? 'Cambiar panel a modo claro' : 'Cambiar panel a modo oscuro'}
              side="bottom"
            >
              <button
                type="button"
                onClick={toggleAdminTheme}
                aria-label={isDark ? 'Cambiar panel a modo claro' : 'Cambiar panel a modo oscuro'}
                className="adm-focus-ring inline-flex size-8 items-center justify-center rounded-[var(--adm-radius-sm)] border border-[var(--adm-border)] bg-[var(--adm-surface)] hover:bg-[var(--adm-surface-hover)] text-[var(--adm-ink-secondary)] hover:text-[var(--adm-ink)] transition-colors cursor-pointer"
              >
                {isDark ? (
                  <Sun className="size-4 text-[var(--adm-warning-ink)]" aria-hidden="true" />
                ) : (
                  <Moon className="size-4 text-[var(--adm-ink-secondary)]" aria-hidden="true" />
                )}
              </button>
            </AdminTooltip>
          </div>
        </header>

        {/* CONTENIDO DE LA PÁGINA */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 min-w-0 max-w-full overflow-x-hidden print:p-0 print:overflow-visible">
          {children}
        </main>
      </div>
    </div>
  );
}
