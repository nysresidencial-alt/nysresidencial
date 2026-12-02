'use server'

import prisma from '@/lib/db'
import { revalidatePath } from 'next/cache'
import { getAdminSession, hasPermission } from '@/lib/admin-auth'
import { WorkOrderTask } from '@/lib/work-order-pdf'

async function requireWorkOrderPermission(action: 'view' | 'create' | 'edit' | 'delete') {
  const session = await getAdminSession()
  if (!session) {
    // Fallback compatibilidad sesión mock / superadmin si aplica
    const { cookies } = await import('next/headers')
    const hasMock = (await cookies()).get('mock_admin_session')?.value === 'true'
    if (hasMock) {
      return {
        id: 'mock-superadmin',
        name: 'Superadmin',
        email: 'admin@nys.cl',
        roleName: 'Superadmin',
        isSuperadmin: true,
      }
    }
    throw new Error('No autorizado. Debes iniciar sesión.')
  }
  if (!session.isSuperadmin && !hasPermission(session, 'ordenes_trabajo', action)) {
    throw new Error('No tienes permisos suficientes para realizar esta acción en Órdenes de Trabajo.')
  }
  return session
}

export interface WorkOrderInput {
  orderNumber?: number | null
  status?: string
  startDate?: string | null
  endDate?: string | null
  contractId?: string | null
  ownerName: string
  propertyName: string
  unitLabel?: string
  unitNumber?: string | null
  billedTo?: string | null
  billedToRut?: string | null
  description: string
  tasks?: WorkOrderTask[] | null
  materialsCost?: number
  laborCost?: number
  laborDetail?: string | null
  totalCost?: number
  providerId?: string | null
  providerName?: string | null
  providerRut?: string | null
  bankName?: string | null
  accountType?: string | null
  accountNumber?: string | null
  providerEmail?: string | null
  tenantName?: string | null
  observations?: string | null
  saveProvider?: boolean
}

export interface MaintenanceProviderInput {
  id?: string
  name: string
  rut?: string | null
  bankName?: string | null
  accountType?: string | null
  accountNumber?: string | null
  email?: string | null
  phone?: string | null
  specialty?: string | null
}

function cleanUpper(val: string | null | undefined): string | null {
  if (val === null || val === undefined) return null
  const trimmed = val.trim()
  return trimmed.length > 0 ? trimmed.toUpperCase() : null
}

function cleanLower(val: string | null | undefined): string | null {
  if (val === null || val === undefined) return null
  const trimmed = val.trim()
  return trimmed.length > 0 ? trimmed.toLowerCase() : null
}

function cleanStr(val: string | null | undefined): string | null {
  if (val === null || val === undefined) return null
  const trimmed = val.trim()
  return trimmed.length > 0 ? trimmed : null
}

function normalizeTasks(input: WorkOrderInput): {
  tasks: WorkOrderTask[]
  description: string
  materialsCost: number
  laborCost: number
  laborDetail: string | null
  totalCost: number
} {
  if (Array.isArray(input.tasks) && input.tasks.length > 0) {
    const cleaned: WorkOrderTask[] = input.tasks
      .map((t) => {
        const mat = Math.round(Number(t.materialsCost) || 0)
        const lab = Math.round(Number(t.laborCost) || 0)
        const sub =
          t.subtotal !== undefined && t.subtotal !== null && !isNaN(Number(t.subtotal))
            ? Math.round(Number(t.subtotal))
            : mat + lab
        return {
          description: (t.description || '').trim().toUpperCase(),
          materialsCost: mat,
          laborCost: lab,
          laborDetail: cleanUpper(t.laborDetail),
          subtotal: sub,
        }
      })
      .filter((t) => t.description.length > 0 || t.materialsCost > 0 || t.laborCost > 0)

    if (cleaned.length > 0) {
      const sumMat = cleaned.reduce((s, t) => s + t.materialsCost, 0)
      const sumLab = cleaned.reduce((s, t) => s + t.laborCost, 0)
      const sumSub = cleaned.reduce((s, t) => s + (t.subtotal ?? t.materialsCost + t.laborCost), 0)
      const joinedDesc =
        cleaned.length === 1
          ? cleaned[0].description
          : cleaned.map((t, i) => `${i + 1}. ${t.description}`).join('\n')
      const totalCost =
        input.totalCost !== undefined && input.totalCost !== null && !isNaN(Number(input.totalCost))
          ? Math.round(Number(input.totalCost))
          : sumSub
      return {
        tasks: cleaned,
        description: joinedDesc,
        materialsCost: sumMat,
        laborCost: sumLab,
        laborDetail: cleaned[0].laborDetail,
        totalCost,
      }
    }
  }

  const description = (input.description || '').trim().toUpperCase()
  const materialsCost = Math.round(Number(input.materialsCost) || 0)
  const laborCost = Math.round(Number(input.laborCost) || 0)
  const laborDetail = cleanUpper(input.laborDetail)
  const totalCost =
    input.totalCost !== undefined && input.totalCost !== null && !isNaN(Number(input.totalCost))
      ? Math.round(Number(input.totalCost))
      : materialsCost + laborCost

  return {
    tasks: [
      {
        description,
        materialsCost,
        laborCost,
        laborDetail,
        subtotal: totalCost,
      },
    ],
    description,
    materialsCost,
    laborCost,
    laborDetail,
    totalCost,
  }
}

