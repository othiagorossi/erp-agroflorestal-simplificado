import pb from '@/lib/pocketbase/client'

export interface FinanceRecord {
  id: string
  type: 'income' | 'expense'
  amount: number
  description: string
  cost_center: string
  cost_center_type: string
  date: string
  split_group?: string
  created?: string
}

export interface FinanceRecordInput {
  type: 'income' | 'expense'
  amount: number
  description?: string
  cost_center?: string
  cost_center_type?: string
  date: string
  split_group?: string
}

function toFinance(r: any): FinanceRecord {
  return {
    id: r.id,
    type: r.type === 'income' ? 'income' : 'expense',
    amount: Number(r.amount || 0),
    description: r.description || '',
    cost_center: r.cost_center || '',
    cost_center_type: r.cost_center_type || '',
    date: (r.date || '').slice(0, 10),
    split_group: r.split_group || '',
    created: r.created,
  }
}

export async function getFinanceRecords(): Promise<FinanceRecord[]> {
  const out: FinanceRecord[] = []
  let page = 1
  for (;;) {
    const list = await pb.collection('finance_records').getList(page, 200, {
      sort: '-date',
    })
    out.push(...list.items.map(toFinance))
    if (page * 200 >= list.totalItems) break
    page++
  }
  return out
}

export async function createFinanceRecord(input: FinanceRecordInput) {
  const rec = await pb.collection('finance_records').create({
    type: input.type,
    amount: Number(input.amount) || 0,
    description: input.description || '',
    cost_center: input.cost_center || '',
    cost_center_type: input.cost_center_type || '',
    date: input.date,
    split_group: input.split_group || '',
  })
  return toFinance(rec)
}

/** Cria vários lançamentos de uma vez (usado no rateio). */
export async function createFinanceRecords(inputs: FinanceRecordInput[]) {
  const created: FinanceRecord[] = []
  for (const input of inputs) {
    created.push(await createFinanceRecord(input))
  }
  return created
}

export async function deleteFinanceRecord(id: string) {
  await pb.collection('finance_records').delete(id)
}
