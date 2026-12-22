import prisma from '@/lib/db'
import { requireAdminAuth } from '@/lib/admin-auth'
import { VouchersManager } from '@/components/admin/VouchersManager'
import { getDefaultManagementCompany } from '@/lib/email-config'
import { redirect } from 'next/navigation'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Vouchers y Liquidaciones de Arriendo | NyS Admin',
  description: 'Gestión de cobros de arriendos, recibos mensuales y recaudación inmobiliaria.',
}

export const dynamic = 'force-dynamic'
export const revalidate = 0

export default async function VouchersAdminPage() {
  const session = await requireAdminAuth('vouchers', 'view')

  // Acceso exclusivo: solo rol Contabilidad (o Superadmin)
  const isContabilidad = session.roleName?.toLowerCase().includes('contabilidad')
  if (!session.isSuperadmin && !isContabilidad) {
    redirect('/admin')
  }

  // 1. Obtener empresas propietarias y administración predeterminada
  const [companies, defaultManagement] = await Promise.all([
    prisma.ownerCompany.findMany({
      where: { contracts: { some: { isOwnerActive: true } } },
      select: { id: true, code: true, name: true },
      orderBy: { code: 'asc' },
    }),
    getDefaultManagementCompany(),
  ])

  // 2. Obtener lista de edificios únicos (solo de contratos con propietarios activos)
  const contracts = await prisma.rentalContract.findMany({
    where: { isOwnerActive: true },
    select: { building: true },
    distinct: ['building'],
    orderBy: { building: 'asc' },
  })
  const buildings = contracts.map((c) => c.building).filter(Boolean)

  // 3. Obtener vouchers de los años activos (2026-2027) con su contrato y empresa
  const vouchers = await prisma.leaseVoucher.findMany({
    where: {
      year: { in: [2026, 2027] },
      contract: {
        isOwnerActive: true,
      },
    },
    include: {
      contract: {
        select: {
          id: true,
          building: true,
          unitNumber: true,
          propertyType: true,
          rol: true,
          address: true,
          storageNumber: true,
          parkingNumber: true,
          tenantName: true,
          tenantRut: true,
          tenantPhone: true,
          tenantEmail: true,
          guarantorRelation: true,
          guarantorPhone: true,
          guarantorEmail: true,
          baseRent: true,
          totalRent: true,
          newAssignee: true,
          assigneeRut: true,
          status: true,
          vouchers: {
            select: {
              id: true,
              month: true,
              year: true,
              receiptNumber: true,
              invoiceNumber: true,
              paymentStatus: true,
              paymentDate: true,
              collectedAmount: true,
              totalMonth: true,
              bank: true,
              paymentMethod: true,
            },
            orderBy: [
              { paymentDate: 'desc' },
              { createdAt: 'desc' },
            ],
            take: 12,
          },
          company: {
            select: {
              id: true,
              code: true,
              name: true,
              rut: true,
              landlordName: true,
              address: true,
              phone: true,
              email: true,
            },
          },
          managementCompany: {
            select: {
              id: true,
              name: true,
              rut: true,
              logoUrl: true,
              email: true,
              phone: true,
              address: true,
              isDefault: true,
            },
          },
        },
      },
      company: {
        select: {
          id: true,
          code: true,
          name: true,
          rut: true,
          landlordName: true,
          address: true,
          phone: true,
          email: true,
        },
      },
    },
    orderBy: [
      { receiptNumber: 'desc' },
      { createdAt: 'desc' },
    ],
  })

  // Formatear datos serializables para el cliente
  const formattedVouchers = vouchers.map((v) => ({
    id: v.id,
    month: v.month,
    year: v.year,
    receiptNumber: v.receiptNumber,
    invoiceNumber: v.invoiceNumber,
    baseRent: v.baseRent,
    adjustmentPercent: v.adjustmentPercent,
    adjustmentAmount: v.adjustmentAmount,
    totalRent: v.totalRent,
    guaranteeAmount: v.guaranteeAmount,
    previousBalance: v.previousBalance,
    previousBalanceLabel: v.previousBalanceLabel,
    carriedOverToVoucherId: v.carriedOverToVoucherId,
    totalMonth: v.totalMonth,
    amountInWords: v.amountInWords,
    paymentStatus: v.paymentStatus,
    paymentDate: v.paymentDate,
    transferAmount: v.transferAmount,
    cashAmount: v.cashAmount,
    depositAmount: v.depositAmount,
    accountsReceivable: v.accountsReceivable,
    bank: v.bank,
    collectedAmount: v.collectedAmount,
    pendingBalance: v.pendingBalance,
    comment: v.comment,
    paymentMethod: v.paymentMethod,
    contract: {
      id: v.contract.id,
      building: v.contract.building,
      unitNumber: v.contract.unitNumber,
      propertyType: v.contract.propertyType,
      rol: v.contract.rol,
      address: v.contract.address,
      storageNumber: v.contract.storageNumber,
      parkingNumber: v.contract.parkingNumber,
      tenantName: v.contract.tenantName,
      tenantRut: v.contract.tenantRut,
      tenantPhone: v.contract.tenantPhone,
      tenantEmail: v.contract.tenantEmail,
      guarantorRelation: v.contract.guarantorRelation,
      guarantorPhone: v.contract.guarantorPhone,
      guarantorEmail: v.contract.guarantorEmail,
      baseRent: v.contract.baseRent,
      totalRent: v.contract.totalRent,
      newAssignee: v.contract.newAssignee,
      assigneeRut: v.contract.assigneeRut,
      vouchersHistory: (v.contract as any).vouchers || [],
      company: v.contract.company || null,
      managementCompany: v.contract.managementCompany || defaultManagement,
    },
    company: v.company || v.contract.company || null,
  }))

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <VouchersManager
        initialVouchers={formattedVouchers}
        companies={companies}
        buildings={buildings}
        currentRole={session.roleName}
        isSuperadmin={session.isSuperadmin}
      />
    </div>
  )
}