async function syncProviderFromOrder(input: WorkOrderInput) {
  const name = cleanUpper(input.providerName)
  if (!input.saveProvider || !name) {
    return { providerId: input.providerId || null, savedProvider: null }
  }

  const rut = cleanUpper(input.providerRut)
  const bankName = cleanUpper(input.bankName)
  const accountType = cleanUpper(input.accountType)
  const accountNumber = cleanUpper(input.accountNumber)
  const email = cleanLower(input.providerEmail)

  // Buscar proveedor existente por ID, RUT o nombre exacto (case-insensitive)
  let existing = null
  if (input.providerId) {
    existing = await prisma.maintenanceProvider.findUnique({ where: { id: input.providerId } })
  }
  if (!existing && rut) {
    existing = await prisma.maintenanceProvider.findFirst({
      where: { rut: { equals: rut, mode: 'insensitive' } },
    })
  }
  if (!existing) {
    existing = await prisma.maintenanceProvider.findFirst({
      where: { name: { equals: name, mode: 'insensitive' } },
    })
  }

  if (existing) {
    const updated = await prisma.maintenanceProvider.update({
      where: { id: existing.id },
      data: {
        name,
        rut: rut ?? existing.rut,
        bankName: bankName ?? existing.bankName,
        accountType: accountType ?? existing.accountType,
        accountNumber: accountNumber ?? existing.accountNumber,
        email: email ?? existing.email,
      },
    })
    return { providerId: updated.id, savedProvider: updated }
  }

  const created = await prisma.maintenanceProvider.create({
    data: {
      name,
      rut,
      bankName,
      accountType,
      accountNumber,
      email,
    },
  })
  return { providerId: created.id, savedProvider: created }
}

