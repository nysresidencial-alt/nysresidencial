import prisma from '@/lib/db'
import { requireAdminAuth } from '@/lib/admin-auth'
import { redirect } from 'next/navigation'
import { ArriendosManager } from '@/components/admin/ArriendosManager'
import { resolveWorkOrderTasks } from '@/lib/work-order-pdf'
import { resolveBudgetItems, resolveLaborItems } from '@/lib/budget-pdf'
import { normalizeAdditionalContacts } from '@/lib/contract-contacts'
import { getManagementCompanies } from '@/lib/email-config'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Maestro de Arriendos e Inmuebles | NyS Admin',
  description: 'Gestión integral de propiedades en arriendo, contratos, datos de arrendatarios y reajustes.',
}

export default async function ArriendosAdminPage() {
  const session = await requireAdminAuth('vouchers', 'view')

  // Restricción: exclusivo rol Contabilidad o Superadmin
  const isContabilidad = session.roleName?.toLowerCase().includes('contabilidad')
  if (!session.isSuperadmin && !isContabilidad) {
    redirect('/admin')
  }

  // 1. Obtener empresas propietarias y administraciones
  const [companies, managementCompanies] = await Promise.all([
    prisma.ownerCompany.findMany({
      where: { contracts: { some: { isOwnerActive: true } } },
      select: { id: true, code: true, name: true },
      orderBy: { code: 'asc' },
    }),
    getManagementCompanies(),
  ])

  // 2. Obtener lista de edificios únicos (solo de contratos con propietarios activos)
  const buildingRecords = await prisma.rentalContract.findMany({
    where: { isOwnerActive: true },
    select: { building: true },
    distinct: ['building'],
    orderBy: { building: 'asc' },
  })
  const buildings = buildingRecords.map((b) => b.building).filter(Boolean)

  // 3. Obtener todos los contratos activos con su empresa y última liquidación/voucher
  const contracts = await prisma.rentalContract.findMany({
    where: { isOwnerActive: true },
    include: {
      company: {
        select: { id: true, code: true, name: true },
      },
      managementCompany: {
        select: { id: true, name: true, rut: true, email: true, phone: true },
      },
      vouchers: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: {
          receiptNumber: true,
          invoiceNumber: true,
          totalMonth: true,
          pendingBalance: true,
          paymentStatus: true,
          month: true,
          year: true,
          paymentDate: true,
        },
      },
      workOrders: {
        orderBy: [{ orderNumber: 'desc' }, { createdAt: 'desc' }],
      },
      budgets: {
        orderBy: [{ budgetNumber: 'desc' }, { createdAt: 'desc' }],
      },
    },
    orderBy: [
      { building: 'asc' },
      { unitNumber: 'asc' },
    ],
  })

  // Formatear datos serializables para el cliente
  const formattedContracts = contracts.map((c) => ({
    id: c.id,
    companyId: c.companyId,
    managementCompanyId: c.managementCompanyId,
    managementCompany: c.managementCompany,
    newAssignee: c.newAssignee,
    building: c.building,
    unitNumber: c.unitNumber,
    propertyType: c.propertyType,
    rol: c.rol,
    address: c.address,
    storageNumber: c.storageNumber,
    parkingNumber: c.parkingNumber,
    contractDate: c.contractDate,
    contractEndDate: c.contractEndDate,
    renewalPeriod: c.renewalPeriod,
    autoRenewal: c.autoRenewal,
    noticeDays: c.noticeDays,
    status: c.status,
    tenantName: c.tenantName,
    tenantRut: c.tenantRut,
    tenantPhone: c.tenantPhone,
    tenantEmail: c.tenantEmail,
    otherContactInfo: c.otherContactInfo,
    legalRepName: c.legalRepName,
    legalRepRut: c.legalRepRut,
    legalRepPhone: c.legalRepPhone,
    additionalContacts: normalizeAdditionalContacts(c.additionalContacts),
    guarantorName: c.guarantorName,
    guarantorRut: c.guarantorRut,
    guarantorRelation: c.guarantorRelation,
    guarantorPhone: c.guarantorPhone,
    guarantorEmail: c.guarantorEmail,
    baseRent: c.baseRent,
    adjustmentType: c.adjustmentType,
    adjustmentFrequency: c.adjustmentFrequency,
    paymentDueDay: c.paymentDueDay,
    adjustmentPercentage: c.adjustmentPercentage,
    adjustmentAmount: c.adjustmentAmount,
    totalRent: c.totalRent,
    guaranteeAmount: c.guaranteeAmount,
    expensesCharge: c.expensesCharge,
    expensesPayment: c.expensesPayment,
    previousRent: c.previousRent,
    isAudited: c.isAudited,
    auditedAt: c.auditedAt ? c.auditedAt.toISOString() : null,
    auditedBy: c.auditedBy,
    auditNotes: c.auditNotes,
    company: c.company,
    workOrders: c.workOrders.map((wo) => ({
      ...wo,
      tasks: resolveWorkOrderTasks(wo),
      createdAt: wo.createdAt.toISOString(),
      updatedAt: wo.updatedAt.toISOString(),
    })),
    budgets: c.budgets.map((b) => ({
      ...b,
      items: resolveBudgetItems(b.items),
      laborItems: resolveLaborItems(b.laborItems, b.laborCost, b.laborDetail),
      createdAt: b.createdAt.toISOString(),
      updatedAt: b.updatedAt.toISOString(),
    })),
    latestVoucher: c.vouchers[0]
      ? {
          receiptNumber: c.vouchers[0].receiptNumber,
          invoiceNumber: c.vouchers[0].invoiceNumber,
          totalMonth: c.vouchers[0].totalMonth,
          pendingBalance: c.vouchers[0].pendingBalance,
          paymentStatus: c.vouchers[0].paymentStatus,
          month: c.vouchers[0].month,
          year: c.vouchers[0].year,
          paymentDate: c.vouchers[0].paymentDate,
        }
      : null,
  }))

  return (
    <div className="w-full min-w-0">
      <ArriendosManager
        initialContracts={formattedContracts}
        companies={companies}
        managementCompanies={managementCompanies}
        buildings={buildings}
        isSuperadmin={session.isSuperadmin}
      />
    </div>
  )
}
