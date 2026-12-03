import prisma from '@/lib/db'
import Link from 'next/link'
import { PropertyCard } from '@/components/PropertyCard'
import { Search, SlidersHorizontal, RotateCcw } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Catálogo de Propiedades en Venta y Arriendo en Talca',
  description: 'Explora nuestro catálogo completo de casas, departamentos, parcelas, terrenos y locales comerciales en Talca y Chile. Filtra por precio, comuna y tipo de operación.',
  keywords: [
    'departamentos en Talca',
    'casas en Talca',
    'venta departamentos Talca',
    'arriendo departamentos Talca',
    'parcelas Talca',
    'terrenos Maule',
    'catálogo propiedades Talca',
    'NYS Residencial'
  ],
  openGraph: {
    title: 'Catálogo de Propiedades en Venta y Arriendo en Talca | NYS Residencial',
    description: 'Encuentra tu próximo hogar o inversión inmobiliaria en Talca y la Región del Maule.',
    url: 'https://nysresidencial.cl/propiedades',
  },
}

export const dynamic = 'force-dynamic';

export default async function PropiedadesPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const resolvedParams = await searchParams;
  const q = typeof resolvedParams.q === 'string' ? resolvedParams.q : '';
  const operation = typeof resolvedParams.operation === 'string' ? resolvedParams.operation : '';
  const type = typeof resolvedParams.type === 'string' ? resolvedParams.type : '';

  // Build prisma where clause dynamically
  const whereClause: any = {};
  
  if (operation) {
    whereClause.operation = operation;
  }
  
  if (type) {
    if (type === 'Casa' || type === 'Casas') {
      whereClause.propertyType = { in: ['Casa', 'Casas'] };
    } else if (type === 'Terreno' || type === 'Terrenos') {
      whereClause.propertyType = { in: ['Terreno', 'Terrenos'] };
    } else {
      whereClause.propertyType = type;
    }
  }
  
  if (q) {
    whereClause.OR = [
      { title: { contains: q, mode: 'insensitive' } },
      { city: { contains: q, mode: 'insensitive' } },
      { sector: { contains: q, mode: 'insensitive' } },
      { address: { contains: q, mode: 'insensitive' } },
    ];
  }

  const properties = await prisma.property.findMany({
    where: whereClause,
    orderBy: { createdAt: 'desc' }
  });

  const hasActiveFilters = Boolean(q || operation || type);

  return (
    <div className="pt-20 sm:pt-24 pb-16 min-h-screen bg-zinc-50 dark:bg-background animate-in fade-in duration-300">
      {/* Header */}
      <div className="bg-zinc-900 py-10 md:py-16">
        <div className="container mx-auto px-4 md:px-6">
          <h1 className="text-2xl sm:text-3xl md:text-5xl font-bold text-white mb-2 sm:mb-4 tracking-tight">
            Explora Propiedades
          </h1>
          <p className="text-zinc-400 text-sm sm:text-base md:text-lg max-w-2xl">
            Encuentra tu próximo hogar o inversión con nuestros filtros avanzados.
          </p>
        </div>
      </div>

      <div className="container mx-auto px-4 md:px-6 -mt-6 sm:-mt-8 relative z-10">
        <div className="bg-card border border-border p-3.5 sm:p-5 md:p-6 rounded-2xl shadow-lg mb-7 md:mb-10">
          <form className="grid grid-cols-1 md:grid-cols-12 gap-3" method="GET" action="/propiedades">
            <div className="md:col-span-5 relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                name="q"
                defaultValue={q}
                placeholder="Comuna, sector, dirección..."
                className="pl-10 h-11 sm:h-12 w-full bg-background rounded-xl text-sm"
              />
            </div>

            <div className="grid grid-cols-2 md:col-span-5 gap-2.5 sm:gap-3">
              <select
                name="operation"
                defaultValue={operation}
                className="flex h-11 sm:h-12 w-full items-center justify-between rounded-xl border border-input bg-background px-3 py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="">Operación</option>
                <option value="Venta">Comprar (Venta)</option>
                <option value="Arriendo">Arrendar</option>
              </select>

              <select
                name="type"
                defaultValue={type}
                className="flex h-11 sm:h-12 w-full items-center justify-between rounded-xl border border-input bg-background px-3 py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="">Tipo</option>
                <option value="Casa">Casa</option>
                <option value="Departamento">Departamento</option>
                <option value="Terreno">Terreno</option>
                <option value="Oficina">Oficina</option>
                <option value="Comercial">Local Comercial</option>
                <option value="Parcela">Parcela</option>
                <option value="Agricola">Predio Agrícola</option>
                <option value="Institucional">Institucional</option>
              </select>
            </div>

            <Button type="submit" size="lg" className="md:col-span-2 h-11 sm:h-12 rounded-xl font-bold cursor-pointer">
              <SlidersHorizontal className="h-4 w-4 mr-2" />
              Filtrar
            </Button>
          </form>
        </div>

        {/* Results Header */}
        <div className="mb-5 sm:mb-6 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg sm:text-xl md:text-2xl font-bold">
            {properties.length} {properties.length === 1 ? 'resultado encontrado' : 'resultados encontrados'}
          </h2>

          {hasActiveFilters && (
            <Link
              href="/propiedades"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline px-3 py-1.5 rounded-full bg-primary/10 border border-primary/20"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Limpiar filtros</span>
            </Link>
          )}
        </div>

        {properties.length === 0 ? (
          <div className="bg-card border border-border rounded-2xl p-8 sm:p-12 text-center">
            <h3 className="text-xl sm:text-2xl font-bold mb-2">No encontramos coincidencias</h3>
            <p className="text-sm sm:text-base text-muted-foreground mb-6">
              Prueba ajustando tus filtros de búsqueda o buscando en otros sectores.
            </p>
            <Link href="/propiedades">
              <Button variant="outline" className="rounded-xl cursor-pointer">
                Limpiar filtros
              </Button>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {properties.map((property) => (
              <PropertyCard key={property.id} property={property} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
