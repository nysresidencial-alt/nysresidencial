'use client'

import React, { useState, useMemo, useRef, useEffect } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { Property } from '@prisma/client'
import { Button } from '@/components/ui/button'
import { formatCurrency } from '@/lib/utils'
import { 
  Printer, 
  ArrowLeft, 
  FileText, 
  Image as ImageIcon, 
  Filter, 
  Check, 
  Building2, 
  Sparkles,
  Info,
  ListChecks,
  Search,
  X,
  RotateCcw,
  Pencil,
  ChevronDown,
} from 'lucide-react'

interface PortfolioViewProps {
  properties: Property[]
  currentDateText?: string
}

export function PortfolioView({ properties, currentDateText }: PortfolioViewProps) {
  // Current month and year in Spanish uppercase (e.g., "OCTUBRE 2026")
  const defaultDate = useMemo(() => {
    if (currentDateText) return currentDateText
    const now = new Date()
    const months = [
      'ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO',
      'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'
    ]
    return `${months[now.getMonth()]} ${now.getFullYear()}`
  }, [currentDateText])

  // Admin filter states
  const [operationFilter, setOperationFilter] = useState<'TODAS' | 'Venta' | 'Arriendo'>('TODAS')
  const [availabilityFilter, setAvailabilityFilter] = useState<'TODAS' | 'DISPONIBLES' | 'NO_DISPONIBLES'>('TODAS')
  const [selectedCities, setSelectedCities] = useState<string[]>([]) // vacío = todas las ciudades
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]) // vacío = todos los tipos
  const [openFilterMenu, setOpenFilterMenu] = useState<'cities' | 'types' | null>(null)
  const filterMenusRef = useRef<HTMLDivElement | null>(null)
  const [viewMode, setViewMode] = useState<'compact' | 'visual'>('compact') // 'compact' is identical to reference PDF, 'visual' has photo
  const [includeCover, setIncludeCover] = useState<boolean>(true)
  const [includeIndex, setIncludeIndex] = useState<boolean>(true)
  const [reportTitle, setReportTitle] = useState<string>('PORTAFOLIO DE ACTIVOS')
  const [reportSubtitle, setReportSubtitle] = useState<string>('INFORME INTERNO PARA ALIADOS')

  // Selección manual de propiedades (Set de IDs excluidos; vacío = todas las filtradas incluidas)
  const [excludedIds, setExcludedIds] = useState<Set<string>>(new Set())
  const [showSelectorModal, setShowSelectorModal] = useState<boolean>(false)
  const [selectorSearch, setSelectorSearch] = useState<string>('')
  const [showCoverEditor, setShowCoverEditor] = useState<boolean>(false)

  // Cerrar menús multiselección al hacer clic fuera
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (filterMenusRef.current && !filterMenusRef.current.contains(e.target as Node)) {
        setOpenFilterMenu(null)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Get distinct cities with counts
  const cities = useMemo(() => {
    const map = new Map<string, number>()
    properties.forEach((p) => {
      const c = (p.city || '').trim()
      if (c) map.set(c, (map.get(c) || 0) + 1)
    })
    return Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name, 'es'))
  }, [properties])

  // Get distinct property types with counts
  const propertyTypes = useMemo(() => {
    const map = new Map<string, number>()
    properties.forEach((p) => {
      const t = (p.propertyType || '').trim()
      if (t) map.set(t, (map.get(t) || 0) + 1)
    })
    return Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name, 'es'))
  }, [properties])

  function toggleCity(cityName: string) {
    setSelectedCities((prev) =>
      prev.includes(cityName) ? prev.filter((c) => c !== cityName) : [...prev, cityName]
    )
  }

  function togglePropertyType(typeName: string) {
    setSelectedTypes((prev) =>
      prev.includes(typeName) ? prev.filter((t) => t !== typeName) : [...prev, typeName]
    )
  }

  // Propiedades que cumplen los filtros (antes de la selección manual)
  const matchingFilterProperties = useMemo(() => {
    return properties.filter((p) => {
      if (operationFilter !== 'TODAS' && p.operation !== operationFilter) return false
      if (availabilityFilter === 'DISPONIBLES' && !p.isAvailable) return false
      if (availabilityFilter === 'NO_DISPONIBLES' && p.isAvailable) return false
      if (selectedCities.length > 0 && !selectedCities.includes((p.city || '').trim())) {
        return false
      }
      if (selectedTypes.length > 0 && !selectedTypes.includes((p.propertyType || '').trim())) {
        return false
      }
      return true
    })
  }, [properties, operationFilter, availabilityFilter, selectedCities, selectedTypes])

  // Propiedades finales incluidas en el PDF (filtros + selección manual)
  const filteredProperties = useMemo(() => {
    return matchingFilterProperties.filter((p) => !excludedIds.has(p.id))
  }, [matchingFilterProperties, excludedIds])

  const hasManualExclusion = useMemo(() => {
    return matchingFilterProperties.some((p) => excludedIds.has(p.id))
  }, [matchingFilterProperties, excludedIds])

  // Lista filtrada por búsqueda dentro del modal selector
  const selectorList = useMemo(() => {
    const q = selectorSearch.trim().toLowerCase()
    if (!q) return matchingFilterProperties
    return matchingFilterProperties.filter((p) => {
      const haystack = [p.title, p.city, p.sector, p.address, p.propertyType, p.operation]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return haystack.includes(q)
    })
  }, [matchingFilterProperties, selectorSearch])

  function togglePropertyIncluded(id: string) {
    setExcludedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function selectAllFiltered() {
    setExcludedIds((prev) => {
      const next = new Set(prev)
      matchingFilterProperties.forEach((p) => next.delete(p.id))
      return next
    })
  }

  function deselectAllFiltered() {
    setExcludedIds((prev) => {
      const next = new Set(prev)
      matchingFilterProperties.forEach((p) => next.add(p.id))
      return next
    })
  }

  function resetAllFiltersAndSelection() {
    setOperationFilter('TODAS')
    setAvailabilityFilter('TODAS')
    setSelectedCities([])
    setSelectedTypes([])
    setExcludedIds(new Set())
    setSelectorSearch('')
    setOpenFilterMenu(null)
  }

  // Group properties logically by: City + Category
  const groupedSections = useMemo(() => {
    const groups: { [key: string]: { title: string; subtitle: string; items: Property[] } } = {}

    filteredProperties.forEach((p) => {
      const city = p.city || 'Talca'
      const type = p.propertyType || 'Otros'
      const op = p.operation || 'Venta'

      // Clean group key
      let sectionTitle = `${city} · Área residencial`
      let sectionSubtitle = type.toUpperCase()

      if (op === 'Arriendo') {
        sectionTitle = `${city} · Área arriendos`
        sectionSubtitle = type.toUpperCase()
      } else if (type.toLowerCase().includes('comercial') || type.toLowerCase().includes('oficina')) {
        sectionTitle = `${city} · Comercial y Oficinas`
        sectionSubtitle = type.toUpperCase()
      } else if (type.toLowerCase().includes('terreno') || type.toLowerCase().includes('parcela')) {
        sectionTitle = `${city} · Loteos, Parcelas y Terrenos`
        sectionSubtitle = type.toUpperCase()
      } else if (type.toLowerCase().includes('agricola') || type.toLowerCase().includes('forestal')) {
        sectionTitle = `Región del Maule · Predios`
        sectionSubtitle = type.toUpperCase()
      }

      const key = `${sectionTitle}___${sectionSubtitle}`

      if (!groups[key]) {
        groups[key] = {
          title: sectionTitle,
          subtitle: sectionSubtitle,
          items: [],
        }
      }
      groups[key].items.push(p)
    })

    return Object.values(groups)
  }, [filteredProperties])

  function handlePrint() {
    window.print()
  }

  // Formatter for description text without HTML tags
  function formatDescription(desc: string | null, prop: Property) {
    if (!desc) {
      const parts: string[] = []
      if (prop.builtArea) parts.push(`${prop.builtArea} m² construidos`)
      if (prop.landArea) parts.push(`${prop.landArea} m² de terreno`)
      if (prop.beds) parts.push(`${prop.beds} dormitorios`)
      if (prop.baths) parts.push(`${prop.baths} baños`)
      if (prop.parking) parts.push(`${prop.parking} estacionamientos`)
      return parts.join(', ') + '.'
    }
    // Strip HTML tags
    const text = desc.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
    return text
  }

  return (
    <div className="portfolio-container min-h-screen bg-neutral-100 dark:bg-neutral-900 pb-16">
      
      {/* Print-specific style overrides (standard style tag so App Router ALWAYS injects it) */}
      <style
        dangerouslySetInnerHTML={{
          __html: `
        @media print {
          /* Ocultar absolutamente toda la interfaz del panel admin */
          aside, header, nav, footer, .print-hide {
            display: none !important;
          }

          html, body {
            background-color: #ffffff !important;
            color: #18181b !important;
            margin: 0 !important;
            padding: 0 !important;
            width: 100% !important;
            height: auto !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          main {
            padding: 0 !important;
            margin: 0 !important;
            overflow: visible !important;
          }

          .portfolio-container {
            background-color: #ffffff !important;
            padding: 0 !important;
            margin: 0 !important;
            min-height: auto !important;
          }

          .print-wrapper {
            margin: 0 !important;
            padding: 0 !important;
            max-width: none !important;
            width: 100% !important;
          }

          .print-sheet {
            box-shadow: none !important;
            border: none !important;
            border-radius: 0 !important;
            margin: 0 !important;
            max-width: none !important;
            width: 100% !important;
            box-sizing: border-box !important;
          }

          .cover-page {
            width: 210mm !important;
            height: 297mm !important;
            min-height: 297mm !important;
            max-height: 297mm !important;
            box-sizing: border-box !important;
            overflow: hidden !important;
            margin: 0 !important;
            padding: 16mm !important;
            page-break-after: always !important;
            break-after: page !important;
            page-break-inside: avoid !important;
            break-inside: avoid !important;
            border: none !important;
            border-radius: 0 !important;
            background-color: #ffffff !important;
            color: #18181b !important;
            display: flex !important;
            flex-direction: column !important;
          }

          .cover-frame {
            flex: 1 !important;
            height: 100% !important;
            border: 1px solid #d4d4d8 !important;
            border-left: 5px solid #ce1156 !important;
            padding: 18mm 18mm 16mm 20mm !important;
            display: flex !important;
            flex-direction: column !important;
            justify-content: space-between !important;
            background-color: #ffffff !important;
          }

          .index-page {
            background-color: #ffffff !important;
            padding: 14mm 16mm !important;
            page-break-after: always !important;
            break-after: page !important;
          }

          .section-block {
            background-color: #ffffff !important;
            padding: 12mm 16mm !important;
            page-break-after: always !important;
            break-after: page !important;
          }

          .section-block:last-of-type {
            page-break-after: auto !important;
            break-after: auto !important;
          }

          .section-header {
            break-after: avoid !important;
            page-break-after: avoid !important;
          }

          .property-row {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
            background-color: #ffffff !important;
            border: 1px solid #e4e4e7 !important;
          }

          @page {
            size: A4 portrait;
            margin: 0;
          }
        }
      `,
        }}
      />

      {/* ADMIN CONTROLS HEADER (Hidden when printing) */}
      <div className="print-hide sticky top-0 z-40 bg-card border-b border-border shadow-md">
        <div className="max-w-7xl mx-auto px-4 py-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          
          {/* Back & Title */}
          <div className="flex items-center gap-3">
            <Link href="/admin">
              <Button variant="ghost" size="icon" className="rounded-full h-9 w-9">
                <ArrowLeft className="w-5 h-5" />
              </Button>
            </Link>
            <div>
              <h1 className="text-xl font-bold tracking-tight flex items-center gap-2">
                <span>Generador de Portafolio PDF</span>
                <span className="text-xs bg-primary/10 text-primary font-bold px-2 py-0.5 rounded-full border border-primary/20">
                  NyS Inmobiliaria
                </span>
              </h1>
              <p className="text-xs text-muted-foreground">
                Configura los filtros y haz clic en &ldquo;Guardar como PDF&rdquo; o &ldquo;Imprimir&rdquo;.
              </p>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
            <div className="flex items-center bg-muted p-1 rounded-full border text-xs font-medium">
              <button
                onClick={() => setViewMode('compact')}
                className={`px-3 py-1 rounded-full transition-colors flex items-center gap-1.5 ${
                  viewMode === 'compact' ? 'bg-background text-foreground shadow-sm font-semibold' : 'text-muted-foreground hover:text-foreground'
                }`}
                title="Texto estructurado clásico (como el PDF original)"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Informe Clásico</span>
              </button>
              <button
                onClick={() => setViewMode('visual')}
                className={`px-3 py-1 rounded-full transition-colors flex items-center gap-1.5 ${
                  viewMode === 'visual' ? 'bg-background text-foreground shadow-sm font-semibold' : 'text-muted-foreground hover:text-foreground'
                }`}
                title="Incluye fotos de cada propiedad"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>Con Fotos</span>
              </button>
            </div>

            <Button
              onClick={handlePrint}
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold rounded-full px-6 shadow-lg shadow-primary/25 cursor-pointer ml-auto md:ml-0"
            >
              <Printer className="w-4 h-4 mr-2" />
              Imprimir / Guardar como PDF
            </Button>
          </div>

        </div>

        {/* Filter Bar */}
        <div
          ref={filterMenusRef}
          className="max-w-7xl mx-auto px-4 pb-3 flex flex-wrap items-center gap-3 text-xs"
        >
          
          {/* Operación */}
          <div className="flex items-center gap-1 bg-muted/60 px-2.5 py-1 rounded-lg border border-border">
            <span className="text-muted-foreground font-medium mr-1">Operación:</span>
            {(['TODAS', 'Venta', 'Arriendo'] as const).map((op) => (
              <button
                key={op}
                onClick={() => setOperationFilter(op)}
                className={`px-2 py-0.5 rounded transition-all cursor-pointer font-medium ${
                  operationFilter === op ? 'bg-primary text-primary-foreground font-bold' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {op}
              </button>
            ))}
          </div>

          {/* Disponibilidad */}
          <div className="flex items-center gap-1 bg-muted/60 px-2.5 py-1 rounded-lg border border-border">
            <span className="text-muted-foreground font-medium mr-1">Disponibilidad:</span>
            <button
              onClick={() => setAvailabilityFilter('TODAS')}
              className={`px-2 py-0.5 rounded transition-all cursor-pointer font-medium ${
                availabilityFilter === 'TODAS' ? 'bg-primary text-primary-foreground font-bold' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Todas
            </button>
            <button
              onClick={() => setAvailabilityFilter('DISPONIBLES')}
              className={`px-2 py-0.5 rounded transition-all cursor-pointer font-medium ${
                availabilityFilter === 'DISPONIBLES' ? 'bg-emerald-600 text-white font-bold' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Solo Disponibles
            </button>
            <button
              onClick={() => setAvailabilityFilter('NO_DISPONIBLES')}
              className={`px-2 py-0.5 rounded transition-all cursor-pointer font-medium ${
                availabilityFilter === 'NO_DISPONIBLES' ? 'bg-amber-600 text-white font-bold' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Solo No Disponibles
            </button>
          </div>

          {/* Ciudades (Multiselección) */}
          {cities.length > 0 && (
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setOpenFilterMenu((prev) => (prev === 'cities' ? null : 'cities'))
                }
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border transition-all cursor-pointer ${
                  selectedCities.length > 0
                    ? 'bg-primary/10 border-primary/40 text-primary font-bold'
                    : 'bg-muted/60 border-border text-foreground font-semibold hover:bg-muted'
                }`}
              >
                <span className="text-muted-foreground font-medium">
                  {selectedCities.length > 1 ? 'Ciudades:' : 'Ciudad:'}
                </span>
                <span className="max-w-[150px] truncate">
                  {selectedCities.length === 0
                    ? 'Todas'
                    : selectedCities.length <= 2
                      ? selectedCities.join(', ')
                      : `${selectedCities.length} seleccionadas`}
                </span>
                <ChevronDown className="w-3.5 h-3.5 opacity-70 shrink-0" />
              </button>

              {openFilterMenu === 'cities' && (
                <div className="absolute left-0 top-full mt-1.5 w-60 rounded-xl bg-popover border border-border shadow-xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-100">
                  <div className="px-3 py-2 border-b border-border bg-muted/30 flex items-center justify-between text-[11px]">
                    <span className="font-bold text-foreground">Elegir una o más ciudades</span>
                    {selectedCities.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedCities([])}
                        className="text-primary font-semibold hover:underline cursor-pointer"
                      >
                        Todas
                      </button>
                    )}
                  </div>
                  <div className="max-h-60 overflow-y-auto p-1.5 space-y-0.5">
                    {cities.map((c) => {
                      const isChecked = selectedCities.includes(c.name)
                      return (
                        <label
                          key={c.name}
                          className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg cursor-pointer transition-colors select-none ${
                            isChecked
                              ? 'bg-primary/10 text-primary font-bold'
                              : 'hover:bg-muted text-foreground'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleCity(c.name)}
                              className="rounded accent-primary cursor-pointer shrink-0"
                            />
                            <span className="truncate">{c.name}</span>
                          </span>
                          <span className="text-[10px] text-muted-foreground font-semibold shrink-0">
                            {c.count}
                          </span>
                        </label>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Tipos de Propiedad (Multiselección) */}
          {propertyTypes.length > 0 && (
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setOpenFilterMenu((prev) => (prev === 'types' ? null : 'types'))
                }
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border transition-all cursor-pointer ${
                  selectedTypes.length > 0
                    ? 'bg-primary/10 border-primary/40 text-primary font-bold'
                    : 'bg-muted/60 border-border text-foreground font-semibold hover:bg-muted'
                }`}
              >
                <span className="text-muted-foreground font-medium">
                  {selectedTypes.length > 1 ? 'Tipos:' : 'Tipo:'}
                </span>
                <span className="max-w-[170px] truncate">
                  {selectedTypes.length === 0
                    ? 'Todos'
                    : selectedTypes.length <= 2
                      ? selectedTypes.join(', ')
                      : `${selectedTypes.length} seleccionados`}
                </span>
                <ChevronDown className="w-3.5 h-3.5 opacity-70 shrink-0" />
              </button>

              {openFilterMenu === 'types' && (
                <div className="absolute left-0 top-full mt-1.5 w-64 rounded-xl bg-popover border border-border shadow-xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-100">
                  <div className="px-3 py-2 border-b border-border bg-muted/30 flex items-center justify-between text-[11px]">
                    <span className="font-bold text-foreground">Elegir uno o más tipos</span>
                    {selectedTypes.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedTypes([])}
                        className="text-primary font-semibold hover:underline cursor-pointer"
                      >
                        Todos
                      </button>
                    )}
                  </div>
                  <div className="max-h-60 overflow-y-auto p-1.5 space-y-0.5">
                    {propertyTypes.map((pt) => {
                      const isChecked = selectedTypes.includes(pt.name)
                      return (
                        <label
                          key={pt.name}
                          className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg cursor-pointer transition-colors select-none ${
                            isChecked
                              ? 'bg-primary/10 text-primary font-bold'
                              : 'hover:bg-muted text-foreground'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => togglePropertyType(pt.name)}
                              className="rounded accent-primary cursor-pointer shrink-0"
                            />
                            <span className="truncate">{pt.name}</span>
                          </span>
                          <span className="text-[10px] text-muted-foreground font-semibold shrink-0">
                            {pt.count}
                          </span>
                        </label>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Selección Manual de Propiedades para el cliente */}
          <button
            type="button"
            onClick={() => setShowSelectorModal(true)}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border font-bold transition-all cursor-pointer ${
              hasManualExclusion
                ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                : 'bg-primary/10 hover:bg-primary/20 text-primary border-primary/30'
            }`}
            title="Elegir manualmente qué propiedades exactas incluir en este PDF"
          >
            <ListChecks className="w-3.5 h-3.5" />
            <span>
              Elegir propiedades ({filteredProperties.length}/{matchingFilterProperties.length})
            </span>
          </button>

          {/* Personalizar texto de portada */}
          <button
            type="button"
            onClick={() => setShowCoverEditor((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-medium transition-all cursor-pointer ${
              showCoverEditor
                ? 'bg-muted text-foreground border-primary/40 font-semibold'
                : 'bg-muted/60 text-muted-foreground hover:text-foreground border-border'
            }`}
            title="Personalizar título y subtítulo de la portada para el cliente"
          >
            <Pencil className="w-3 h-3" />
            <span>Portada</span>
          </button>

          {/* Opciones de Impresión */}
          <div className="flex items-center gap-4 ml-auto">
            <label className="flex items-center gap-1.5 cursor-pointer text-muted-foreground hover:text-foreground select-none">
              <input
                type="checkbox"
                checked={includeCover}
                onChange={(e) => setIncludeCover(e.target.checked)}
                className="rounded accent-primary cursor-pointer"
              />
              <span>Incluir Portada</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer text-muted-foreground hover:text-foreground select-none">
              <input
                type="checkbox"
                checked={includeIndex}
                onChange={(e) => setIncludeIndex(e.target.checked)}
                className="rounded accent-primary cursor-pointer"
              />
              <span>Incluir Resumen / Índice</span>
            </label>
          </div>

        </div>

        {/* Editor rápido de Título / Subtítulo de Portada */}
        {showCoverEditor && (
          <div className="max-w-7xl mx-auto px-4 pb-3 pt-1 border-t border-border/60 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 text-xs">
            <div className="flex-1 flex items-center gap-2">
              <span className="text-muted-foreground font-semibold shrink-0">Título portada:</span>
              <input
                type="text"
                value={reportTitle}
                onChange={(e) => setReportTitle(e.target.value)}
                className="flex-1 px-2.5 py-1.5 rounded-lg bg-background border border-border text-foreground font-semibold focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
            <div className="flex-1 flex items-center gap-2">
              <span className="text-muted-foreground font-semibold shrink-0">Subtítulo / Cliente:</span>
              <input
                type="text"
                value={reportSubtitle}
                onChange={(e) => setReportSubtitle(e.target.value)}
                placeholder="Ej: SELECCIÓN ESPECIAL PARA CLIENTE..."
                className="flex-1 px-2.5 py-1.5 rounded-lg bg-background border border-border text-foreground font-semibold focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
          </div>
        )}

        {/* Tip for printing */}
        <div className="bg-primary/5 border-t border-primary/10 px-4 py-1.5 text-[11px] text-muted-foreground flex items-center justify-between">
          <div className="flex items-center gap-2 max-w-7xl mx-auto w-full">
            <Info className="w-3.5 h-3.5 text-primary shrink-0" />
            <span>
              <strong>Consejo para PDF perfecto:</strong> En la ventana de impresión del navegador, elige destino <em>&ldquo;Guardar como PDF&rdquo;</em> y activa <strong>&ldquo;Gráficos de segundo plano&rdquo;</strong> para conservar los detalles de acento (la portada está diseñada en fondo blanco para ahorrar tinta).
            </span>
            <span className="font-semibold text-foreground ml-auto whitespace-nowrap">
              {filteredProperties.length} propiedades seleccionadas
            </span>
          </div>
        </div>
      </div>

      {/* DOCUMENT PREVIEW WRAPPER */}
      <div className="print-wrapper max-w-[210mm] mx-auto my-6 print:my-0 print:max-w-none">
        
        {/* ======================================================== */}
        {/* 1. PORTADA EJECUTIVA MINIMALISTA (AHORRO DE TINTA) */}
        {/* ======================================================== */}
        {includeCover && (
          <div className="cover-page print-sheet bg-white text-zinc-900 p-6 sm:p-10 mb-8 print:mb-0 rounded-2xl print:rounded-none shadow-xl border border-zinc-200 flex flex-col min-h-[260mm] print:min-h-0">
            <div className="cover-frame flex-1 flex flex-col justify-between border border-zinc-300 border-l-[6px] border-l-[#ce1156] p-8 sm:p-12 md:p-14 bg-white">
              {/* Top brand */}
              <div className="flex items-center justify-between gap-4 border-b border-zinc-200 pb-6">
                <div className="flex items-center gap-3.5">
                  <div className="relative h-11 w-14 shrink-0">
                    <Image
                      src="/logo-nys.png"
                      alt="NyS"
                      fill
                      priority
                      unoptimized
                      className="object-contain"
                    />
                  </div>
                  <div>
                    <span className="text-zinc-900 font-extrabold text-xs sm:text-sm tracking-[0.18em] uppercase block leading-tight">
                      NEGOCIOS Y SOLUCIONES
                    </span>
                    <span className="text-zinc-500 font-semibold text-[10px] sm:text-xs tracking-[0.22em] uppercase block mt-0.5">
                      INMOBILIARIA
                    </span>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-400 block">
                    EDICIÓN
                  </span>
                  <span className="text-xs font-extrabold tracking-wider text-zinc-800 uppercase">
                    {defaultDate}
                  </span>
                </div>
              </div>

              {/* Center editorial title */}
              <div className="my-auto py-12 sm:py-16">
                <div className="inline-flex items-center gap-2 text-[11px] font-bold tracking-[0.2em] uppercase text-[#ce1156] mb-5">
                  <span className="w-8 h-[2px] bg-[#ce1156] inline-block" />
                  <span>DOSSIER COMERCIAL</span>
                </div>

                <h1 className="text-4xl md:text-6xl font-black tracking-tight text-zinc-900 uppercase leading-[1.05] mb-6">
                  {reportTitle}
                </h1>

                <p className="text-zinc-600 font-semibold tracking-[0.12em] text-sm md:text-base uppercase mb-8">
                  {reportSubtitle}
                </p>

                {/* Resumen discreto de activos incluidos */}
                <div className="inline-flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-2.5 rounded-lg border border-zinc-200 bg-zinc-50/70 text-xs text-zinc-700 font-medium">
                  <span>
                    <strong className="text-zinc-900 font-extrabold">{filteredProperties.length}</strong>{' '}
                    {filteredProperties.length === 1 ? 'propiedad seleccionada' : 'propiedades seleccionadas'}
                  </span>
                  {operationFilter !== 'TODAS' && (
                    <>
                      <span className="text-zinc-300">•</span>
                      <span>Operación: <strong className="text-zinc-900">{operationFilter}</strong></span>
                    </>
                  )}
                  {selectedTypes.length > 0 && (
                    <>
                      <span className="text-zinc-300">•</span>
                      <span>
                        {selectedTypes.length > 1 ? 'Tipos' : 'Tipo'}:{' '}
                        <strong className="text-zinc-900">{selectedTypes.join(', ')}</strong>
                      </span>
                    </>
                  )}
                  {selectedCities.length > 0 && (
                    <>
                      <span className="text-zinc-300">•</span>
                      <span>
                        {selectedCities.length > 1 ? 'Ciudades' : 'Ciudad'}:{' '}
                        <strong className="text-zinc-900">{selectedCities.join(', ')}</strong>
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* Bottom footer */}
              <div className="border-t border-zinc-200 pt-5 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <div>
                  <p className="text-[10px] text-zinc-500 font-semibold tracking-[0.16em] uppercase">
                    ATACAMA · SANTIAGO · TALCA · CURICÓ · MAULE · CONCEPCIÓN · OSORNO
                  </p>
                  <p className="text-[11px] text-zinc-400 mt-1">
                    Documento elaborado por NyS Residencial · Valores sujetos a disponibilidad
                  </p>
                </div>
                <p className="text-xs text-[#ce1156] font-extrabold tracking-wider shrink-0">
                  www.nysresidencial.cl
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* 2. ÍNDICE / RESUMEN (TABLE OF CONTENTS) */}
        {/* ======================================================== */}
        {includeIndex && groupedSections.length > 0 && (
          <div className="index-page content-page print-sheet bg-white text-zinc-900 p-10 md:p-14 mb-8 rounded-2xl print:rounded-none shadow-xl border border-zinc-200">
            
            {/* Standard Header */}
            <div className="flex items-center justify-between border-b border-zinc-200 pb-3 mb-8">
              <div className="flex items-center gap-2 text-xs font-bold text-zinc-800 uppercase tracking-wider">
                <div className="relative h-5 w-7 shrink-0">
                  <Image
                    src="/logo-nys.png"
                    alt="NyS"
                    fill
                    className="object-contain"
                  />
                </div>
                <span>NEGOCIOS Y SOLUCIONES INMOBILIARIAS</span>
              </div>
              <div className="text-[11px] text-zinc-500 font-medium">
                www.nysresidencial.cl | Portafolio de Propiedades | {defaultDate}
              </div>
            </div>

            {/* Table of contents title */}
            <div className="mb-8">
              <h2 className="text-3xl font-black text-zinc-900 tracking-tight mb-2">
                Contenido
              </h2>
              <p className="text-sm text-zinc-600">
                Portafolio organizado por tipo de activo, operación y ubicación ({filteredProperties.length} propiedades).
              </p>
            </div>

            {/* Index list */}
            <div className="space-y-3 mb-12">
              {groupedSections.map((sec, idx) => (
                <div key={idx} className="flex items-baseline justify-between border-b border-zinc-100 pb-2 text-sm">
                  <div className="font-semibold text-zinc-800">
                    <span className="text-zinc-400 font-mono mr-3">{String(idx + 1).padStart(2, '0')}</span>
                    <span>{sec.title}</span>
                    <span className="text-zinc-400 mx-2">·</span>
                    <span className="text-[#ce1156] font-bold">{sec.subtitle}</span>
                  </div>
                  <div className="text-xs text-zinc-500 font-medium bg-zinc-100 px-2.5 py-0.5 rounded-full">
                    {sec.items.length} {sec.items.length === 1 ? 'activo' : 'activos'}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-auto pt-6 text-[11px] text-zinc-400 border-t border-zinc-100">
              Documento comercial elaborado por NyS Residencial. Todos los valores y disponibilidades reflejados corresponden a la fecha de emisión ({defaultDate}).
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* 3. SECCIONES DE PROPIEDADES */}
        {/* ======================================================== */}
        {groupedSections.map((sec, secIdx) => (
          <div 
            key={secIdx} 
            className="content-page print-sheet bg-white text-zinc-900 p-8 md:p-12 mb-8 rounded-2xl print:rounded-none shadow-xl border border-zinc-200 section-block"
          >
            
            {/* Standard Running Header */}
            <div className="flex items-center justify-between border-b border-zinc-200 pb-2.5 mb-6">
              <div className="flex items-center gap-2 text-[11px] font-bold text-zinc-800 uppercase tracking-wider">
                <div className="relative h-4 w-6 shrink-0">
                  <Image
                    src="/logo-nys.png"
                    alt="NyS"
                    fill
                    className="object-contain"
                  />
                </div>
                <span>NEGOCIOS Y SOLUCIONES INMOBILIARIAS</span>
              </div>
              <div className="text-[10px] text-zinc-500 font-medium">
                www.nysresidencial.cl | Portafolio | {defaultDate}
              </div>
            </div>

            {/* Section Headline (exact like PDF original) */}
            <div className="section-header mb-6">
              <h3 className="text-xl md:text-2xl font-bold text-zinc-900 leading-tight">
                {sec.title}
              </h3>
              <h4 className="text-base font-black text-[#ce1156] uppercase tracking-wider">
                {sec.subtitle}
              </h4>
            </div>

            {/* Properties Rows */}
            <div className="space-y-4">
              {sec.items.map((prop) => {
                const formattedPrice = formatCurrency(prop.currency, prop.price)
                const isUnavailable = !prop.isAvailable
                const hasImages = prop.images && prop.images.length > 0

                return (
                  <div 
                    key={prop.id} 
                    className={`property-row relative group border rounded-xl p-4 transition-all ${
                      isUnavailable 
                        ? 'border-zinc-200 bg-zinc-50/70 opacity-90' 
                        : 'border-zinc-200 bg-white hover:border-zinc-300'
                    }`}
                  >
                    {/* Botón discreto para quitar esta propiedad del PDF (solo visible en pantalla) */}
                    <button
                      type="button"
                      onClick={() => togglePropertyIncluded(prop.id)}
                      className="print-hide absolute -top-2.5 -right-2.5 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity w-6 h-6 rounded-full bg-zinc-800 hover:bg-rose-600 text-white shadow-md flex items-center justify-center cursor-pointer z-10"
                      title="Quitar esta propiedad del PDF"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                    
                    {/* Compact Mode (Exact original PDF layout) */}
                    {viewMode === 'compact' ? (
                      <div>
                        {/* Top line: Title & Price */}
                        <div className="flex items-start justify-between gap-4 mb-1.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h5 className="font-bold text-sm md:text-base text-zinc-900 leading-snug">
                              {prop.title}
                            </h5>
                            {isUnavailable && (
                              <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-zinc-800 text-white tracking-wider">
                                {prop.availabilityStatus || 'NO DISPONIBLE'}
                              </span>
                            )}
                          </div>
                          
                          <div className="text-right shrink-0">
                            <span className="font-black text-sm md:text-base text-[#ce1156]">
                              {prop.operation === 'Arriendo' ? `Arriendo ${formattedPrice}` : formattedPrice}
                            </span>
                          </div>
                        </div>

                        {/* Description & specs */}
                        <p className="text-xs text-zinc-700 leading-relaxed">
                          {formatDescription(prop.description, prop)}
                        </p>

                        {/* Key attributes pills */}
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-[11px] text-zinc-500 font-medium">
                          {prop.sector && <span>Sector {prop.sector}</span>}
                          {prop.builtArea ? <span>{prop.builtArea} m² constr.</span> : null}
                          {prop.landArea ? <span>{prop.landArea} m² terreno</span> : null}
                          {prop.beds ? <span>{prop.beds} dorm.</span> : null}
                          {prop.baths ? <span>{prop.baths} baños</span> : null}
                          {prop.parking ? <span>{prop.parking} estac.</span> : null}
                        </div>
                      </div>
                    ) : (
                      /* Visual Mode (With Thumbnail Photo) */
                      <div className="flex gap-4 items-start">
                        {/* Thumbnail */}
                        <div className="relative w-28 h-24 shrink-0 bg-zinc-100 rounded-lg overflow-hidden border border-zinc-200">
                          {hasImages ? (
                            <Image
                              src={prop.images[0]}
                              alt={prop.title}
                              fill
                              unoptimized
                              className={`object-cover ${isUnavailable ? 'grayscale-[30%]' : ''}`}
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-zinc-400 text-[10px]">
                              Sin foto
                            </div>
                          )}
                          {isUnavailable && (
                            <div className="absolute inset-0 bg-black/60 flex items-center justify-center p-1 text-center">
                              <span className="text-[9px] font-black text-white uppercase tracking-wider">
                                {prop.availabilityStatus || 'NO DISPONIBLE'}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Content */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2 mb-1">
                            <h5 className="font-bold text-sm md:text-base text-zinc-900 truncate">
                              {prop.title}
                            </h5>
                            <span className="font-black text-sm md:text-base text-[#ce1156] shrink-0">
                              {prop.operation === 'Arriendo' ? `Arriendo ${formattedPrice}` : formattedPrice}
                            </span>
                          </div>

                          <p className="text-xs text-zinc-700 line-clamp-2 leading-relaxed mb-2">
                            {formatDescription(prop.description, prop)}
                          </p>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-500 font-medium">
                            <span className="text-zinc-700 font-semibold">{prop.city} ({prop.sector})</span>
                            {prop.builtArea ? <span>{prop.builtArea} m² constr.</span> : null}
                            {prop.landArea ? <span>{prop.landArea} m² terr.</span> : null}
                            {prop.beds ? <span>{prop.beds}D</span> : null}
                            {prop.baths ? <span>{prop.baths}B</span> : null}
                            {prop.parking ? <span>{prop.parking}E</span> : null}
                          </div>
                        </div>
                      </div>
                    )}

                  </div>
                )
              })}
            </div>

            {/* Running Footer */}
            <div className="mt-8 pt-4 border-t border-zinc-100 flex items-center justify-between text-[10px] text-zinc-400">
              <div>NyS · Negocios y Soluciones Inmobiliarias</div>
              <div>{sec.title} · {sec.subtitle}</div>
            </div>

          </div>
        ))}

        {filteredProperties.length === 0 && (
          <div className="bg-white p-12 text-center rounded-2xl border border-zinc-200 space-y-3">
            <p className="text-zinc-600 font-medium">
              {matchingFilterProperties.length > 0
                ? 'No tienes propiedades marcadas en tu selección actual.'
                : 'No hay propiedades que coincidan con los filtros seleccionados.'}
            </p>
            <div className="flex items-center justify-center gap-2 flex-wrap">
              {matchingFilterProperties.length > 0 && (
                <Button
                  onClick={() => setShowSelectorModal(true)}
                  className="rounded-full text-xs cursor-pointer"
                >
                  <ListChecks className="w-3.5 h-3.5 mr-1.5" />
                  Elegir propiedades ({matchingFilterProperties.length} disponibles)
                </Button>
              )}
              <Button
                variant="outline"
                onClick={resetAllFiltersAndSelection}
                className="rounded-full text-xs cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
                Restablecer filtros y selección
              </Button>
            </div>
          </div>
        )}

      </div>

      {/* MODAL SELECTOR MANUAL DE PROPIEDADES (Nunca se imprime) */}
      {showSelectorModal && (
        <div className="print-hide fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto">
          <div className="bg-card border border-border rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="px-5 py-4 border-b border-border bg-muted/30 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
                  <ListChecks className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-foreground">
                    Seleccionar Propiedades para el Portafolio PDF
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Marca solo las propiedades que quieres mostrarle al cliente. El portafolio se reordenará automáticamente.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowSelectorModal(false)}
                className="p-2 rounded-xl hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Buscador y acciones rápidas */}
            <div className="px-5 py-3 border-b border-border bg-muted/10 space-y-2.5">
              <div className="relative">
                <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={selectorSearch}
                  onChange={(e) => setSelectorSearch(e.target.value)}
                  placeholder="Buscar propiedad por título, sector, ciudad o tipo..."
                  className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm bg-background border border-border rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
                {selectorSearch && (
                  <button
                    type="button"
                    onClick={() => setSelectorSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-muted-foreground">
                  Incluidas en PDF:{' '}
                  <strong className="text-foreground">{filteredProperties.length}</strong> de{' '}
                  <strong className="text-foreground">{matchingFilterProperties.length}</strong>{' '}
                  propiedades filtradas
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={selectAllFiltered}
                    className="px-2.5 py-1 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary font-bold cursor-pointer"
                  >
                    Marcar todas
                  </button>
                  <button
                    type="button"
                    onClick={deselectAllFiltered}
                    className="px-2.5 py-1 rounded-lg border border-border bg-background hover:bg-muted text-muted-foreground hover:text-foreground font-semibold cursor-pointer"
                  >
                    Desmarcar todas (elegir desde cero)
                  </button>
                </div>
              </div>
            </div>

            {/* Lista clicable de propiedades */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {selectorList.length === 0 ? (
                <p className="text-center py-10 text-xs text-muted-foreground">
                  No se encontraron propiedades con esa búsqueda.
                </p>
              ) : (
                selectorList.map((prop) => {
                  const isIncluded = !excludedIds.has(prop.id)
                  const thumb = prop.images && prop.images.length > 0 ? prop.images[0] : null
                  return (
                    <label
                      key={prop.id}
                      className={`flex items-center gap-3 p-2.5 rounded-xl border transition-all cursor-pointer select-none ${
                        isIncluded
                          ? 'bg-primary/5 border-primary/35 shadow-2xs'
                          : 'bg-background border-border opacity-60 hover:opacity-90'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isIncluded}
                        onChange={() => togglePropertyIncluded(prop.id)}
                        className="w-4 h-4 rounded accent-primary cursor-pointer shrink-0"
                      />

                      <div className="relative w-14 h-11 rounded-lg overflow-hidden bg-muted border border-border shrink-0">
                        {thumb ? (
                          <Image
                            src={thumb}
                            alt={prop.title}
                            fill
                            unoptimized
                            className="object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[9px] text-muted-foreground">
                            Sin foto
                          </div>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-bold text-foreground truncate">
                          {prop.title}
                        </div>
                        <div className="text-[11px] text-muted-foreground truncate">
                          {prop.propertyType} · {prop.operation} · {prop.city}
                          {prop.sector ? `, ${prop.sector}` : ''}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-xs font-black text-primary">
                          {formatCurrency(prop.currency, prop.price)}
                        </div>
                        {!prop.isAvailable && (
                          <span className="text-[9px] font-bold uppercase text-amber-600">
                            {prop.availabilityStatus || 'No disp.'}
                          </span>
                        )}
                      </div>
                    </label>
                  )
                })
              )}
            </div>

            {/* Footer */}
            <div className="px-5 py-3.5 border-t border-border bg-muted/30 flex items-center justify-between gap-3">
              <span className="text-xs text-muted-foreground">
                {filteredProperties.length === 0
                  ? 'Marca al menos 1 propiedad para generar el PDF'
                  : `Listo para exportar ${filteredProperties.length} ${filteredProperties.length === 1 ? 'propiedad' : 'propiedades'}`}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowSelectorModal(false)}
                  className="rounded-xl text-xs cursor-pointer"
                >
                  Aplicar y ver vista previa
                </Button>
                <Button
                  type="button"
                  disabled={filteredProperties.length === 0}
                  onClick={() => {
                    setShowSelectorModal(false)
                    setTimeout(() => window.print(), 150)
                  }}
                  className="rounded-xl text-xs font-bold cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 mr-1.5" />
                  Imprimir / PDF
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}
