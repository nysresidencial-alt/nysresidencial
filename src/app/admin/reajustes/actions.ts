'use server'

import { revalidatePath } from 'next/cache'
import prisma from '@/lib/db'
import { requireAdminAuth } from '@/lib/admin-auth'
import {
  calculateSemiannualRateAdjustment,
  normalizeAdjustmentCategory,
} from '@/lib/rent-adjustments'

async function checkAuth(action: 'view' | 'create' | 'edit' | 'delete') {
  const session = await requireAdminAuth('vouchers', action)
  const isContabilidad = session.roleName?.toLowerCase().includes('contabilidad')
  if (!session.isSuperadmin && !isContabilidad) {
    throw new Error('Acceso no autorizado: Módulo exclusivo para el rol de Contabilidad')
  }
  return session
}

function serializeAdjustment(adj: {
  id: string
  contractId: string
  periodLabel: string
  effectiveDate: string
  adjustmentType: string
  mode: string
  ruleApplied: string
  monthsElapsed: number | null
  baseRate: number
  appliedRate: number
  previousRent: number
  adjustmentAmount: number
  newRent: number
  notes: string | null
  notifiedAt: Date | null
  notifiedTo: string | null
  notifiedMode: string | null
  createdBy: string | null
  createdAt: Date
}) {
  return {
    ...adj,
    notifiedAt: adj.notifiedAt ? adj.notifiedAt.toISOString() : null,
    createdAt: adj.createdAt.toISOString(),
  }
}

/**
 * Actualiza rápidamente el tipo y frecuencia de reajuste (Tasa, IPC Semestral, IPC Anual, UF, Sin Reajuste)
 */
export async function updateContractAdjustmentType(
  contractId: string,
  classificationCode: string | null
) {
  await checkAuth('edit')

  try {
    const code = (classificationCode || '').trim()
    let adjustmentType: string | null = null
    let adjustmentFrequency: string | null | undefined = undefined

    if (code === 'Tasa') {
      adjustmentType = 'Tasa'
      adjustmentFrequency = 'Cada 6 meses'
    } else if (code === 'IPC_SEMESTRAL') {
      adjustmentType = 'IPC'
      adjustmentFrequency = 'Cada 6 meses'
    } else if (code === 'IPC_ANUAL') {
      adjustmentType = 'IPC'
      adjustmentFrequency = 'Cada 12 meses'
    } else if (code === 'IPC') {
      adjustmentType = 'IPC'
    } else if (code === 'UF') {
      adjustmentType = 'UF'
    } else if (code === 'Sin Reajuste') {
      adjustmentType = 'Sin Reajuste'
      adjustmentFrequency = null
    } else {
      adjustmentType = null
      adjustmentFrequency = null
    }

    const updated = await prisma.rentalContract.update({
      where: { id: contractId },
      data: {
        adjustmentType,
        ...(adjustmentFrequency !== undefined ? { adjustmentFrequency } : {}),
      },
      select: {
        id: true,
        adjustmentType: true,
        adjustmentFrequency: true,
      },
    })

    revalidatePath('/admin/reajustes')
    revalidatePath('/admin/arriendos')
    revalidatePath('/admin/contratos')

    return { success: true, contract: updated }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error al actualizar tipo de reajuste'
    return { error: msg }
  }
}

/**
 * Registra un reajuste manual para un contrato específico y actualiza su arriendo vigente
 */
