import './admin.css'
import { getAdminSession } from '@/lib/admin-auth'
import { AdminSidebarClient } from '@/components/admin/AdminSidebarClient'
import { AdminThemeScope } from '@/components/admin/AdminThemeProvider'
import { AdminTooltipProvider } from '@/components/admin/ui/AdminTooltip'
import { AdminToastProvider } from '@/components/admin/ui/AdminToast'
import { EmailQueueTracker } from '@/components/admin/EmailQueueTracker'

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await getAdminSession()

  return (
    <AdminThemeScope initialThemePrefs={session?.themePreferences ?? undefined}>
      <AdminTooltipProvider>
        <AdminToastProvider>
          <AdminSidebarClient
            currentUser={
              session
                ? {
                    name: session.name,
                    email: session.email,
                    roleName: session.roleName,
                    isSuperadmin: session.isSuperadmin,
                    permissions: session.permissions,
                  }
                : null
            }
          >
            {children}
          </AdminSidebarClient>
          {(session?.isSuperadmin ||
            session?.roleName?.toLowerCase().includes('contabilidad')) && (
            <EmailQueueTracker />
          )}
        </AdminToastProvider>
      </AdminTooltipProvider>
    </AdminThemeScope>
  )
}
