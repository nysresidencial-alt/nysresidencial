'use client'

import React, { useState, useMemo } from 'react'
import * as XLSX from 'xlsx'
import {
  Wrench,
  Plus,
  Search,
  Download,
  FileSpreadsheet,
  Users,
  Eye,
  Edit2,
  Copy,
  Trash2,
  CheckCircle2,
  Clock,
  DollarSign,
  FileText,
  X,
} from 'lucide-react'
import {
  WorkOrderFormModal,
  WorkOrderItem,
  MaintenanceProviderItem,
  ContractSuggestion,
  OwnerCompanySuggestion,
  PropertyOwnerSuggestion,
} from './WorkOrderFormModal'
import { WorkOrderPreviewModal } from './WorkOrderPreviewModal'
import { MaintenanceProvidersModal } from './MaintenanceProvidersModal'
import {
  downloadWorkOrderPdf,
  formatWorkOrderDate,
  formatWorkOrderMoney,
  formatBankLine,
  formatLaborDetail,
} from '@/lib/work-order-pdf'
import {
  updateWorkOrderStatus,
  deleteWorkOrder,
} from '@/app/admin/ordenes-trabajo/actions'

interface WorkOrdersManagerProps {
  initialOrders: WorkOrderItem[]
  initialProviders: MaintenanceProviderItem[]
  contracts: ContractSuggestion[]
  ownerCompanies: OwnerCompanySuggestion[]
  propertyOwners: PropertyOwnerSuggestion[]
  suggestedNextNumber: number
}

const STATUS_OPTIONS = ['Borrador', 'En Proceso', 'Terminada', 'Pagada', 'Anulada'] as const

function getStatusBadgeClasses(status: string): string {
  switch (status) {
    case 'Pagada':
      return 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
    case 'Terminada':
      return 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30'
    case 'En Proceso':
      return 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30'
    case 'Borrador':
      return 'bg-zinc-500/15 text-zinc-600 dark:text-zinc-400 border-zinc-500/30'
    case 'Anulada':
      return 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30'
    default:
      return 'bg-muted text-muted-foreground border-border'
  }
}