export async function createWorkOrder(input: WorkOrderInput) {
  try {
    const session = await requireWorkOrderPermission('create')

    const ownerName = (input.ownerName || '').trim().toUpperCase()
    const propertyName = (input.propertyName || '').trim().toUpperCase()
    const normalized = normalizeTasks(input)

    if (!propertyName) {
      return { success: false, error: 'El campo PROPIEDAD es obligatorio.' }
    }
    if (!normalized.description) {
      return { success: false, error: 'Debes indicar al menos una DESCRIPCIÓN de tarea.' }
    }

    // Calcular correlativo si no viene o validar que no esté repetido
    let orderNumber = Number(input.orderNumber)
    if (!orderNumber || !Number.isInteger(orderNumber) || orderNumber < 1) {
      const last = await prisma.workOrder.findFirst({
        orderBy: { orderNumber: 'desc' },
        select: { orderNumber: true },
      })
      orderNumber = (last?.orderNumber || 0) + 1
    } else {
      const duplicate = await prisma.workOrder.findUnique({
        where: { orderNumber },
        select: { id: true },
      })
      if (duplicate) {
        return {
          success: false,
          error: `Ya existe una Orden de Trabajo con el N° ${orderNumber}. Elige otro número.`,
        }
      }
    }

    const { providerId, savedProvider } = await syncProviderFromOrder(input)

    const order = await prisma.workOrder.create({
      data: {
        orderNumber,
        status: input.status || 'En Proceso',
        startDate: cleanStr(input.startDate),
        endDate: cleanStr(input.endDate),
        contractId: cleanStr(input.contractId),
        ownerName,
        propertyName,
        unitLabel: (input.unitLabel || 'CASA').trim().toUpperCase() || 'CASA',
        unitNumber: cleanUpper(input.unitNumber),
        billedTo: cleanUpper(input.billedTo),
        billedToRut: cleanUpper(input.billedToRut),
        description: normalized.description,
        tasks: normalized.tasks as any,
        materialsCost: normalized.materialsCost,
        laborCost: normalized.laborCost,
        laborDetail: normalized.laborDetail,
        totalCost: normalized.totalCost,
        providerId,
        providerName: cleanUpper(input.providerName),
        providerRut: cleanUpper(input.providerRut),
        bankName: cleanUpper(input.bankName),
        accountType: cleanUpper(input.accountType),
        accountNumber: cleanUpper(input.accountNumber),
        providerEmail: cleanLower(input.providerEmail),
        tenantName: cleanUpper(input.tenantName),
        observations: cleanUpper(input.observations),
        createdBy: session.email || session.name,
      },
    })

    revalidatePath('/admin/ordenes-trabajo')
    return {
      success: true,
      order: {
        ...order,
        tasks: (Array.isArray(order.tasks) ? order.tasks : normalized.tasks) as WorkOrderTask[],
        createdAt: order.createdAt.toISOString(),
        updatedAt: order.updatedAt.toISOString(),
      },
      savedProvider: savedProvider
        ? {
            ...savedProvider,
            createdAt: savedProvider.createdAt.toISOString(),
            updatedAt: savedProvider.updatedAt.toISOString(),
          }
        : null,
    }
  } catch (err: any) {
    console.error('Error in createWorkOrder:', err)
    return { success: false, error: err.message || 'Error al crear la orden de trabajo.' }
  }
}

export async function updateWorkOrder(id: string, input: WorkOrderInput) {
  try {
    await requireWorkOrderPermission('edit')

    const existing = await prisma.workOrder.findUnique({ where: { id } })
    if (!existing) {
      return { success: false, error: 'Orden de trabajo no encontrada.' }
    }

    const ownerName = (input.ownerName || '').trim().toUpperCase()
    const propertyName = (input.propertyName || '').trim().toUpperCase()
    const normalized = normalizeTasks(input)

    if (!propertyName) {
      return { success: false, error: 'El campo PROPIEDAD es obligatorio.' }
    }
    if (!normalized.description) {
      return { success: false, error: 'Debes indicar al menos una DESCRIPCIÓN de tarea.' }
    }

    const orderNumber = Number(input.orderNumber) || existing.orderNumber
    if (orderNumber !== existing.orderNumber) {
      const duplicate = await prisma.workOrder.findUnique({
        where: { orderNumber },
        select: { id: true },
      })
      if (duplicate && duplicate.id !== id) {
        return {
          success: false,
          error: `Ya existe otra Orden de Trabajo con el N° ${orderNumber}.`,
        }
      }
    }

    const { providerId, savedProvider } = await syncProviderFromOrder(input)

    const order = await prisma.workOrder.update({
      where: { id },
      data: {
        orderNumber,
        status: input.status || existing.status,
        startDate: cleanStr(input.startDate),
        endDate: cleanStr(input.endDate),
        contractId: cleanStr(input.contractId),
        ownerName,
        propertyName,
        unitLabel: (input.unitLabel || 'CASA').trim().toUpperCase() || 'CASA',
        unitNumber: cleanUpper(input.unitNumber),
        billedTo: cleanUpper(input.billedTo),
        billedToRut: cleanUpper(input.billedToRut),
        description: normalized.description,
        tasks: normalized.tasks as any,
        materialsCost: normalized.materialsCost,
        laborCost: normalized.laborCost,
        laborDetail: normalized.laborDetail,
        totalCost: normalized.totalCost,
        providerId,
        providerName: cleanUpper(input.providerName),
        providerRut: cleanUpper(input.providerRut),
        bankName: cleanUpper(input.bankName),
        accountType: cleanUpper(input.accountType),
        accountNumber: cleanUpper(input.accountNumber),
        providerEmail: cleanLower(input.providerEmail),
        tenantName: cleanUpper(input.tenantName),
        observations: cleanUpper(input.observations),
      },
    })

    revalidatePath('/admin/ordenes-trabajo')
    return {
      success: true,
      order: {
        ...order,
        tasks: (Array.isArray(order.tasks) ? order.tasks : normalized.tasks) as WorkOrderTask[],
        createdAt: order.createdAt.toISOString(),
        updatedAt: order.updatedAt.toISOString(),
      },
      savedProvider: savedProvider
        ? {
            ...savedProvider,
            createdAt: savedProvider.createdAt.toISOString(),
            updatedAt: savedProvider.updatedAt.toISOString(),
          }
        : null,
    }
  } catch (err: any) {
    console.error('Error in updateWorkOrder:', err)
    return { success: false, error: err.message || 'Error al actualizar la orden de trabajo.' }
  }
}

