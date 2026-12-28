import prisma from '@/lib/db'
import { requireAdminAuth } from '@/lib/admin-auth'
import { redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { resolveBudgetItems, resolveLaborItems } from '@/lib/budget-pdf'
import { PresupuestosManager } from '@/components/admin/PresupuestosManager'

export const metadata: Metadata = {
  title: 'Presupuestos de Mantención | NyS Admin',
  description:
    'Gestión de presupuestos e informes de reparación y mantención con catálogo auto-poblado, estados y exportación PDF.',
}

export const dynamic = 'force-dynamic'

export default async function PresupuestosPage() {
  const session = await requireAdminAuth()

  const roleLower = session.roleName?.toLowerCase() || ''
  const isMantencion = roleLower.includes('mantencion') || roleLower.includes('mantención')
  const hasPerm = Boolean(
    session.permissions?.presupuestos?.view ?? session.permissions?.ordenes_trabajo?.view
  )

  if (!session.isSuperadmin && !isMantencion && !hasPerm) {
    redirect('/admin')
  }

  const [budgets, catalogItems, providers, contracts, ownerCompanies, propertyOwners] =
    await Promise.all([
      prisma.maintenanceBudget.findMany({
        orderBy: [{ budgetNumber: 'desc' }, { createdAt: 'desc' }],
      }),
      prisma.budgetCatalogItem.findMany({
        orderBy: [{ usageCount: 'desc' }, { name: 'asc' }],
      }),
      prisma.maintenanceProvider.findMany({
        orderBy: { name: 'asc' },
        select: { id: true, name: true, rut: true, specialty: true },
      }),
      // Solo propiedades activas (excluyendo ocultas desde Propietarios)
      prisma.rentalContract.findMany({
        where: { isOwnerActive: true },
        orderBy: [{ building: 'asc' }, { unitNumber: 'asc' }],
        select: {
          id: true,
          building: true,
          unitNumber: true,
          propertyType: true,
          address: true,
          status: true,
          tenantName: true,
          newAssignee: true,
          assigneeRut: true,
          isOwnerActive: true,
          company: {
            select: {
              id: true,
              code: true,
              name: true,
              rut: true,
              landlordName: true,
            },
          },
        },
      }),
      prisma.ownerCompany.findMany({
        where: { contracts: { some: { isOwnerActive: true } } },
        orderBy: { name: 'asc' },
        select: {
          id: true,
          code: true,
          name: true,
          rut: true,
          landlordName: true,
        },
      }),
      prisma.propertyOwner.findMany({
        where: { isActive: true },
        orderBy: { name: 'asc' },
        select: {
          id: true,
          name: true,
          rut: true,
          isCompany: true,
          companyName: true,
          isActive: true,
        },
      }),
    ])

  const serializedBudgets = budgets.map((b) => ({
    ...b,
    items: resolveBudgetItems(b.items),
    laborItems: resolveLaborItems(b.laborItems, b.laborCost, b.laborDetail),
    createdAt: b.createdAt.toISOString(),
    updatedAt: b.updatedAt.toISOString(),
  }))

  const serializedCatalog = catalogItems.map((c) => ({
    id: c.id,
    name: c.name,
    defaultUnit: c.defaultUnit,
    lastUnitPriceNet: c.lastUnitPriceNet,
    usageCount: c.usageCount,
  }))

  return (
    <PresupuestosManager
      initialBudgets={serializedBudgets}
      initialCatalog={serializedCatalog}
      providers={providers}
      contracts={contracts}
      ownerCompanies={ownerCompanies}
      propertyOwners={propertyOwners}
    />
  )
}
