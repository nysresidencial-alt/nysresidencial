import prisma from '@/lib/db'
import {
  EmailConfigData,
  DEFAULT_EMAIL_CONFIG,
  ManagementCompanyInfo,
  FALLBACK_MANAGEMENT_COMPANY,
} from './email-config-types'

export * from './email-config-types'

/**
 * Obtiene la configuración de correo y plantillas (Vouchers + Reajustes) almacenada en DB
 */
export async function getEmailConfig(): Promise<EmailConfigData> {
  try {
    const record = await prisma.siteContent.findUnique({
      where: { key: 'email_config' },
    })

    if (record?.content) {
      const parsed = JSON.parse(record.content)
      return {
        ...DEFAULT_EMAIL_CONFIG,
        ...parsed,
      }
    }
  } catch (err) {
    console.error('Error cargando configuración de correo:', err)
  }
  return DEFAULT_EMAIL_CONFIG
}

/**
 * Garantiza que existan las administraciones iniciales (NyS, Sunrise, Candy) si la tabla está vacía,
 * y retorna el listado completo ordenado (predeterminada primero, luego alfabético).
 */
export async function getManagementCompanies(): Promise<ManagementCompanyInfo[]> {
  try {
    const existingCount = await prisma.managementCompany.count()
    if (existingCount === 0) {
      await prisma.managementCompany.createMany({
        data: [
          {
            name: 'NyS Negocios y Soluciones Inmobiliarias',
            rut: null,
            logoUrl: '/logo-nys.png',
            email: 'contacto@nys.cl',
            phone: '+56 9 9289 3145',
            address: '1 Sur Nº885, Talca',
            isDefault: true,
          },
          {
            name: 'Administración Sunrise',
            rut: null,
            logoUrl: null,
            email: 'administracion@sunrisechile.cl',
            phone: '+56 9 9885 9496',
            address: '1 Sur Nº885, Talca',
            isDefault: false,
          },
          {
            name: 'Candy',
            rut: null,
            logoUrl: null,
            email: null,
            phone: null,
            address: null,
            isDefault: false,
          },
        ],
        skipDuplicates: true,
      })
    }

    const rows = await prisma.managementCompany.findMany({
      include: {
        _count: {
          select: { contracts: true },
        },
      },
      orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
    })

    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      rut: r.rut,
      logoUrl: r.logoUrl,
      email: r.email,
      phone: r.phone,
      address: r.address,
      isDefault: r.isDefault,
      contractsCount: r._count.contracts,
    }))
  } catch (err) {
    console.error('Error cargando administraciones:', err)
    return [FALLBACK_MANAGEMENT_COMPANY]
  }
}

/**
 * Retorna la administración predeterminada (o la primera disponible, o fallback)
 */
export async function getDefaultManagementCompany(): Promise<ManagementCompanyInfo> {
  try {
    const def = await prisma.managementCompany.findFirst({
      where: { isDefault: true },
    })
    if (def) {
      return {
        id: def.id,
        name: def.name,
        rut: def.rut,
        logoUrl: def.logoUrl,
        email: def.email,
        phone: def.phone,
        address: def.address,
        isDefault: def.isDefault,
      }
    }
    const first = await prisma.managementCompany.findFirst({
      orderBy: { createdAt: 'asc' },
    })
    if (first) {
      return {
        id: first.id,
        name: first.name,
        rut: first.rut,
        logoUrl: first.logoUrl,
        email: first.email,
        phone: first.phone,
        address: first.address,
        isDefault: first.isDefault,
      }
    }
  } catch (err) {
    console.error('Error obteniendo administración por defecto:', err)
  }
  return FALLBACK_MANAGEMENT_COMPANY
}
