import prisma from '@/lib/db'
import { requireAdminAuth } from '@/lib/admin-auth'
import { redirect } from 'next/navigation'
import { ReajustesManager } from '@/components/admin/ReajustesManager'
import { getEmailConfig, getManagementCompanies } from '@/lib/email-config'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Reajustes de Arriendo | NyS Admin',
  description: 'Gestión de reajustes semestrales por tasa, reglas proporcionales, historial y notificaciones por correo.',
}

export const dynamic = 'force-dynamic'
export const revalidate = 0

export default async function ReajustesAdminPage() {
  const session = await requireAdminAuth('vouchers', 'view')

  const isContabilidad = session.roleName?.toLowerCase().includes('contabilidad')
  if (!session.isSuperadmin && !isContabilidad) {
    redirect('/admin')
  }

  const [companies, contracts, emailConfig, managementCompanies, prodEmailJobs] = await Promise.all([
    prisma.ownerCompany.findMany({
      where: { contracts: { some: { isOwnerActive: true } } },
      select: { id: true, code: true, name: true },
      orderBy: { code: 'asc' },
    }),
    prisma.rentalContract.findMany({
      where: {
        status: 'Ocupado',
        isOwnerActive: true,
      },
      include: {
        company: {
          select: { id: true, code: true, name: true },
        },
        managementCompany: true,
        rentAdjustments: {
          orderBy: { createdAt: 'desc' },
        },
      },
      orderBy: [
        { building: 'asc' },
        { unitNumber: 'asc' },
      ],
    }),
    getEmailConfig(),
    getManagementCompanies(),
    prisma.emailJob.findMany({
      where: {
        status: 'SENT',
        mode: 'PRODUCCION',
        contractId: { not: null },
      },
      select: {
        contractId: true,
        batchLabel: true,
      },
    }),
  ])

  const serializedContracts = contracts.map((c) => ({
    id: c.id,
    companyId: c.companyId,
    company: c.company,
    newAssignee: c.newAssignee,
    managementCompanyId: c.managementCompanyId,
    managementCompany: c.managementCompany
      ? {
          id: c.managementCompany.id,
          name: c.managementCompany.name,
          rut: c.managementCompany.rut,
          logoUrl: c.managementCompany.logoUrl,
          email: c.managementCompany.email,
          phone: c.managementCompany.phone,
          address: c.managementCompany.address,
          isDefault: c.managementCompany.isDefault,
        }
      : null,
    building: c.building,
    unitNumber: c.unitNumber,
    propertyType: c.propertyType,
    contractDate: c.contractDate,
    tenantName: c.tenantName,
    tenantRut: c.tenantRut,
    tenantEmail: c.tenantEmail,
    tenantPhone: c.tenantPhone,
    baseRent: c.baseRent,
    adjustmentType: c.adjustmentType,
    adjustmentFrequency: c.adjustmentFrequency,
    adjustmentPercentage: c.adjustmentPercentage,
    adjustmentAmount: c.adjustmentAmount,
    totalRent: c.totalRent,
    previousRent: c.previousRent,
    isAudited: c.isAudited,
    auditedAt: c.auditedAt ? c.auditedAt.toISOString() : null,
    updatedAt: c.updatedAt.toISOString(),
    rentAdjustments: c.rentAdjustments.map((adj) => ({
      id: adj.id,
      contractId: adj.contractId,
      periodLabel: adj.periodLabel,
      effectiveDate: adj.effectiveDate,
      adjustmentType: adj.adjustmentType,
      mode: adj.mode,
      ruleApplied: adj.ruleApplied,
      monthsElapsed: adj.monthsElapsed,
      baseRate: adj.baseRate,
      appliedRate: adj.appliedRate,
      previousRent: adj.previousRent,
      adjustmentAmount: adj.adjustmentAmount,
      newRent: adj.newRent,
      notes: adj.notes,
      notifiedAt: adj.notifiedAt ? adj.notifiedAt.toISOString() : null,
      notifiedTo: adj.notifiedTo,
      notifiedMode: adj.notifiedMode,
      createdBy: adj.createdBy,
      createdAt: adj.createdAt.toISOString(),
    })),
  }))

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">
      <ReajustesManager
        initialContracts={serializedContracts}
        companies={companies}
        initialEmailConfig={emailConfig}
        managementCompanies={managementCompanies}
        prodNotifiedJobs={prodEmailJobs.filter((j): j is { contractId: string; batchLabel: string } => Boolean(j.contractId))}
      />
    </div>
  )
}
