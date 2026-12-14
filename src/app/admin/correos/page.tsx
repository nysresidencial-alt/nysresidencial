import React from 'react'
import prisma from '@/lib/db'
import { requireAdminAuth } from '@/lib/admin-auth'
import { redirect } from 'next/navigation'
import { CorreosManager, TenantContractItem } from '@/components/admin/CorreosManager'
import { getEmailConfig, getManagementCompanies } from '@/lib/email-config'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Notificaciones y Administraciones | NyS Admin',
  description: 'Gestión centralizada de correos de Vouchers y Reajustes, empresas administradoras y asignación de arriendos.',
}

export const dynamic = 'force-dynamic'

export default async function AdminCorreosPage() {
  const session = await requireAdminAuth('vouchers', 'view')
  const isContabilidad = session.roleName?.toLowerCase().includes('contabilidad')

  if (!session.isSuperadmin && !isContabilidad) {
    redirect('/admin')
  }

  const [contracts, initialConfig, managementCompanies] = await Promise.all([
    prisma.rentalContract.findMany({
      where: { isOwnerActive: true },
      include: {
        company: {
          select: {
            id: true,
            code: true,
            name: true,
          },
        },
      },
      orderBy: [
        { building: 'asc' },
        { unitNumber: 'asc' },
        { tenantName: 'asc' },
      ],
    }),
    getEmailConfig(),
    getManagementCompanies(),
  ])

  const formattedContracts: TenantContractItem[] = contracts.map((c) => ({
    id: c.id,
    building: c.building,
    unitNumber: c.unitNumber,
    propertyType: c.propertyType,
    status: c.status,
    tenantName: c.tenantName,
    tenantRut: c.tenantRut,
    tenantPhone: c.tenantPhone,
    tenantEmail: c.tenantEmail,
    managementCompanyId: c.managementCompanyId,
    company: c.company,
  }))

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">
      <CorreosManager
        initialContracts={formattedContracts}
        initialConfig={initialConfig}
        initialManagementCompanies={managementCompanies}
      />
    </div>
  )
}
