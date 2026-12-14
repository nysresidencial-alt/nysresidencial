'use server'

import prisma from '@/lib/db'
import { revalidatePath } from 'next/cache'
import { requireAdminAuth } from '@/lib/admin-auth'
import nodemailer from 'nodemailer'
import {
  getDefaultManagementCompany,
  getEmailConfig,
  type EmailConfigData,
  type ManagementCompanyInfo,
} from '@/lib/email-config'
import { buildVoucherEmail } from '@/lib/voucher-email-template'
import { buildReajusteEmail } from '@/lib/reajuste-email-template'

async function checkAuth(action: 'view' | 'edit') {
  const session = await requireAdminAuth('vouchers', action)
  const isContabilidad = session.roleName?.toLowerCase().includes('contabilidad')
  if (!session.isSuperadmin && !isContabilidad) {
    throw new Error('Acceso no autorizado: Módulo exclusivo para el rol de Contabilidad')
  }
  return session
}

function revalidateNotificationPaths() {
  revalidatePath('/admin/correos')
  revalidatePath('/admin/vouchers')
  revalidatePath('/admin/arriendos')
  revalidatePath('/admin/reajustes')
  revalidatePath('/admin/contratos')
}

/**
 * Actualiza rápidamente el correo y teléfono de un arrendatario desde el directorio
 */
export async function updateTenantContact(
  contractId: string,
  data: { tenantEmail?: string; tenantPhone?: string }
) {
  await checkAuth('edit')

  try {
    const updated = await prisma.rentalContract.update({
      where: { id: contractId },
      data: {
        tenantEmail:
          data.tenantEmail !== undefined
            ? data.tenantEmail.trim()
              ? data.tenantEmail.trim().toLowerCase()
              : null
            : undefined,
        tenantPhone:
          data.tenantPhone !== undefined
            ? data.tenantPhone.trim()
              ? data.tenantPhone.trim()
              : null
            : undefined,
      },
    })

    revalidateNotificationPaths()

    return { success: true, contract: updated }
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Error al actualizar el contacto'
    return { error: msg }
  }
}

/**
 * Crea o actualiza una Empresa Administradora (NyS, Sunrise, Candy, etc.)
 */
