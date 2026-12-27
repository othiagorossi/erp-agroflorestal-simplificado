import pb from '@/lib/pocketbase/client'

export type ActivityLog = {
  id: string
  action: 'CREATE' | 'UPDATE' | 'DELETE' | string
  entity_type: string
  entity_id: string | null
  details: any
  created_at: string
  user_email?: string
  profiles?: {
    name: string | null
    email: string
  }
}

/** Registra uma atividade via rota server-side /erp/activity-log (usa o usuário autenticado). */
export const logActivity = async (
  action: ActivityLog['action'],
  entity_type: string,
  entity_id?: string,
  details?: any,
) => {
  if (!pb.authStore.isValid) return
  try {
    await pb.send('/erp/activity-log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action,
        entity: entity_type,
        entity_id: entity_id || '',
        details: details || null,
      }),
    })
  } catch (error) {
    console.error('Error logging activity:', error)
  }
}

/** Carrega os últimos 100 logs (coleção activity_logs, sem join — user_email é resolvido no cliente). */
export const getActivityLogs = async (): Promise<ActivityLog[]> => {
  const out: ActivityLog[] = []
  let page = 1
  for (;;) {
    const list = await pb.collection('activity_logs').getList(page, 100, {
      sort: '-created',
    })
    out.push(
      ...list.items.map(
        (r: any): ActivityLog => ({
          id: r.id,
          action: r.action,
          entity_type: r.entity || '',
          entity_id: r.entity_id || null,
          details: r.details
            ? typeof r.details === 'string'
              ? JSON.parse(r.details)
              : r.details
            : null,
          created_at: r.created,
          user_email: r.user_email || '',
          profiles: { name: null, email: r.user_email || '' },
        }),
      ),
    )
    if (page * 100 >= list.totalItems) break
    page++
  }
  return out
}
