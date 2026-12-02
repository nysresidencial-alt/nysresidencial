'use client'

import React, { useState } from 'react'
import { X, Plus, Edit2, Trash2, Users, Search, Loader2, Save } from 'lucide-react'
import {
  upsertMaintenanceProvider,
  deleteMaintenanceProvider,
} from '@/app/admin/ordenes-trabajo/actions'
import { MaintenanceProviderItem } from './WorkOrderFormModal'

interface MaintenanceProvidersModalProps {
  providers: MaintenanceProviderItem[]
  onClose: () => void
  onChange: (providers: MaintenanceProviderItem[]) => void
}

export function MaintenanceProvidersModal({
  providers,
  onClose,
  onChange,
}: MaintenanceProvidersModalProps) {
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<MaintenanceProviderItem | null>(null)
  const [isCreating, setIsCreating] = useState(false)

  const [name, setName] = useState('')
  const [rut, setRut] = useState('')
  const [bankName, setBankName] = useState('')
  const [accountType, setAccountType] = useState('')
  const [accountNumber, setAccountNumber] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [specialty, setSpecialty] = useState('')

  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function openNew() {
    setEditing(null)
    setIsCreating(true)
    setName('')
    setRut('')
    setBankName('')
    setAccountType('')
    setAccountNumber('')
    setEmail('')
    setPhone('')
    setSpecialty('')
    setError(null)
  }

  function openEdit(p: MaintenanceProviderItem) {
    setIsCreating(false)
    setEditing(p)
    setName(p.name)
    setRut(p.rut || '')
    setBankName(p.bankName || '')
    setAccountType(p.accountType || '')
    setAccountNumber(p.accountNumber || '')
    setEmail(p.email || '')
    setPhone(p.phone || '')
    setSpecialty(p.specialty || '')
    setError(null)
  }

  function cancelForm() {
    setEditing(null)
    setIsCreating(false)
    setError(null)
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) {
      setError('El nombre del maestro es obligatorio.')
      return
    }
    setIsSaving(true)
    setError(null)

    const res = await upsertMaintenanceProvider({
      id: editing?.id,
      name,
      rut,
      bankName,
      accountType,
      accountNumber,
      email,
      phone,
      specialty,
    })

    setIsSaving(false)
    if (!res.success || !res.provider) {
      setError(res.error || 'Error al guardar.')
      return
    }

    const updatedList = editing
      ? providers.map((p) => (p.id === res.provider!.id ? res.provider! : p))
      : [...providers, res.provider!].sort((a, b) => a.name.localeCompare(b.name))

    onChange(updatedList)
    cancelForm()
  }

  async function handleDelete(p: MaintenanceProviderItem) {
    if (!confirm(`¿Eliminar a "${p.name}" del directorio de maestros? Las órdenes ya emitidas conservarán sus datos.`)) {
      return
    }
    const res = await deleteMaintenanceProvider(p.id)
    if (res.success) {
      onChange(providers.filter((item) => item.id !== p.id))
    }
  }

  const filtered = providers.filter((p) => {
    const q = search.trim().toLowerCase()
    if (!q) return true
    return [p.name, p.rut, p.bankName, p.accountNumber, p.email, p.specialty]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(q)
  })

  const showForm = isCreating || Boolean(editing)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto">
      <div className="bg-card border border-border rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border bg-muted/30">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-foreground">
                Directorio de Maestros y Contratistas
              </h3>
              <p className="text-xs text-muted-foreground">
                Guarda sus RUT y datos bancarios una sola vez para autocompletarlos en cada orden
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {showForm ? (
            <form onSubmit={handleSave} className="space-y-4 bg-muted/20 p-4 rounded-2xl border border-border">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-primary">
                  {editing ? `Editar Maestro: ${editing.name}` : 'Nuevo Maestro / Contratista'}
                </h4>
                <button
                  type="button"
                  onClick={cancelForm}
                  className="text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  Volver a la lista
                </button>
              </div>

              {error && (
                <div className="p-2.5 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs font-semibold">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">Nombre completo *</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value.toUpperCase())}
                    placeholder="ej: TONY EDUARDO CHACON RINCON"
                    className="w-full px-3 py-2 text-sm uppercase bg-background border border-border rounded-xl"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">RUT</label>
                  <input
                    type="text"
                    value={rut}
                    onChange={(e) => setRut(e.target.value.toUpperCase())}
                    placeholder="ej: 27 010 650-1"
                    className="w-full px-3 py-2 text-sm uppercase bg-background border border-border rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">Banco</label>
                  <input
                    type="text"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value.toUpperCase())}
                    placeholder="ej: BANCO FALABELLA"
                    className="w-full px-3 py-2 text-sm uppercase bg-background border border-border rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">Tipo de Cuenta</label>
                  <input
                    type="text"
                    value={accountType}
                    onChange={(e) => setAccountType(e.target.value.toUpperCase())}
                    placeholder="ej: CUENTA CORRIENTE"
                    className="w-full px-3 py-2 text-sm uppercase bg-background border border-border rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">N° de Cuenta</label>
                  <input
                    type="text"
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value.toUpperCase())}
                    placeholder="ej: 1-584-231759-0"
                    className="w-full px-3 py-2 text-sm uppercase bg-background border border-border rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">Correo</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value.toLowerCase())}
                    placeholder="ej: tonyec72@gmail.com"
                    className="w-full px-3 py-2 text-sm lowercase bg-background border border-border rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">Teléfono (opcional)</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+56 9 ..."
                    className="w-full px-3 py-2 text-sm bg-background border border-border rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">Especialidad (opcional)</label>
                  <input
                    type="text"
                    value={specialty}
                    onChange={(e) => setSpecialty(e.target.value.toUpperCase())}
                    placeholder="ej: TECHUMBRE, GASFITERÍA, PINTURA"
                    className="w-full px-3 py-2 text-sm uppercase bg-background border border-border rounded-xl"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={cancelForm}
                  className="px-3.5 py-2 text-xs font-semibold rounded-xl border border-border bg-background hover:bg-muted cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer disabled:opacity-50"
                >
                  {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  Guardar Maestro
                </button>
              </div>
            </form>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar maestro por nombre, RUT, banco o especialidad..."
                    className="w-full pl-9 pr-3 py-2 text-sm bg-background border border-border rounded-xl"
                  />
                </div>
                <button
                  type="button"
                  onClick={openNew}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Agregar Maestro
                </button>
              </div>

              {filtered.length === 0 ? (
                <div className="text-center py-10 text-sm text-muted-foreground border border-dashed border-border rounded-2xl">
                  {providers.length === 0
                    ? 'Aún no hay maestros guardados. Se agregarán automáticamente al crear órdenes o puedes agregarlos aquí.'
                    : 'No se encontraron maestros con esa búsqueda.'}
                </div>
              ) : (
                <div className="divide-y divide-border border border-border rounded-2xl overflow-hidden">
                  {filtered.map((p) => (
                    <div
                      key={p.id}
                      className="p-3.5 bg-background hover:bg-muted/30 transition-colors flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-foreground">{p.name}</span>
                          {p.specialty && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                              {p.specialty}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground mt-0.5 space-x-2">
                          {p.rut && <span>RUT: {p.rut}</span>}
                          {(p.bankName || p.accountType) && (
                            <span>
                              · {[p.bankName, p.accountType].filter(Boolean).join('-')}
                            </span>
                          )}
                          {p.accountNumber && <span>· Cta: {p.accountNumber}</span>}
                          {p.email && <span>· {p.email}</span>}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          className="p-2 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer"
                          title="Editar"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(p)}
                          className="p-2 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive cursor-pointer"
                          title="Eliminar"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
