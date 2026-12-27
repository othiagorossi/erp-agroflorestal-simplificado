/// <reference path="../pb_data/types.d.ts" />
// Hooks Skip Cloud (PocketBase): gestão de equipe do ERP Pólen.
// Rotas: POST /erp/invite | /erp/invite/resend | /erp/invite/delete | /erp/members/update | /erp/payments | /erp/activity-log
// O link do convite usa SEMPRE o domínio publicado https://cacau4zero.goskip.app (nunca localhost).
// NOTA: o JSVM do PocketBase executa cada callback em pool separado — NENHUM símbolo top-level
// pode ser referenciado dentro dos callbacks; toda a lógica é inline.

routerAdd('POST', '/erp/invite', (ctx) => {
  // --- requireAdmin inline ---
  const auth = ctx.requestInfo().auth
  if (!auth || auth.id === '') throw new ApiError(401, 'Autenticação necessária.')
  let role0 = 'viewer'
  try {
    role0 = String(auth.get('role') || 'viewer')
  } catch (_) {}
  if (role0 !== 'admin') throw new ApiError(403, 'Somente administradores podem convidar.')

  const body = ctx.requestInfo().body || {}
  const email = String(body.email || '')
    .trim()
    .toLowerCase()
  const role = body.role === 'admin' ? 'admin' : 'viewer'
  if (!email || email.indexOf('@') < 0) {
    throw new ApiError(400, 'Informe um e-mail válido.')
  }

  let existing = null
  try {
    existing = $app.findAuthRecordByEmail('users', email)
  } catch (_) {
    existing = null
  }
  if (existing) throw new ApiError(400, 'Já existe um usuário com este e-mail.')

  let invite = null
  try {
    invite = $app.findFirstRecordByFilter('team_invites', 'email = {:email} && accepted = false', {
      email: email,
    })
  } catch (_) {
    invite = null
  }
  if (!invite) {
    const col = $app.findCollectionByNameOrId('team_invites')
    invite = new Record(col)
    invite.set('accepted', false)
    invite.set('invited_by', auth.get('email'))
  }
  const token = $security.randomString(32)
  invite.set('email', email)
  invite.set('role', role)
  invite.set('token', token)
  $app.save(invite)

  const link = 'https://cacau4zero.goskip.app/login?invite=' + encodeURIComponent(token)
  $mails.send(
    new MailerMessage({
      from: { address: $app.settings().meta.senderAddress, name: $app.settings().meta.senderName },
      to: [{ address: email }],
      subject: 'Convite para o ERP Pólen',
      html:
        '<p>Você foi convidado(a) para acessar o ERP Pólen como <b>' +
        (role === 'admin' ? 'Administrador' : 'Visualizador') +
        '</b>.</p><p>Para aceitar o convite e criar sua conta, acesse:</p>' +
        '<p><a href="' +
        link +
        '">' +
        link +
        '</a></p>' +
        '<p>Se você não esperava este convite, ignore este e-mail.</p>',
    }),
  )

  return ctx.json(200, { ok: true, invite: { id: invite.id, email: email, role: role } })
})

routerAdd('POST', '/erp/invite/resend', (ctx) => {
  const auth = ctx.requestInfo().auth
  if (!auth || auth.id === '') throw new ApiError(401, 'Autenticação necessária.')
  let role0 = 'viewer'
  try {
    role0 = String(auth.get('role') || 'viewer')
  } catch (_) {}
  if (role0 !== 'admin') throw new ApiError(403, 'Somente administradores podem reenviar convites.')

  const body = ctx.requestInfo().body || {}
  const id = String(body.id || '')
  if (!id) throw new ApiError(400, 'Convite não informado.')

  const invite = $app.findRecordById('team_invites', id)
  if (invite.getBool('accepted')) throw new ApiError(400, 'Este convite já foi aceito.')

  const token = $security.randomString(32)
  invite.set('token', token)
  $app.save(invite)

  const email = invite.getString('email')
  const rrole = invite.getString('role')
  const link = 'https://cacau4zero.goskip.app/login?invite=' + encodeURIComponent(token)
  $mails.send(
    new MailerMessage({
      from: { address: $app.settings().meta.senderAddress, name: $app.settings().meta.senderName },
      to: [{ address: email }],
      subject: 'Convite para o ERP Pólen (reenvio)',
      html:
        '<p>Este é um reenvio do seu convite para o ERP Pólen como <b>' +
        (rrole === 'admin' ? 'Administrador' : 'Visualizador') +
        '</b>.</p><p>Para aceitar o convite e criar sua conta, acesse:</p>' +
        '<p><a href="' +
        link +
        '">' +
        link +
        '</a></p>',
    }),
  )
  return ctx.json(200, { ok: true })
})

routerAdd('POST', '/erp/invite/delete', (ctx) => {
  const auth = ctx.requestInfo().auth
  if (!auth || auth.id === '') throw new ApiError(401, 'Autenticação necessária.')
  let role0 = 'viewer'
  try {
    role0 = String(auth.get('role') || 'viewer')
  } catch (_) {}
  if (role0 !== 'admin') throw new ApiError(403, 'Somente administradores podem excluir convites.')

  const body = ctx.requestInfo().body || {}
  const id = String(body.id || '')
  if (!id) throw new ApiError(400, 'Convite não informado.')
  const invite = $app.findRecordById('team_invites', id)
  if (invite.getBool('accepted')) {
    throw new ApiError(400, 'Este convite já foi aceito — exclua o membro na lista de usuários.')
  }
  $app.delete(invite)
  return ctx.json(200, { ok: true })
})

