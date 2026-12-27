/// <reference path="../pb_data/types.d.ts" />
// Migração idempotente: coleções do ERP Agroflorestal (ERP Pólen) no Skip Cloud.

migrate(
  (app) => {
    const READ = '@request.auth.id != ""'
    const WRITE = '@request.auth.role = "admin"'

    // ---- colaboradores (cadastro mestre) ----
    let workers = null
    try {
      workers = app.findCollectionByNameOrId('workers')
    } catch (_) {
      workers = null
    }
    if (!workers) {
      workers = app.save(
        new Collection({
          type: 'base',
          name: 'workers',
          listRule: READ,
          viewRule: READ,
          createRule: WRITE,
          updateRule: WRITE,
          deleteRule: WRITE,
          fields: [
            { type: 'text', name: 'name', required: true, max: 200 },
            { type: 'number', name: 'daily_rate' },
            { type: 'text', name: 'phone', max: 40 },
            { type: 'text', name: 'notes', max: 2000 },
            { type: 'bool', name: 'active' },
          ],
        }),
      )
    }
    const workersId = app.findCollectionByNameOrId('workers').id

    // ---- registros de diárias (peso 0.5 meio-período / 1.0 integral) ----
    try {
      app.findCollectionByNameOrId('worker_records')
    } catch (_) {
      app.save(
        new Collection({
          type: 'base',
          name: 'worker_records',
          listRule: READ,
          viewRule: READ,
          createRule: WRITE,
          updateRule: WRITE,
          deleteRule: WRITE,
          fields: [
            {
              type: 'relation',
              name: 'worker',
              required: true,
              collectionId: workersId,
              cascadeDelete: true,
              maxSelect: 1,
            },
            {
              type: 'select',
              name: 'type',
              required: true,
              values: ['shift', 'payment'],
              maxSelect: 1,
            },
            { type: 'date', name: 'date', required: true },
            { type: 'number', name: 'days' },
            { type: 'number', name: 'amount' },
            { type: 'text', name: 'culture', max: 100 },
            { type: 'text', name: 'notes', max: 2000 },
          ],
        }),
      )
    }

    // ---- pagamentos ----
    try {
      app.findCollectionByNameOrId('payments')
    } catch (_) {
      app.save(
        new Collection({
          type: 'base',
          name: 'payments',
          listRule: READ,
          viewRule: READ,
          createRule: WRITE,
          updateRule: WRITE,
          deleteRule: WRITE,
          fields: [
            {
              type: 'relation',
              name: 'worker',
              required: true,
              collectionId: workersId,
              cascadeDelete: true,
              maxSelect: 1,
            },
            { type: 'date', name: 'date', required: true },
            { type: 'number', name: 'amount', required: true },
            { type: 'number', name: 'days' },
            { type: 'text', name: 'method', max: 100 },
            { type: 'text', name: 'notes', max: 2000 },
          ],
        }),
      )
    }

    // ---- manejos / talhões ----
    try {
      app.findCollectionByNameOrId('managements')
    } catch (_) {
      app.save(
        new Collection({
          type: 'base',
          name: 'managements',
          listRule: READ,
          viewRule: READ,
          createRule: WRITE,
          updateRule: WRITE,
          deleteRule: WRITE,
          fields: [
            { type: 'text', name: 'name', required: true, max: 200 },
            { type: 'text', name: 'culture', max: 100 },
            { type: 'date', name: 'date', required: true },
            { type: 'text', name: 'description', max: 3000 },
            { type: 'number', name: 'area_ha' },
            { type: 'text', name: 'cost_center', max: 200 },
            { type: 'text', name: 'status', max: 100 },
            {
              type: 'relation',
              name: 'worker',
              collectionId: workersId,
              maxSelect: 1,
            },
          ],
        }),
      )
    }

    // ---- destilação / lotes ----
    try {
      app.findCollectionByNameOrId('distillation_batches')
    } catch (_) {
      app.save(
        new Collection({
          type: 'base',
          name: 'distillation_batches',
          listRule: READ,
          viewRule: READ,
          createRule: WRITE,
          updateRule: WRITE,
          deleteRule: WRITE,
          fields: [
            { type: 'text', name: 'batch', required: true, max: 100 },
            { type: 'date', name: 'date', required: true },
            { type: 'text', name: 'aroma', max: 200 },
            { type: 'number', name: 'input_kg' },
            { type: 'number', name: 'oil_ml' },
            { type: 'text', name: 'notes', max: 3000 },
          ],
        }),
      )
    }

    // ---- insumos ----
    try {
      app.findCollectionByNameOrId('supplies')
    } catch (_) {
      app.save(
        new Collection({
          type: 'base',
          name: 'supplies',
          listRule: READ,
          viewRule: READ,
          createRule: WRITE,
          updateRule: WRITE,
          deleteRule: WRITE,
          fields: [
            { type: 'text', name: 'name', required: true, max: 200 },
            { type: 'text', name: 'category', max: 100 },
            { type: 'text', name: 'unit', max: 20 },
            { type: 'number', name: 'quantity' },
            { type: 'number', name: 'unit_cost' },
            { type: 'text', name: 'supplier', max: 200 },
            { type: 'date', name: 'date' },
          ],
        }),
      )
    }

    // ---- centros de custo ----
    try {
      app.findCollectionByNameOrId('cost_centers')
    } catch (_) {
      app.save(
        new Collection({
          type: 'base',
          name: 'cost_centers',
          listRule: READ,
          viewRule: READ,
          createRule: WRITE,
          updateRule: WRITE,
          deleteRule: WRITE,
          fields: [
            { type: 'text', name: 'name', required: true, max: 200 },
            { type: 'text', name: 'category', required: true, max: 100 },
            { type: 'bool', name: 'active' },
          ],
        }),
      )
    }

    // ---- lançamentos financeiros (com rateio) ----
    try {
      app.findCollectionByNameOrId('finance_records')
    } catch (_) {
      app.save(
        new Collection({
          type: 'base',
          name: 'finance_records',
          listRule: READ,
          viewRule: READ,
          createRule: WRITE,
          updateRule: WRITE,
          deleteRule: WRITE,
          fields: [
            {
              type: 'select',
              name: 'type',
              required: true,
              values: ['income', 'expense'],
              maxSelect: 1,
            },
            { type: 'number', name: 'amount', required: true },
            { type: 'text', name: 'description', max: 500 },
            { type: 'text', name: 'cost_center', max: 200 },
            { type: 'text', name: 'cost_center_type', max: 200 },
            { type: 'date', name: 'date', required: true },
            { type: 'text', name: 'split_group', max: 100 },
          ],
        }),
      )
    }

    // ---- logs de atividade ----
    try {
      app.findCollectionByNameOrId('activity_logs')
    } catch (_) {
      app.save(
        new Collection({
          type: 'base',
          name: 'activity_logs',
          listRule: READ,
          viewRule: READ,
          createRule: WRITE,
          updateRule: READ,
          deleteRule: WRITE,
          fields: [
            { type: 'text', name: 'action', required: true, max: 100 },
            { type: 'text', name: 'entity', max: 100 },
            { type: 'text', name: 'entity_id', max: 100 },
            { type: 'json', name: 'details', maxSize: 2000000 },
            { type: 'text', name: 'user_email', max: 255 },
          ],
        }),
      )
    }

    // ---- convites de equipe ----
    try {
      app.findCollectionByNameOrId('team_invites')
    } catch (_) {
      app.save(
        new Collection({
          type: 'base',
          name: 'team_invites',
          listRule: READ,
          viewRule: READ,
          createRule: WRITE,
          updateRule: WRITE,
          deleteRule: WRITE,
          fields: [
            { type: 'text', name: 'email', required: true, max: 255 },
            { type: 'select', name: 'role', values: ['admin', 'viewer'], maxSelect: 1 },
            { type: 'text', name: 'token', required: true, max: 100 },
            { type: 'bool', name: 'accepted' },
            { type: 'text', name: 'invited_by', max: 255 },
          ],
        }),
      )
    }

    // ---- usuários: campo role + regras ----
    const users = app.findCollectionByNameOrId('users')
    let hasRole = false
    for (const f of users.fields) {
      if (f.name === 'role') {
        hasRole = true
        break
      }
    }
    if (!hasRole) {
      users.fields.add(
        new Field({ type: 'select', name: 'role', values: ['admin', 'viewer'], maxSelect: 1 }),
      )
    }
    users.listRule = READ
    users.viewRule = READ
    users.createRule = ''
    users.updateRule = 'id = @request.auth.id'
    users.deleteRule = 'id = @request.auth.id && @request.auth.role = "admin"'
    app.save(users)

    // ---- seed idempotente dos centros de custo ----
    const cc = app.findCollectionByNameOrId('cost_centers')
    const seeds = [
      ['Agrícola', 'Operacionais'],
      ['Florestal', 'Operacionais'],
      ['Frutíferas', 'Operacionais'],
      ['Pecuário', 'Operacionais'],
      ['Administrativo', 'Apoio'],
      ['Maquinário/Manutenção', 'Apoio'],
      ['Infraestrutura', 'Apoio'],
      ['Implantação', 'Investimento'],
      ['Melhorias de Longo Prazo', 'Investimento'],
    ]
    for (const [name, category] of seeds) {
      let existing = null
      try {
        existing = app.findFirstRecordByFilter(cc, 'name = {:n}', { n: name })
      } catch (_) {}
      if (!existing) {
        const r = new Record(cc)
        r.set('name', name)
        r.set('category', category)
        r.set('active', true)
        app.save(r)
      }
    }
  },
  (app) => {
    // down: não remove coleções para não perder dados do usuário
  },
)
