import pb from '@/lib/pocketbase/client'

export interface Profile {
  id: string
  email: string
  name: string
  role: 'admin' | 'viewer'
  created?: string
}

export interface Invite {
  id: string
  email: string
  role: 'admin' | 'viewer'
  accepted: boolean
  invited_by?: string
  created?: string
}

function toProfile(r: any): Profile {
  return {
    id: r.id,
    email: r.email || '',
    name: r.name || '',
    role: r.role === 'admin' ? 'admin' : 'viewer',
    created: r.created,
  }
}

export async function getProfiles(): Promise<Profile[]> {
  const out: Profile[] = []
  let page = 1
  for (;;) {
    const list = await pb.collection('users').getList(page, 200, {
      sort: '-created',
    })
    out.push(...list.items.map(toProfile))
    if (page * 200 >= list.totalItems) break
    page++
  }
  return out
}

export async function getInvites(): Promise<Invite[]> {
  const out: Invite[] = []
  let page = 1
  for (;;) {
    const list = await pb.collection('team_invites').getList(page, 200, {
      sort: '-created',
      filter: 'accepted = false',
    })
    out.push(
      ...list.items.map(
        (r: any): Invite => ({
          id: r.id,
          email: r.email || '',
          role: r.role === 'admin' ? 'admin' : 'viewer',
          accepted: !!r.accepted,
          invited_by: r.invited_by || '',
          created: r.created,
        }),
      ),
    )
    if (page * 200 >= list.totalItems) break
    page++
  }
  return out
}

async function erpPost(path: string, body: Record<string, unknown>) {
  return pb.send(path, {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json' },
  })
}

export async function inviteUser(email: string, role: 'admin' | 'viewer') {
  await erpPost('/erp/invite', { email, role })
}

export async function resendInvite(id: string) {
  await erpPost('/erp/invite/resend', { id })
}

export async function deleteInvite(id: string) {
  await erpPost('/erp/invite/delete', { id })
}

export async function adminUpdateUser(
  id: string,
  data: { name?: string; role?: 'admin' | 'viewer' },
) {
  await erpPost('/erp/members/update', { id, ...data })
}

export async function updateProfile(data: { name?: string; avatar?: File }) {
  const user = pb.authStore.record
  if (!user) throw new Error('Usuário não autenticado.')
  const form = new FormData()
  if (data.name !== undefined) form.append('name', data.name)
  if (data.avatar) form.append('avatar', data.avatar)
  await pb.collection('users').update(user.id, form)
}

export async function deleteUser(id: string) {
  await pb.collection('users').delete(id)
}

/** Aceita um convite pelo token (rota server-side): cria a conta com e-mail/senha. */
export async function acceptInviteWithPassword(token: string, password: string, name: string) {
  return erpPost('/erp/invite/accept', { token, password, name })
}

/** Busca um convite pendente pelo token (para a tela de aceitar convite). */
export async function getInviteByToken(token: string): Promise<Invite | null> {
  try {
    const list = await pb.collection('team_invites').getList(1, 1, {
      filter: `token = "${token.replace(/"/g, '')}" && accepted = false`,
    })
    if (!list.items.length) return null
    const r: any = list.items[0]
    return {
      id: r.id,
      email: r.email || '',
      role: r.role === 'admin' ? 'admin' : 'viewer',
      accepted: !!r.accepted,
    }
  } catch {
    return null
  }
}