routerAdd('POST', '/erp/members/update', (ctx) => {
  const auth = ctx.requestInfo().auth
  if (!auth || auth.id === '') throw new ApiError(401, 'Autenticação necessária.')
  let role0 = 'viewer'
  try {
    role0 = String(auth.get('role') || 'viewer')
  } catch (_) {}
  if (role0 !== 'admin') throw new ApiError(403, 'Somente administradores podem editar membros.')

  const body = ctx.requestInfo().body || {}
  const id = String(body.id || '')
  if (!id) throw new ApiError(400, 'Membro não informado.')

  const member = $app.findRecordById('users', id)
  if (body.role !== undefined) {
    const role = body.role === 'admin' ? 'admin' : 'viewer'
    if (member.id === auth.id && role !== 'admin') {
      throw new ApiError(400, 'Você não pode remover seu próprio papel de administrador.')
    }
    member.set('role', role)
  }
  if (body.name !== undefined) member.set('name', String(body.name).slice(0, 200))
  $app.save(member)
  return ctx.json(200, { ok: true })
})

// registro de pagamento server-side (mantém consistência financeira)
routerAdd('POST', '/erp/payments', (ctx) => {
  const auth = ctx.requestInfo().auth
  if (!auth || auth.id === '') throw new ApiError(401, 'Autenticação necessária.')
  let role0 = 'viewer'
  try {
    role0 = String(auth.get('role') || 'viewer')
  } catch (_) {}
  if (role0 !== 'admin')
    throw new ApiError(403, 'Somente administradores podem registrar pagamentos.')

  const body = ctx.requestInfo().body || {}
  const workerId = String(body.worker || '')
  const date = String(body.date || '')
  const amount = Number(body.amount || 0)
  const days = body.days === undefined || body.days === null ? null : Number(body.days)
  if (!workerId || !date || !(amount > 0)) {
    throw new ApiError(400, 'Informe colaborador, data e valor.')
  }
  $app.findRecordById('workers', workerId)

  const col = $app.findCollectionByNameOrId('payments')
  const payment = new Record(col)
  payment.set('worker', workerId)
  payment.set('date', date)
  payment.set('amount', amount)
  if (days !== null && !isNaN(days)) payment.set('days', days)
  if (body.method) payment.set('method', String(body.method).slice(0, 100))
  if (body.notes) payment.set('notes', String(body.notes).slice(0, 2000))
  $app.save(payment)

  // espelha no worker_records (type=payment) para alimentar o saldo pendente
  const wr = $app.findCollectionByNameOrId('worker_records')
  const mirror = new Record(wr)
  mirror.set('worker', workerId)
  mirror.set('type', 'payment')
  mirror.set('date', date)
  mirror.set('amount', amount)
  if (days !== null && !isNaN(days)) mirror.set('days', days)
  $app.save(mirror)

  return ctx.json(200, { ok: true, id: payment.id })
})

// aceitar convite: cria o usuário pelo token e marca o convite como aceito
routerAdd('POST', '/erp/invite/accept', (ctx) => {
  const body = ctx.requestInfo().body || {}
  const token = String(body.token || '').trim()
  const password = String(body.password || '')
  const name = String(body.name || '').slice(0, 200)
  if (!token) throw new ApiError(400, 'Convite não informado.')
  if (password.length < 8) throw new ApiError(400, 'A senha deve ter pelo menos 8 caracteres.')

  let invite = null
  try {
    invite = $app.findFirstRecordByFilter('team_invites', 'token = {:token} && accepted = false', {
      token: token,
    })
  } catch (_) {
    invite = null
  }
  if (!invite) throw new ApiError(400, 'Convite inválido ou já utilizado.')

  let existing = null
  try {
    existing = $app.findAuthRecordByEmail('users', invite.getString('email'))
  } catch (_) {
    existing = null
  }
  if (existing) {
    invite.set('accepted', true)
    $app.save(invite)
    throw new ApiError(400, 'Já existe uma conta com este e-mail — faça login normalmente.')
  }

  const usersCol = $app.findCollectionByNameOrId('users')
  const user = new Record(usersCol)
  user.set('email', invite.getString('email'))
  user.set('password', password)
  user.set('passwordConfirm', password)
  user.set('name', name || invite.getString('email'))
  user.set('role', invite.getString('role'))
  $app.save(user)

  invite.set('accepted', true)
  $app.save(invite)

  return ctx.json(200, { ok: true, email: invite.getString('email') })
})

// log de atividade centralizado
routerAdd('POST', '/erp/activity-log', (ctx) => {
  const auth = ctx.requestInfo().auth
  if (!auth || auth.id === '') throw new ApiError(401, 'Autenticação necessária.')
  const body = ctx.requestInfo().body || {}
  const col = $app.findCollectionByNameOrId('activity_logs')
  const log = new Record(col)
  log.set('action', String(body.action || '').slice(0, 100))
  log.set('entity', String(body.entity || '').slice(0, 100))
  log.set('entity_id', String(body.entity_id || '').slice(0, 100))
  log.set('user_email', auth.get('email') ? String(auth.get('email')) : '')
  try {
    log.set('details', body.details || null)
  } catch (_) {}
  $app.save(log)
  return ctx.json(200, { ok: true })
})