export async function applyManualRentAdjustment(params: {
  contractId: string
  periodLabel: string
  effectiveDate: string
  baseRatePercent: number
  overrideRatePercent?: number | null
  notes?: string | null
}) {
  const session = await checkAuth('edit')

  try {
    const contract = await prisma.rentalContract.findUnique({
      where: { id: params.contractId },
    })

    if (!contract) {
      return { error: 'Contrato no encontrado' }
    }

    const currentRent = Math.round(contract.totalRent || contract.baseRent || 0)
    if (currentRent <= 0) {
      return { error: 'El contrato no tiene un canon de arriendo vigente mayor a $0' }
    }

    const calc = calculateSemiannualRateAdjustment({
      contractDate: contract.contractDate,
      effectiveDate: params.effectiveDate,
      currentRent,
      baseRatePercent: params.baseRatePercent,
      overrideRatePercent: params.overrideRatePercent,
    })

    const isManualOverride =
      params.overrideRatePercent !== undefined && params.overrideRatePercent !== null

    const category = normalizeAdjustmentCategory(contract.adjustmentType)
    const adjustmentTypeLabel =
      category === 'Sin Definir' ? 'Manual' : category

    const rateDecimal = Math.round((calc.appliedRate / 100) * 10000) / 10000

    const [createdAdj, updatedContract] = await prisma.$transaction([
      prisma.rentAdjustment.create({
        data: {
          contractId: contract.id,
          periodLabel: params.periodLabel.trim() || params.effectiveDate,
          effectiveDate: params.effectiveDate,
          adjustmentType: adjustmentTypeLabel,
          mode: 'Manual',
          ruleApplied: isManualOverride ? `Manual (${calc.appliedRate}%)` : calc.ruleLabel,
          monthsElapsed: calc.monthsElapsed,
          baseRate: calc.baseRate,
          appliedRate: calc.appliedRate,
          previousRent: calc.previousRent,
          adjustmentAmount: calc.adjustmentAmount,
          newRent: calc.newRent,
          notes: params.notes?.trim() || null,
          createdBy: session.name || session.email,
        },
      }),
      prisma.rentalContract.update({
        where: { id: contract.id },
        data: {
          previousRent: calc.previousRent,
          baseRent: calc.previousRent,
          adjustmentPercentage: rateDecimal,
          adjustmentAmount: calc.adjustmentAmount,
          totalRent: calc.newRent,
        },
        select: {
          id: true,
          previousRent: true,
          baseRent: true,
          adjustmentPercentage: true,
          adjustmentAmount: true,
          totalRent: true,
        },
      }),
    ])

    revalidatePath('/admin/reajustes')
    revalidatePath('/admin/arriendos')
    revalidatePath('/admin/vouchers')
    revalidatePath('/admin/contratos')

    return {
      success: true,
      adjustment: serializeAdjustment(createdAdj),
      contract: updatedContract,
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error al registrar el reajuste manual'
    return { error: msg }
  }
}

/**
 * Aplica el reajuste semestral por tasa de forma masiva a los contratos seleccionados.
 * Aplica automáticamente:
 *  - <= 2 meses de contrato: exento (se omite)
 *  - > 2 y < 6 meses: tasa proporcional (meses / 6 * tasaBase)
 *  - >= 6 meses: tasa completa
 * Omite contratos ya reajustados en el mismo periodLabel.
 */
export async function applyMassiveRateAdjustments(params: {
  contractIds: string[]
  periodLabel: string
  effectiveDate: string
  baseRatePercent: number
  notes?: string | null
}) {
  const session = await checkAuth('edit')

  if (!params.contractIds || params.contractIds.length === 0) {
    return { error: 'No hay contratos seleccionados para reajustar' }
  }

  try {
    const contracts = await prisma.rentalContract.findMany({
      where: {
        id: { in: params.contractIds },
        status: 'Ocupado',
        isOwnerActive: true,
      },
      include: {
        rentAdjustments: {
          where: {
            periodLabel: params.periodLabel.trim(),
          },
          select: { id: true },
        },
      },
    })

    const applied: Array<{
      contractId: string
      adjustment: ReturnType<typeof serializeAdjustment>
      contract: {
        id: string
        previousRent: number | null
        baseRent: number
        adjustmentPercentage: number
        adjustmentAmount: number
        totalRent: number
      }
    }> = []

    let skippedAlreadyAdjusted = 0
    let skippedExempt = 0
    let skippedZeroRent = 0

    for (const contract of contracts) {
      if (contract.rentAdjustments.length > 0) {
        skippedAlreadyAdjusted++
        continue
      }

      const currentRent = Math.round(contract.totalRent || contract.baseRent || 0)
      if (currentRent <= 0) {
        skippedZeroRent++
        continue
      }

      const calc = calculateSemiannualRateAdjustment({
        contractDate: contract.contractDate,
        effectiveDate: params.effectiveDate,
        currentRent,
        baseRatePercent: params.baseRatePercent,
      })

      if (!calc.eligible || calc.appliedRate <= 0) {
        skippedExempt++
        continue
      }

      const rateDecimal = Math.round((calc.appliedRate / 100) * 10000) / 10000

      const [createdAdj, updatedContract] = await prisma.$transaction([
        prisma.rentAdjustment.create({
          data: {
            contractId: contract.id,
            periodLabel: params.periodLabel.trim(),
            effectiveDate: params.effectiveDate,
            adjustmentType: 'Tasa',
            mode: 'Masivo',
            ruleApplied: calc.ruleLabel,
            monthsElapsed: calc.monthsElapsed,
            baseRate: calc.baseRate,
            appliedRate: calc.appliedRate,
            previousRent: calc.previousRent,
            adjustmentAmount: calc.adjustmentAmount,
            newRent: calc.newRent,
            notes: params.notes?.trim() || null,
            createdBy: session.name || session.email,
          },
        }),
        prisma.rentalContract.update({
          where: { id: contract.id },
          data: {
            previousRent: calc.previousRent,
            baseRent: calc.previousRent,
            adjustmentPercentage: rateDecimal,
            adjustmentAmount: calc.adjustmentAmount,
            totalRent: calc.newRent,
          },
          select: {
            id: true,
            previousRent: true,
            baseRent: true,
            adjustmentPercentage: true,
            adjustmentAmount: true,
            totalRent: true,
          },
        }),
      ])

      applied.push({
        contractId: contract.id,
        adjustment: serializeAdjustment(createdAdj),
        contract: updatedContract,
      })
    }

    revalidatePath('/admin/reajustes')
    revalidatePath('/admin/arriendos')
    revalidatePath('/admin/vouchers')
    revalidatePath('/admin/contratos')

    return {
      success: true,
      applied,
      summary: {
        appliedCount: applied.length,
        skippedAlreadyAdjusted,
        skippedExempt,
        skippedZeroRent,
      },
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error al ejecutar el reajuste masivo'
    return { error: msg }
  }
}

/**
 * Revierte un registro de reajuste (si era el más reciente del contrato, restaura el arriendo anterior)
 */
export async function revertRentAdjustment(adjustmentId: string) {
  await checkAuth('delete')

  try {
    const target = await prisma.rentAdjustment.findUnique({
      where: { id: adjustmentId },
    })

    if (!target) {
      return { error: 'Registro de reajuste no encontrado' }
    }

    // Verificar si es el último reajuste del contrato
    const latest = await prisma.rentAdjustment.findFirst({
      where: { contractId: target.contractId },
      orderBy: { createdAt: 'desc' },
      select: { id: true },
    })

    const isLatest = latest?.id === target.id

    let updatedContract: {
      id: string
      previousRent: number | null
      baseRent: number
      adjustmentPercentage: number
      adjustmentAmount: number
      totalRent: number
    } | null = null

    if (isLatest) {
      // Buscar el reajuste anterior (si existe) para restaurar valores consistentes
      const prior = await prisma.rentAdjustment.findFirst({
        where: {
          contractId: target.contractId,
          id: { not: target.id },
        },
        orderBy: { createdAt: 'desc' },
      })

      const [, contractResult] = await prisma.$transaction([
        prisma.rentAdjustment.delete({ where: { id: target.id } }),
        prisma.rentalContract.update({
          where: { id: target.contractId },
          data: prior
            ? {
                previousRent: prior.previousRent,
                baseRent: prior.previousRent,
                adjustmentPercentage: Math.round((prior.appliedRate / 100) * 10000) / 10000,
                adjustmentAmount: prior.adjustmentAmount,
                totalRent: prior.newRent,
              }
            : {
                baseRent: target.previousRent,
                adjustmentPercentage: 0,
                adjustmentAmount: 0,
                totalRent: target.previousRent,
              },
          select: {
            id: true,
            previousRent: true,
            baseRent: true,
            adjustmentPercentage: true,
            adjustmentAmount: true,
            totalRent: true,
          },
        }),
      ])
      updatedContract = contractResult
    } else {
      await prisma.rentAdjustment.delete({ where: { id: target.id } })
    }

    revalidatePath('/admin/reajustes')
    revalidatePath('/admin/arriendos')
    revalidatePath('/admin/vouchers')
    revalidatePath('/admin/contratos')

    return {
      success: true,
      revertedContract: updatedContract,
      restoredRent: isLatest,
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error al revertir el reajuste'
    return { error: msg }
  }
}