export function WorkOrdersManager({
  initialOrders,
  initialProviders,
  contracts,
  ownerCompanies,
  propertyOwners,
  suggestedNextNumber,
}: WorkOrdersManagerProps) {
  const [orders, setOrders] = useState<WorkOrderItem[]>(initialOrders)
  const [providers, setProviders] = useState<MaintenanceProviderItem[]>(initialProviders)

  // Filtros
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('ALL')
  const [monthFilter, setMonthFilter] = useState<string>('ALL')

  // Modales
  const [formModal, setFormModal] = useState<{
    open: boolean
    mode: 'create' | 'edit' | 'duplicate'
    order: WorkOrderItem | null
  }>({ open: false, mode: 'create', order: null })

  const [previewOrder, setPreviewOrder] = useState<WorkOrderItem | null>(null)
  const [showProvidersModal, setShowProvidersModal] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  function showToast(msg: string) {
    setToast(msg)
    setTimeout(() => setToast(null), 3500)
  }

  // Siguiente correlativo dinámico basado en el estado local
  const nextNumber = useMemo(() => {
    const maxNum = orders.reduce((max, o) => (o.orderNumber > max ? o.orderNumber : max), 0)
    return Math.max(suggestedNextNumber, maxNum + 1)
  }, [orders, suggestedNextNumber])

  // Meses disponibles según startDate o createdAt
  const availableMonths = useMemo(() => {
    const set = new Set<string>()
    for (const o of orders) {
      const dateStr = o.startDate || o.createdAt
      if (dateStr && dateStr.length >= 7) {
        set.add(dateStr.slice(0, 7))
      }
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a))
  }, [orders])

  // Órdenes filtradas
  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase()
    return orders.filter((o) => {
      if (statusFilter !== 'ALL' && o.status !== statusFilter) return false
      if (monthFilter !== 'ALL') {
        const refDate = o.startDate || o.createdAt
        if (!refDate || !refDate.startsWith(monthFilter)) return false
      }
      if (!q) return true

      const haystack = [
        String(o.orderNumber),
        `ot ${o.orderNumber}`,
        `#${o.orderNumber}`,
        o.ownerName,
        o.propertyName,
        o.unitLabel,
        o.unitNumber,
        o.billedTo,
        o.billedToRut,
        o.description,
        o.providerName,
        o.providerRut,
        o.tenantName,
        o.observations,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()

      return haystack.includes(q)
    })
  }, [orders, search, statusFilter, monthFilter])

  // KPIs
  const metrics = useMemo(() => {
    const activeList = filteredOrders.filter((o) => o.status !== 'Anulada')
    const totalAmount = activeList.reduce((sum, o) => sum + (Number(o.totalCost) || 0), 0)
    const inProgress = filteredOrders.filter(
      (o) => o.status === 'En Proceso' || o.status === 'Borrador'
    ).length
    const completed = filteredOrders.filter(
      (o) => o.status === 'Terminada' || o.status === 'Pagada'
    ).length

    return {
      totalCount: filteredOrders.length,
      inProgress,
      completed,
      totalAmount,
    }
  }, [filteredOrders])

  // Handlers CRUD
  function handleSavedOrder(
    savedOrder: WorkOrderItem,
    savedProvider: MaintenanceProviderItem | null,
    isNew: boolean
  ) {
    setOrders((prev) => {
      const next = isNew
        ? [savedOrder, ...prev]
        : prev.map((o) => (o.id === savedOrder.id ? savedOrder : o))
      return next.sort((a, b) => b.orderNumber - a.orderNumber)
    })

    if (savedProvider) {
      setProviders((prev) => {
        const exists = prev.some((p) => p.id === savedProvider.id)
        const next = exists
          ? prev.map((p) => (p.id === savedProvider.id ? savedProvider : p))
          : [...prev, savedProvider]
        return next.sort((a, b) => a.name.localeCompare(b.name))
      })
    }

    setFormModal({ open: false, mode: 'create', order: null })
    showToast(
      isNew
        ? `Orden de Trabajo N° ${savedOrder.orderNumber} creada correctamente.`
        : `Orden de Trabajo N° ${savedOrder.orderNumber} actualizada.`
    )
  }

  async function handleQuickStatusChange(orderId: string, newStatus: string) {
    // Actualización optimista
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: newStatus } : o))
    )
    const res = await updateWorkOrderStatus(orderId, newStatus)
    if (!res.success) {
      // Revertir si hubo error
      setOrders(initialOrders)
      showToast(res.error || 'No se pudo actualizar el estado.')
    } else {
      showToast(`Estado actualizado a "${newStatus}".`)
    }
  }

  async function handleDelete(order: WorkOrderItem) {
    if (
      !confirm(
        `¿Seguro que deseas eliminar la Orden de Trabajo N° ${order.orderNumber} (${order.propertyName})? Esta acción no se puede deshacer.`
      )
    ) {
      return
    }
    const res = await deleteWorkOrder(order.id)
    if (res.success) {
      setOrders((prev) => prev.filter((o) => o.id !== order.id))
      showToast(`Orden N° ${order.orderNumber} eliminada.`)
    } else {
      showToast(res.error || 'Error al eliminar la orden.')
    }
  }

  function handleExportExcel() {
    const rows = filteredOrders.map((o) => ({
      'N° OT': o.orderNumber,
      ESTADO: o.status,
      'FECHA INICIO': formatWorkOrderDate(o.startDate),
      'FECHA TERM.': formatWorkOrderDate(o.endDate),
      PROPIETARIO: o.ownerName,
      PROPIEDAD: o.propertyName,
      TIPO_UNIDAD: o.unitLabel,
      N_UNIDAD: o.unitNumber || '',
      'COMPRA O CARGO': o.billedTo || '',
      'RUT CARGO': o.billedToRut || '',
      DESCRIPCION: o.description,
      'MATERIALES ($)': Math.round(o.materialsCost || 0),
      'MANO DE OBRA ($)': Math.round(o.laborCost || 0),
      'DETALLE M.O.': o.laborDetail || '',
      'TOTAL ($)': Math.round(o.totalCost || 0),
      'TRABAJO REALIZADO POR': o.providerName || '',
      'RUT MAESTRO': o.providerRut || '',
      'BANCO / CUENTA': formatBankLine(o.bankName, o.accountType),
      'N° CUENTA': o.accountNumber || '',
      'CORREO MAESTRO': o.providerEmail || '',
      ARRENDATARIO: o.tenantName || '',
      OBSERVACIONES: o.observations || '',
    }))

    const ws = XLSX.utils.json_to_sheet(rows)
    ws['!cols'] = [
      { wch: 8 },
      { wch: 14 },
      { wch: 14 },
      { wch: 14 },
      { wch: 26 },
      { wch: 24 },
      { wch: 12 },
      { wch: 12 },
      { wch: 24 },
      { wch: 15 },
      { wch: 42 },
      { wch: 15 },
      { wch: 16 },
      { wch: 18 },
      { wch: 15 },
      { wch: 28 },
      { wch: 16 },
      { wch: 30 },
      { wch: 20 },
      { wch: 24 },
      { wch: 24 },
      { wch: 32 },
    ]
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Ordenes de Trabajo')
    const today = new Date().toISOString().slice(0, 10)
    XLSX.writeFile(wb, `Ordenes_de_Trabajo_${today}.xlsx`)
  }

  return (
    <div className="space-y-6">
      {/* Notificación toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-foreground text-background px-4 py-3 rounded-xl shadow-xl text-xs font-semibold flex items-center gap-2 animate-in fade-in slide-in-from-bottom-4">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Encabezado Principal */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
            <Wrench className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tight text-foreground">
              Órdenes de Trabajo
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Emisión de órdenes de mantención, generación de PDF oficial y control de contratistas
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowProvidersModal(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-semibold rounded-xl border border-border bg-card hover:bg-muted text-foreground transition-colors cursor-pointer"
          >
            <Users className="w-4 h-4 text-primary" />
            <span>Maestros</span>
            <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-primary/10 text-primary">
              {providers.length}
            </span>
          </button>

          <button
            type="button"
            onClick={handleExportExcel}
            disabled={filteredOrders.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-semibold rounded-xl border border-border bg-card hover:bg-muted text-foreground transition-colors cursor-pointer disabled:opacity-40"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-500" />
            <span>Exportar Excel</span>
          </button>

          <button
            type="button"
            onClick={() => setFormModal({ open: true, mode: 'create', order: null })}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 shadow-md shadow-primary/20 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Nueva Orden de Trabajo</span>
          </button>
        </div>
      </div>

      {/* Tarjetas de Resumen (KPIs) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-card border border-border rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Órdenes Listadas
            </p>
            <p className="text-2xl font-black text-foreground mt-1">{metrics.totalCount}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
            <FileText className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-card border border-border rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              En Proceso / Borrador
            </p>
            <p className="text-2xl font-black text-amber-500 mt-1">{metrics.inProgress}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-500">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-card border border-border rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Terminadas / Pagadas
            </p>
            <p className="text-2xl font-black text-emerald-500 mt-1">{metrics.completed}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-500">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-card border border-border rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Monto Acumulado
            </p>
            <p className="text-xl sm:text-2xl font-black text-foreground mt-1">
              {formatWorkOrderMoney(metrics.totalAmount)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-500">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Barra de Búsqueda y Filtros */}
      <div className="bg-card border border-border rounded-2xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por N° OT, propiedad, propietario, maestro, arrendatario o descripción..."
              className="w-full pl-10 pr-9 py-2.5 text-sm bg-background border border-border rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <select
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="px-3.5 py-2.5 text-sm bg-background border border-border rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 sm:w-48"
          >
            <option value="ALL">Todos los meses</option>
            {availableMonths.map((ym) => (
              <option key={ym} value={ym}>
                {ym}
              </option>
            ))}
          </select>
        </div>

        {/* Pills de Estado */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setStatusFilter('ALL')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
              statusFilter === 'ALL'
                ? 'bg-primary text-primary-foreground border-primary'
                : 'bg-background text-muted-foreground border-border hover:text-foreground'
            }`}
          >
            Todas ({orders.length})
          </button>
          {STATUS_OPTIONS.map((st) => {
            const count = orders.filter((o) => o.status === st).length
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                  statusFilter === st
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-background text-muted-foreground border-border hover:text-foreground'
                }`}
              >
                {st} ({count})
              </button>
            )
          })}
        </div>
      </div>

      {/* Tabla de Órdenes de Trabajo */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
        {filteredOrders.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-3">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-muted flex items-center justify-center text-muted-foreground">
              <Wrench className="w-7 h-7" />
            </div>
            <h3 className="text-base font-bold text-foreground">
              {orders.length === 0
                ? 'Aún no hay Órdenes de Trabajo registradas'
                : 'No hay órdenes que coincidan con los filtros'}
            </h3>
            <p className="text-xs text-muted-foreground max-w-md mx-auto">
              {orders.length === 0
                ? 'Crea tu primera orden de trabajo completando el formulario. Puedes definir el número inicial que prefieras (por ejemplo, continuar desde la N° 37) y descargar el PDF listo para imprimir.'
                : 'Intenta cambiar el texto de búsqueda o los filtros seleccionados.'}
            </p>
            {orders.length === 0 && (
              <button
                type="button"
                onClick={() => setFormModal({ open: true, mode: 'create', order: null })}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer mt-2"
              >
                <Plus className="w-4 h-4" />
                Crear Primera Orden de Trabajo
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  <th className="py-3 px-4">N° OT</th>
                  <th className="py-3 px-3">Fechas</th>
                  <th className="py-3 px-3">Propiedad / Propietario</th>
                  <th className="py-3 px-3">Descripción / Cargo</th>
                  <th className="py-3 px-3">Maestro</th>
                  <th className="py-3 px-3 text-right">Montos</th>
                  <th className="py-3 px-3">Estado</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-xs">
                {filteredOrders.map((order) => (
                  <tr
                    key={order.id}
                    className="hover:bg-muted/30 transition-colors align-top"
                  >
                    {/* N° OT */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setPreviewOrder(order)}
                        className="inline-flex items-center px-2.5 py-1 rounded-lg bg-primary/10 text-primary font-black text-xs hover:bg-primary/20 transition-colors cursor-pointer"
                        title="Ver vista previa"
                      >
                        N° {order.orderNumber}
                      </button>
                    </td>

                    {/* Fechas */}
                    <td className="py-3.5 px-3 whitespace-nowrap text-muted-foreground">
                      <div className="font-semibold text-foreground">
                        {formatWorkOrderDate(order.startDate) || '—'}
                      </div>
                      {order.endDate && (
                        <div className="text-[11px] text-muted-foreground">
                          Térm: {formatWorkOrderDate(order.endDate)}
                        </div>
                      )}
                    </td>

                    {/* Propiedad / Propietario */}
                    <td className="py-3.5 px-3 min-w-[200px]">
                      <div className="font-bold text-foreground">
                        {order.propertyName}
                        {order.unitNumber ? ` · ${order.unitLabel} ${order.unitNumber}` : ''}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        Prop: {order.ownerName || '—'}
                      </div>
                      {order.tenantName && (
                        <div className="text-[11px] text-muted-foreground">
                          Arrend: {order.tenantName}
                        </div>
                      )}
                    </td>

                    {/* Descripción / Cargo */}
                    <td className="py-3.5 px-3 min-w-[220px] max-w-[300px]">
                      <div className="text-foreground font-medium line-clamp-2 whitespace-pre-line">
                        {order.description}
                      </div>
                      {order.tasks && order.tasks.length > 1 && (
                        <span className="inline-block mt-1 px-1.5 py-0.5 text-[10px] font-bold rounded bg-primary/10 text-primary">
                          {order.tasks.length} tareas
                        </span>
                      )}
                      {order.billedTo && (
                        <div className="text-[11px] text-muted-foreground mt-0.5 truncate">
                          Cargo: <span className="font-semibold">{order.billedTo}</span>
                          {order.billedToRut ? ` (${order.billedToRut})` : ''}
                        </div>
                      )}
                    </td>

                    {/* Maestro */}
                    <td className="py-3.5 px-3 min-w-[160px]">
                      <div className="font-semibold text-foreground">
                        {order.providerName || '—'}
                      </div>
                      {order.providerRut && (
                        <div className="text-[11px] text-muted-foreground">
                          {order.providerRut}
                        </div>
                      )}
                      {(order.bankName || order.accountNumber) && (
                        <div className="text-[10px] text-muted-foreground truncate max-w-[180px]">
                          {[order.bankName, order.accountNumber].filter(Boolean).join(' · ')}
                        </div>
                      )}
                    </td>

                    {/* Montos */}
                    <td className="py-3.5 px-3 text-right whitespace-nowrap">
                      <div className="font-black text-foreground text-sm">
                        {formatWorkOrderMoney(order.totalCost)}
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        Mat: {formatWorkOrderMoney(order.materialsCost)}
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        M.O.: {formatWorkOrderMoney(order.laborCost)}
                        {order.laborDetail ? ` ${formatLaborDetail(order.laborDetail)}` : ''}
                      </div>
                    </td>

                    {/* Estado rápido */}
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <select
                        value={order.status}
                        onChange={(e) => handleQuickStatusChange(order.id, e.target.value)}
                        className={`px-2.5 py-1 text-[11px] font-bold rounded-lg border cursor-pointer focus:outline-none ${getStatusBadgeClasses(
                          order.status
                        )}`}
                      >
                        {STATUS_OPTIONS.map((st) => (
                          <option
                            key={st}
                            value={st}
                            className="bg-background text-foreground"
                          >
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>

                    {/* Acciones */}
                    <td className="py-3.5 px-4 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setPreviewOrder(order)}
                          className="p-2 rounded-lg hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors cursor-pointer"
                          title="Vista Previa / Imprimir"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadWorkOrderPdf(order)}
                          className="p-2 rounded-lg hover:bg-emerald-500/10 text-muted-foreground hover:text-emerald-600 transition-colors cursor-pointer"
                          title="Descargar PDF"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setFormModal({ open: true, mode: 'edit', order })}
                          className="p-2 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                          title="Editar Orden"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setFormModal({ open: true, mode: 'duplicate', order })}
                          className="p-2 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                          title="Duplicar Orden"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(order)}
                          className="p-2 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors cursor-pointer"
                          title="Eliminar Orden"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal de Formulario (Crear / Editar / Duplicar) */}
      {formModal.open && (
        <WorkOrderFormModal
          mode={formModal.mode}
          initialOrder={formModal.order}
          suggestedNextNumber={nextNumber}
          contracts={contracts}
          ownerCompanies={ownerCompanies}
          propertyOwners={propertyOwners}
          providers={providers}
          onClose={() => setFormModal({ open: false, mode: 'create', order: null })}
          onSaved={handleSavedOrder}
        />
      )}

      {/* Modal de Vista Previa / PDF */}
      {previewOrder && (
        <WorkOrderPreviewModal
          order={previewOrder}
          onClose={() => setPreviewOrder(null)}
          onEdit={() => {
            const target = previewOrder
            setPreviewOrder(null)
            setFormModal({ open: true, mode: 'edit', order: target })
          }}
        />
      )}

      {/* Modal de Directorio de Maestros */}
      {showProvidersModal && (
        <MaintenanceProvidersModal
          providers={providers}
          onClose={() => setShowProvidersModal(false)}
          onChange={setProviders}
        />
      )}
    </div>
  )
}
