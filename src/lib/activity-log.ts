import prisma from '@/lib/db'
import { Prisma } from '@prisma/client'

export interface LogActivityParams {
  userId?: string | null
  userName: string
  module: string
  action: string
  entityType: string
  entityId: string
  entityLabel: string
  changes?: Record<string, unknown> | null
}

/**
 * Registra una acción en la bitácora ActivityLog sin interrumpir el flujo principal si falla.
 */
export async function logActivity(params: LogActivityParams): Promise<void> {
  try {
    await prisma.activityLog.create({
      data: {
        userId: params.userId ?? null,
        userName: params.userName,
        module: params.module,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId,
        entityLabel: params.entityLabel,
        changes: params.changes
          ? (params.changes as Prisma.InputJsonValue)
          : Prisma.JsonNull,
      },
    })
  } catch (err) {
    console.warn('[ActivityLog] Error al registrar actividad:', err)
  }
}
