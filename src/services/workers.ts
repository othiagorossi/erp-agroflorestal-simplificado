import pb from '@/lib/pocketbase/client'
import { ListResult } from 'pocketbase'

type WorkerListResult = ListResult<Worker>
type RecordListResult = ListResult<Record<string, any>>

export interface Worker {
  id: string
  name: string
  daily_rate: number
  phone?: string
  notes?: string
  active?: boolean
  created?: string
}

export interface WorkerRecord {
  id: string
  worker_id: string
  type: 'shift' | 'payment'
  date: string
  days: number | null
  amount: number | null
  culture?: string
  notes?: string
}

const WORKERS = 'workers'
const RECORDS = 'worker_records'

function toWorker(r: any): Worker {
  return {
    id: r.id,
    name: r.name || '',
    daily_rate: Number(r.daily_rate || 0),
    phone: r.phone || '',
    notes: r.notes || '',
    active: r.active !== false,
    created: r.created,
  }
}

function toRecord(r: any): WorkerRecord {
  return {
    id: r.id,
    worker_id: typeof r.worker === 'string' ? r.worker : r.worker?.id,
    type: r.type === 'payment' ? 'payment' : 'shift',
    date: r.date || '',
    days: r.days === null || r.days === undefined ? null : Number(r.days),
    amount: r.amount === null || r.amount === undefined ? null : Number(r.amount),
    culture: r.culture || '',
    notes: r.notes || '',
  }
}

export async function getWorkers(): Promise<Worker[]> {
  const list: WorkerListResult = await pb.collection(WORKERS).getList(1, 500, {
    sort: 'name',
  })
  return list.items.map(toWorker)
}

export async function createWorker(data: { name: string; daily_rate: number }) {
  const rec = await pb.collection(WORKERS).create({
    name: data.name,
    daily_rate: Number(data.daily_rate) || 0,
    active: true,
  })
  return toWorker(rec)
}

export async function deleteWorker(id: string) {
  await pb.collection(WORKERS).delete(id)
}

export async function getAllWorkerRecords(): Promise<WorkerRecord[]> {
  const out: WorkerRecord[] = []
  let page = 1
  // paginação defensiva: traz todos os registros de diárias e pagamentos
  for (;;) {
    const list: RecordListResult = await pb.collection(RECORDS).getList(page, 200, {
      sort: '-date',
    })
    out.push(...list.items.map(toRecord))
    if (page * 200 >= list.totalItems) break
    page++
  }
  return out
}

export async function addWorkerRecord(data: {
  worker_id: string
  type: 'shift' | 'payment'
  date: string
  days?: number | null
  amount?: number | null
  culture?: string
  notes?: string
}) {
  const rec = await pb.collection(RECORDS).create({
    worker: data.worker_id,
    type: data.type,
    date: data.date,
    days: data.days ?? null,
    amount: data.amount ?? null,
    culture: data.culture || '',
    notes: data.notes || '',
  })
  return toRecord(rec)
}

/** Registra o pagamento pela rota server-side (payments + espelho em worker_records). */
export async function registerPayment(data: {
  worker_id: string
  date: string
  amount: number
  days?: number | null
  method?: string
  notes?: string
}) {
  await pb.send('/erp/payments', {
    method: 'POST',
    body: JSON.stringify({
      worker: data.worker_id,
      date: data.date,
      amount: data.amount,
      days: data.days ?? null,
      method: data.method || '',
      notes: data.notes || '',
    }),
    headers: { 'Content-Type': 'application/json' },
  })
}
