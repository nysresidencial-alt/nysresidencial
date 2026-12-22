import prisma from '@/lib/db'
import { requireAdminAuth } from '@/lib/admin-auth'
import { WorkOrdersManager } from '@/components/admin/WorkOrdersManager'
import { resolveWorkOrderTasks } from '@/lib/work-order-pdf'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Órdenes de Trabajo | Mantención NYS',
  description: 'Emisión, control y descarga PDF de Órdenes de Trabajo de mantención.',
}

export default async function OrdenesTrabajoPage() {
  await requireAdminAuth('ordenes_trabajo', 'view')

  const [workOrders, providers, contracts, ownerCompanies, propertyOwners] = await Promise.all([
    prisma.workOrder.findMany({
      orderBy: [{ orderNumber: 'desc' }, { createdAt: 'desc' }],
    }),
    prisma.maintenanceProvider.findMany({
      orderBy: { name: 'asc' },
    }),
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

  const serializedOrders = workOrders.map((o) => ({
    ...o,
    tasks: resolveWorkOrderTasks(o),
    createdAt: o.createdAt.toISOString(),
    updatedAt: o.updatedAt.toISOString(),
  }))

  const serializedProviders = providers.map((p) => ({
    ...p,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  }))

  const maxOrderNum = workOrders.reduce((max, o) => (o.orderNumber > max ? o.orderNumber : max), 0)

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1600px] mx-auto">
      <WorkOrdersManager
        initialOrders={serializedOrders}
        initialProviders={serializedProviders}
        contracts={contracts}
        ownerCompanies={ownerCompanies}
        propertyOwners={propertyOwners}
        suggestedNextNumber={maxOrderNum + 1}
      />
    </div>
  )
}