export async function saveManagementCompany(data: {
  id?: string
  name: string
  rut?: string | null
  logoUrl?: string | null
  email?: string | null
  phone?: string | null
  address?: string | null
  isDefault?: boolean
}): Promise<{ success?: boolean; company?: ManagementCompanyInfo; error?: string }> {
  await checkAuth('edit')

  const cleanName = (data.name || '').trim()
  if (!cleanName) {
    return { error: 'El nombre de la administración es obligatorio' }
  }

  try {
    const makeDefault = Boolean(data.isDefault)
    if (makeDefault) {
      await prisma.managementCompany.updateMany({
        data: { isDefault: false },
      })
    }

    const payload = {
      name: cleanName,
      rut: data.rut?.trim() || null,
      logoUrl: data.logoUrl?.trim() || null,
      email: data.email?.trim().toLowerCase() || null,
      phone: data.phone?.trim() || null,
      address: data.address?.trim() || null,
      isDefault: makeDefault,
    }

    const saved = data.id
      ? await prisma.managementCompany.update({
          where: { id: data.id },
          data: payload,
          include: { _count: { select: { contracts: true } } },
        })
      : await prisma.managementCompany.create({
          data: payload,
          include: { _count: { select: { contracts: true } } },
        })

    revalidateNotificationPaths()

    return {
      success: true,
      company: {
        id: saved.id,
        name: saved.name,
        rut: saved.rut,
        logoUrl: saved.logoUrl,
        email: saved.email,
        phone: saved.phone,
        address: saved.address,
        isDefault: saved.isDefault,
        contractsCount: saved._count.contracts,
      },
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error al guardar la administración'
    return { error: msg }
  }
}

/**
 * Marca una Administración como la predeterminada del sistema
 */
export async function setDefaultManagementCompany(id: string) {
  await checkAuth('edit')

  try {
    await prisma.$transaction([
      prisma.managementCompany.updateMany({ data: { isDefault: false } }),
      prisma.managementCompany.update({
        where: { id },
        data: { isDefault: true },
      }),
    ])

    revalidateNotificationPaths()
    return { success: true }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error al marcar como predeterminada'
    return { error: msg }
  }
}

/**
 * Elimina una Empresa Administradora (desvincula sus contratos dejando managementCompanyId = null)
 */
export async function deleteManagementCompany(id: string) {
  await checkAuth('edit')

  try {
    const target = await prisma.managementCompany.findUnique({
      where: { id },
      select: { isDefault: true },
    })

    await prisma.managementCompany.delete({ where: { id } })

    // Si era la predeterminada, marcar otra como predeterminada si existe
    if (target?.isDefault) {
      const next = await prisma.managementCompany.findFirst({ orderBy: { name: 'asc' } })
      if (next) {
        await prisma.managementCompany.update({
          where: { id: next.id },
          data: { isDefault: true },
        })
      }
    }

    revalidateNotificationPaths()
    return { success: true }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error al eliminar la administración'
    return { error: msg }
  }
}

/**
 * Asigna una Administración a un contrato individual
 */
export async function assignContractManagementCompany(
  contractId: string,
  managementCompanyId: string | null
) {
  await checkAuth('edit')

  try {
    const updated = await prisma.rentalContract.update({
      where: { id: contractId },
      data: {
        managementCompanyId: managementCompanyId || null,
      },
      select: {
        id: true,
        managementCompanyId: true,
      },
    })

    revalidateNotificationPaths()
    return { success: true, contract: updated }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error al asignar administración'
    return { error: msg }
  }
}

/**
 * Asigna una Administración en lote a múltiples contratos seleccionados
 */
export async function bulkAssignManagementCompany(
  contractIds: string[],
  managementCompanyId: string | null
) {
  await checkAuth('edit')

  if (!contractIds || contractIds.length === 0) {
    return { error: 'Selecciona al menos un arriendo para asignar' }
  }

  try {
    const result = await prisma.rentalContract.updateMany({
      where: { id: { in: contractIds } },
      data: {
        managementCompanyId: managementCompanyId || null,
      },
    })

    revalidateNotificationPaths()
    return { success: true, count: result.count }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error en la asignación masiva'
    return { error: msg }
  }
}

/**
 * Guarda los cambios en la configuración del correo (modo test, casilla y plantillas de Vouchers y Reajustes)
 */
export async function saveEmailConfig(
  data: Partial<EmailConfigData>
): Promise<{ success: boolean; config?: EmailConfigData; error?: string }> {
  await checkAuth('edit')

  try {
    const current = await getEmailConfig()
    const nextConfig: EmailConfigData = {
      ...current,
      ...data,
    }

    await prisma.siteContent.upsert({
      where: { key: 'email_config' },
      update: {
        title: 'Configuración de Correos y Plantillas',
        content: JSON.stringify(nextConfig),
      },
      create: {
        key: 'email_config',
        title: 'Configuración de Correos y Plantillas',
        content: JSON.stringify(nextConfig),
      },
    })

    revalidateNotificationPaths()
    return { success: true, config: nextConfig }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error al guardar la configuración'
    return { success: false, error: msg }
  }
}

/**
 * Dispara un correo de prueba interno (Voucher o Reajuste) con el branding de la Administración seleccionada
 */
export async function sendTestEmailAction(
  targetEmail: string,
  options?: {
    templateType?: 'voucher' | 'reajuste'
    managementCompanyId?: string | null
    siteOrigin?: string
  }
) {
  await checkAuth('view')

  const email = targetEmail.trim().toLowerCase()
  if (!email || !email.includes('@')) {
    return { error: 'Ingresa un correo de destino válido' }
  }

  const config = await getEmailConfig()
  const templateType = options?.templateType || 'voucher'

  let management: ManagementCompanyInfo | null = null
  if (options?.managementCompanyId) {
    const found = await prisma.managementCompany.findUnique({
      where: { id: options.managementCompanyId },
    })
    if (found) {
      management = {
        id: found.id,
        name: found.name,
        rut: found.rut,
        logoUrl: found.logoUrl,
        email: found.email,
        phone: found.phone,
        address: found.address,
        isDefault: found.isDefault,
      }
    }
  }
  if (!management) {
    management = await getDefaultManagementCompany()
  }

  const built =
    templateType === 'reajuste'
      ? buildReajusteEmail({
          config,
          management,
          tenantName: 'Inés Urrutia Pinto',
          tenantEmail: 'cliente@ejemplo.cl',
          building: 'LIBERTADOR',
          unitNumber: 'D-201',
          periodLabel: 'Enero 2027',
          effectiveDate: '2027-01-01',
          previousRent: 500000,
          adjustmentAmount: 15000,
          newRent: 515000,
          appliedRate: 3,
          baseRate: 3,
          ruleApplied: 'Completa (3%)',
          monthsElapsed: 12,
          isTestMode: true,
          testEmailTarget: email,
          siteOrigin: options?.siteOrigin,
        })
      : buildVoucherEmail({
          config,
          management,
          receiptNumber: '540',
          tenantName: 'Inés Urrutia Pinto',
          tenantEmail: 'cliente@ejemplo.cl',
          building: 'LIBERTADOR',
          unitNumber: 'D-201',
          month: 'Noviembre',
          year: 2026,
          totalAmount: 303773,
          paymentDate: new Date().toLocaleDateString('es-CL'),
          isTestMode: true,
          testEmailTarget: email,
          siteOrigin: options?.siteOrigin,
        })

  const smtpHost = process.env.SMTP_HOST
  const smtpUser = process.env.SMTP_USER
  const smtpPass = process.env.SMTP_PASS
  const smtpPort = process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : 465

  if (smtpHost && smtpUser && smtpPass) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      })

      const fromAddress = process.env.SMTP_FROM || smtpUser
      const cleanFromEmail = fromAddress.includes('<')
        ? fromAddress.match(/<([^>]+)>/)?.[1] || smtpUser
        : fromAddress

      const info = await transporter.sendMail({
        from: `"${management.name}" <${cleanFromEmail}>`,
        replyTo: management.email || undefined,
        to: email,
        subject: built.subject,
        html: built.html,
      })

      return {
        success: true,
        realSent: true,
        messageId: info.messageId,
        message: `Correo de prueba (${templateType === 'reajuste' ? 'Reajuste' : 'Voucher'} · ${management.name}) enviado a ${email}`,
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Error desconocido SMTP'
      return { error: `Error SMTP: ${msg}` }
    }
  }

  return {
    success: true,
    realSent: false,
    message: `Prueba simulada correctamente (${management.name}) para ${email}. Para recepción real se requieren credenciales SMTP en .env.`,
  }
}
