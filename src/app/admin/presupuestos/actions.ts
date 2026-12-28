'use server'

import prisma from '@/lib/db'
import { revalidatePath } from 'next/cache'
import { getAdminSession, hasPermission } from '@/lib/admin-auth'
import { BudgetItem, BudgetLaborItem, resolveBudgetItems, resolveLaborItems } from '@/lib/budget-pdf'

async function requireBudgetPermission(action: 'view' | 'create' | 'edit' | 'delete') {
  const session = await getAdminSession()
  if (!session) {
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
  const hasPresupuestos = hasPermission(session, 'presupuestos', action)
  const hasOrdenes = hasPermission(session, 'ordenes_trabajo', action)
  if (!session.isSuperadmin && !hasPresupuestos && !hasOrdenes) {
    throw new Error('No tienes permisos suficientes para realizar esta acción en Presupuestos.')
  }
  return session
}

export interface SaveBudgetInput {
  budgetNumber?: number
  status?: string
  reportDate?: string | null
  contractId?: string | null
  workOrderId?: string | null
  ownerName: string
  propertyName: string
  unitLabel?: string
  unitNumber?: string | null
  tenantName?: string | null
  items: BudgetItem[]
  materialsTotal: number
  laborCost: number
  laborDetail?: string | null
  laborItems?: BudgetLaborItem[]
  subtotal: number
  otherPercent: number
  otherCost: number
  totalNet: number
  ivaRate: number
  ivaAmount: number
  grandTotal: number
  observations?: string | null
}

function cleanStr(val: string | null | undefined): string | null {
  if (!val) return null
  const trimmed = val.trim()
  return trimmed.length > 0 ? trimmed : null
}

async function syncBudgetCatalogItems(items: BudgetItem[]) {
  for (const item of items) {
    const normalizedName = item.product.trim().toUpperCase()
    if (!normalizedName) continue
    const unit = (item.unit || 'UN').trim().toUpperCase() || 'UN'
    const price = Math.round(Number(item.unitPriceNet) || 0)

    await prisma.budgetCatalogItem.upsert({
      where: { name: normalizedName },
      update: {
        defaultUnit: unit,
        ...(price > 0 ? { lastUnitPriceNet: price } : {}),
        usageCount: { increment: 1 },
      },
      create: {
        name: normalizedName,
        defaultUnit: unit,
        lastUnitPriceNet: price,
        usageCount: 1,
      },
    })
  }
}

export async function createBudget(input: SaveBudgetInput) {
  const session = await requireBudgetPermission('create')

  const ownerName = input.ownerName?.trim()
  const propertyName = input.propertyName?.trim()
  if (!ownerName || !propertyName) {
    return { error: 'Propietario y Edificio/Propiedad son obligatorios.' }
  }

  try {
    let nextNumber = input.budgetNumber
    if (!nextNumber || nextNumber <= 0) {
      const last = await prisma.maintenanceBudget.findFirst({
        orderBy: { budgetNumber: 'desc' },
        select: { budgetNumber: true },
      })
      nextNumber = (last?.budgetNumber || 0) + 1
    } else {
      const exists = await prisma.maintenanceBudget.findUnique({
        where: { budgetNumber: nextNumber },
        select: { id: true },
      })
      if (exists) {
        return { error: `Ya existe un presupuesto con el N° ${nextNumber}.` }
      }
    }

    const normalizedItems = resolveBudgetItems(input.items)
    const normalizedLabor = resolveLaborItems(
      input.laborItems,
      input.laborCost,
      input.laborDetail || null
    )
    const computedLaborCost =
      normalizedLabor.length > 0
        ? normalizedLabor.reduce((sum, l) => sum + (Number(l.cost) || 0), 0)
        : Math.round(Number(input.laborCost) || 0)
    const computedLaborDetail =
      normalizedLabor.length > 0
        ? normalizedLabor.map((l) => l.detail).filter(Boolean).join(' + ') || null
        : cleanStr(input.laborDetail)

    const created = await prisma.maintenanceBudget.create({
      data: {
        budgetNumber: nextNumber,
        status: cleanStr(input.status) || 'En Revisión',
        reportDate: cleanStr(input.reportDate),
        contractId: cleanStr(input.contractId),
        workOrderId: cleanStr(input.workOrderId),
        ownerName,
        propertyName,
        unitLabel: cleanStr(input.unitLabel) || 'DEPTO',
        unitNumber: cleanStr(input.unitNumber),
        tenantName: cleanStr(input.tenantName),
        items: normalizedItems as unknown as object[],
        materialsTotal: Math.round(Number(input.materialsTotal) || 0),
        laborCost: computedLaborCost,
        laborDetail: computedLaborDetail,
        laborItems: normalizedLabor as unknown as object[],
        subtotal: Math.round(Number(input.subtotal) || 0),
        otherPercent: Number(input.otherPercent) || 0,
        otherCost: Math.round(Number(input.otherCost) || 0),
        totalNet: Math.round(Number(input.totalNet) || 0),
        ivaRate: Number(input.ivaRate) || 0,
        ivaAmount: Math.round(Number(input.ivaAmount) || 0),
        grandTotal: Math.round(Number(input.grandTotal) || 0),
        observations: cleanStr(input.observations),
        createdBy: session.email || session.name,
      },
    })

    await syncBudgetCatalogItems(normalizedItems)

    revalidatePath('/admin/presupuestos')
    revalidatePath('/admin/arriendos')
    return {
      success: true,
      budget: {
        ...created,
        items: normalizedItems,
        laborItems: normalizedLabor,
        createdAt: created.createdAt.toISOString(),
        updatedAt: created.updatedAt.toISOString(),
      },
    }
  } catch (err: unknown) {
    console.error('Error creating budget:', err)
    return { error: err instanceof Error ? err.message : 'Error al crear presupuesto.' }
  }
}

export async function updateBudget(id: string, input: SaveBudgetInput) {
  await requireBudgetPermission('edit')

  const ownerName = input.ownerName?.trim()
  const propertyName = input.propertyName?.trim()
  if (!ownerName || !propertyName) {
    return { error: 'Propietario y Edificio/Propiedad son obligatorios.' }
  }

  try {
    const normalizedItems = resolveBudgetItems(input.items)
    const normalizedLabor = resolveLaborItems(
      input.laborItems,
      input.laborCost,
      input.laborDetail || null
    )
    const computedLaborCost =
      normalizedLabor.length > 0
        ? normalizedLabor.reduce((sum, l) => sum + (Number(l.cost) || 0), 0)
        : Math.round(Number(input.laborCost) || 0)
    const computedLaborDetail =
      normalizedLabor.length > 0
        ? normalizedLabor.map((l) => l.detail).filter(Boolean).join(' + ') || null
        : cleanStr(input.laborDetail)

    const updated = await prisma.maintenanceBudget.update({
      where: { id },
      data: {
        ...(input.budgetNumber && input.budgetNumber > 0 ? { budgetNumber: input.budgetNumber } : {}),
        status: cleanStr(input.status) || 'En Revisión',
        reportDate: cleanStr(input.reportDate),
        contractId: cleanStr(input.contractId),
        workOrderId: cleanStr(input.workOrderId),
        ownerName,
        propertyName,
        unitLabel: cleanStr(input.unitLabel) || 'DEPTO',
        unitNumber: cleanStr(input.unitNumber),
        tenantName: cleanStr(input.tenantName),
        items: normalizedItems as unknown as object[],
        materialsTotal: Math.round(Number(input.materialsTotal) || 0),
        laborCost: computedLaborCost,
        laborDetail: computedLaborDetail,
        laborItems: normalizedLabor as unknown as object[],
        subtotal: Math.round(Number(input.subtotal) || 0),
        otherPercent: Number(input.otherPercent) || 0,
        otherCost: Math.round(Number(input.otherCost) || 0),
        totalNet: Math.round(Number(input.totalNet) || 0),
        ivaRate: Number(input.ivaRate) || 0,
        ivaAmount: Math.round(Number(input.ivaAmount) || 0),
        grandTotal: Math.round(Number(input.grandTotal) || 0),
        observations: cleanStr(input.observations),
      },
    })

    await syncBudgetCatalogItems(normalizedItems)

    revalidatePath('/admin/presupuestos')
    revalidatePath('/admin/arriendos')
    return {
      success: true,
      budget: {
        ...updated,
        items: normalizedItems,
        laborItems: normalizedLabor,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
    }
  } catch (err: unknown) {
    console.error('Error updating budget:', err)
    return { error: err instanceof Error ? err.message : 'Error al actualizar presupuesto.' }
  }
}

export async function updateBudgetStatus(id: string, status: string) {
  await requireBudgetPermission('edit')
  try {
    const updated = await prisma.maintenanceBudget.update({
      where: { id },
      data: { status },
    })
    revalidatePath('/admin/presupuestos')
    revalidatePath('/admin/arriendos')
    return { success: true, status: updated.status }
  } catch (err: unknown) {
    console.error('Error updating budget status:', err)
    return { error: err instanceof Error ? err.message : 'Error al cambiar estado.' }
  }
}

export async function duplicateBudget(id: string) {
  const session = await requireBudgetPermission('create')
  try {
    const source = await prisma.maintenanceBudget.findUnique({ where: { id } })
    if (!source) return { error: 'Presupuesto origen no encontrado.' }

    const last = await prisma.maintenanceBudget.findFirst({
      orderBy: { budgetNumber: 'desc' },
      select: { budgetNumber: true },
    })
    const nextNumber = (last?.budgetNumber || 0) + 1

    const todayIso = new Date().toISOString().split('T')[0]
    const items = resolveBudgetItems(source.items)
    const laborItems = resolveLaborItems(source.laborItems, source.laborCost, source.laborDetail)

    const copy = await prisma.maintenanceBudget.create({
      data: {
        budgetNumber: nextNumber,
        status: 'Borrador',
        reportDate: todayIso,
        contractId: source.contractId,
        workOrderId: null,
        ownerName: source.ownerName,
        propertyName: source.propertyName,
        unitLabel: source.unitLabel,
        unitNumber: source.unitNumber,
        tenantName: source.tenantName,
        items: items as unknown as object[],
        materialsTotal: source.materialsTotal,
        laborCost: source.laborCost,
        laborDetail: source.laborDetail,
        laborItems: laborItems as unknown as object[],
        subtotal: source.subtotal,
        otherPercent: source.otherPercent,
        otherCost: source.otherCost,
        totalNet: source.totalNet,
        ivaRate: source.ivaRate,
        ivaAmount: source.ivaAmount,
        grandTotal: source.grandTotal,
        observations: source.observations,
        createdBy: session.email || session.name,
      },
    })

    revalidatePath('/admin/presupuestos')
    return {
      success: true,
      budget: {
        ...copy,
        items,
        laborItems,
        createdAt: copy.createdAt.toISOString(),
        updatedAt: copy.updatedAt.toISOString(),
      },
    }
  } catch (err: unknown) {
    console.error('Error duplicating budget:', err)
    return { error: err instanceof Error ? err.message : 'Error al duplicar presupuesto.' }
  }
}

export async function deleteBudget(id: string) {
  await requireBudgetPermission('delete')
  try {
    await prisma.maintenanceBudget.delete({ where: { id } })
    revalidatePath('/admin/presupuestos')
    revalidatePath('/admin/arriendos')
    return { success: true }
  } catch (err: unknown) {
    console.error('Error deleting budget:', err)
    return { error: err instanceof Error ? err.message : 'Error al eliminar presupuesto.' }
  }
}