export async function updateWorkOrderStatus(id: string, status: string) {
  try {
    await requireWorkOrderPermission('edit')
    const validStatuses = ['Borrador', 'En Proceso', 'Terminada', 'Pagada', 'Anulada']
    if (!validStatuses.includes(status)) {
      return { success: false, error: 'Estado inválido.' }
    }

    const updated = await prisma.workOrder.update({
      where: { id },
      data: { status },
    })

    revalidatePath('/admin/ordenes-trabajo')
    return {
      success: true,
      order: {
        ...updated,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
    }
  } catch (err: any) {
    console.error('Error in updateWorkOrderStatus:', err)
    return { success: false, error: err.message || 'Error al actualizar el estado.' }
  }
}

export async function deleteWorkOrder(id: string) {
  try {
    await requireWorkOrderPermission('delete')
    await prisma.workOrder.delete({ where: { id } })
    revalidatePath('/admin/ordenes-trabajo')
    return { success: true }
  } catch (err: any) {
    console.error('Error in deleteWorkOrder:', err)
    return { success: false, error: err.message || 'Error al eliminar la orden de trabajo.' }
  }
}

/* ============================================================================
   DIRECTORIO DE MAESTROS / CONTRATISTAS
   ============================================================================ */

export async function upsertMaintenanceProvider(input: MaintenanceProviderInput) {
  try {
    await requireWorkOrderPermission(input.id ? 'edit' : 'create')

    const name = (input.name || '').trim().toUpperCase()
    if (!name) {
      return { success: false, error: 'El nombre del maestro/contratista es obligatorio.' }
    }

    const payload = {
      name,
      rut: cleanUpper(input.rut),
      bankName: cleanUpper(input.bankName),
      accountType: cleanUpper(input.accountType),
      accountNumber: cleanUpper(input.accountNumber),
      email: cleanLower(input.email),
      phone: cleanStr(input.phone),
      specialty: cleanUpper(input.specialty),
    }

    const provider = input.id
      ? await prisma.maintenanceProvider.update({
          where: { id: input.id },
          data: payload,
        })
      : await prisma.maintenanceProvider.create({
          data: payload,
        })

    revalidatePath('/admin/ordenes-trabajo')
    return {
      success: true,
      provider: {
        ...provider,
        createdAt: provider.createdAt.toISOString(),
        updatedAt: provider.updatedAt.toISOString(),
      },
    }
  } catch (err: any) {
    console.error('Error in upsertMaintenanceProvider:', err)
    return { success: false, error: err.message || 'Error al guardar el maestro.' }
  }
}

export async function deleteMaintenanceProvider(id: string) {
  try {
    await requireWorkOrderPermission('delete')
    await prisma.maintenanceProvider.delete({ where: { id } })
    revalidatePath('/admin/ordenes-trabajo')
    return { success: true }
  } catch (err: any) {
    console.error('Error in deleteMaintenanceProvider:', err)
    return { success: false, error: err.message || 'Error al eliminar el maestro.' }
  }
}
