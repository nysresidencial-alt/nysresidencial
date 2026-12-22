import { requireAdminAuth } from '@/lib/admin-auth'
import { redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { ConciliacionManager } from '@/components/admin/conciliacion/ConciliacionManager'

export const metadata: Metadata = {
  title: 'Conciliación Caja Chica vs FORBI | NyS Admin',
  description:
    'Comparación mensual en memoria entre la planilla Excel Caja Chica (hoja BD) y el reporte PDF exportado desde FORBI.',
}

export const dynamic = 'force-dynamic'

export default async function ConciliacionCajaChicaPage() {
  const session = await requireAdminAuth('contabilidad', 'view')

  const isContabilidad = session.roleName?.toLowerCase().includes('contabilidad')
  if (!session.isSuperadmin && !isContabilidad) {
    redirect('/admin')
  }

  return (
    <div className="p-4 md:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="adm-page-title text-[var(--adm-ink)]">
            Conciliación Caja Chica vs FORBI
          </h1>
          <p className="text-[13px] text-[var(--adm-ink-secondary)] mt-1">
            Compara movimientos mensuales entre la planilla Excel (&ldquo;BD&rdquo;)
            y el reporte PDF de FORBI sin almacenar archivos en el servidor.
          </p>
        </div>
      </div>

      <ConciliacionManager />
    </div>
  )
}
