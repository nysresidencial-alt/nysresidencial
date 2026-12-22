'use server'

import { revalidatePath } from 'next/cache'
import prisma from '@/lib/db'
import { getAdminSession } from '@/lib/admin-auth'
import {
  AdminThemePreferences,
  normalizeThemePreferences,
} from '@/lib/admin-theme-presets'

export async function saveMyThemePreferences(
  rawPrefs: AdminThemePreferences
): Promise<{ success?: boolean; prefs?: AdminThemePreferences; error?: string }> {
  const session = await getAdminSession()
  if (!session) {
    return { error: 'No hay sesión administrativa activa.' }
  }

  const prefs = normalizeThemePreferences(rawPrefs)

  // Solo persistir en DB si el usuario corresponde a un registro AdminUser real
  if (session.id === 'mock-superadmin' || session.id.startsWith('supabase-')) {
    return { success: true, prefs }
  }

  try {
    await prisma.adminUser.update({
      where: { id: session.id },
      data: {
        themePreferences: prefs as unknown as Record<string, string>,
      },
    })
    revalidatePath('/admin', 'layout')
    return { success: true, prefs }
  } catch (err: unknown) {
    console.error('Error guardando preferencias de tema:', err)
    return {
      error: err instanceof Error ? err.message : 'No se pudieron guardar las preferencias.',
    }
  }
}
