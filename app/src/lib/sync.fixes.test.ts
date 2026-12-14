import { afterEach, describe, expect, it, vi } from 'vitest'
import { attemptKey, createSyncEngine, isPermanentError, type AttemptRow, type KV, type SyncStore } from './sync'

/* ─── Faux client Supabase ─────────────────────────────────────────────────
 * - select : `rows(table)` filtré par .range() ; sans range, plafond PostgREST de 1000 lignes ;
 * - upsert / update : `write(table, rows)` renvoie l'erreur éventuelle (code PostgREST / PG). */
type Row = Record<string, unknown>
interface FakeOpts {
  rows?: (table: string) => Row[]
  write?: (table: string, rows: Row[]) => { code: string; message: string } | null
  sessionUser?: string | null
}
function fakeSupabase(o: FakeOpts = {}) {
  const log = { selects: [] as { table: string; range: [number, number] | null }[], writes: [] as { table: string; rows: Row[] }[] }
  const sb = {
    auth: { getSession: async () => ({ data: { session: o.sessionUser === null ? null : { user: { id: o.sessionUser ?? 'u1' } } } }) },
    from(table: string) {
      let range: [number, number] | null = null
      const q = {
        select: () => q,
        eq: () => q,
        in: () => q,
        gte: () => q,
        order: () => q,
        limit: () => q,
        range: (a: number, b: number) => ((range = [a, b]), q),
        then(res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) {
          log.selects.push({ table, range })
          const all = o.rows?.(table) ?? []
          const data = range ? all.slice(range[0], range[1] + 1) : all.slice(0, 1000)
          return Promise.resolve({ data, error: null }).then(res, rej)
        },
        upsert(rows: Row[]) {
          log.writes.push({ table, rows })
          return Promise.resolve({ error: o.write?.(table, rows) ?? null })
        },
        update(row: Row) {
          log.writes.push({ table, rows: [row] })
          const error = o.write?.(table, [row]) ?? null
          const u = { eq: () => u, then: (res: (v: unknown) => unknown) => Promise.resolve({ error }).then(res) }
          return u
        },
      }
      return q
    },
  }
  return { sb, log }
}

function memKV(): KV & { map: Map<string, string> } {
  const map = new Map<string, string>()
  return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v) }
}

const attempt = (card_id: string, created_at = '2026-12-10T10:00:00.000Z'): AttemptRow => ({
  card_id,
  subject: 'P2',
  chapter: 1,
  section: 'A',
  correct: true,
  mode: 'swipe',
  ms: 1000,
  created_at,
})

function engine(sb: unknown, store: SyncStore, extra: Partial<Parameters<typeof createSyncEngine>[0]> = {}) {
  return createSyncEngine({
    supabase: sb as never,
    store,
    storage: memKV(),
    setTimer: () => 0,
    clearTimer: () => {},
    random: () => 0.5,
    ...extra,
  })
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('pull hors ligne (bug : pulledFor posé alors que le pull a été sauté)', () => {
  it('démarrage hors ligne : le pull est rejoué au retour en ligne', async () => {
    let online = false
    const { sb, log } = fakeSupabase()
    const store: SyncStore = { currentUser: () => 'u1', getCardStates: () => ({}), applyRemoteStates: () => {} }
    const eng = engine(sb, store, { isOnline: () => online })
    await eng.onUser('u1')
    expect(log.selects.filter((s) => s.table === 'card_states')).toHaveLength(0)
    online = true
    eng.onOnline()
    await new Promise((r) => setTimeout(r, 10))
    expect(log.selects.filter((s) => s.table === 'card_states').length).toBeGreaterThan(0)
  })
})

describe('pull des tentatives paginé', () => {
  it('ramène plus de 1000 tentatives (pages de 1000, comme card_states)', async () => {
    const server = Array.from({ length: 2500 }, (_, i) => ({ ...attempt(`c${i}`, new Date(Date.now() - i * 1000).toISOString()), client_id: `c${i}|x` }))
    const { sb, log } = fakeSupabase({ rows: (t) => (t === 'attempts' ? server : []) })
    let got: AttemptRow[] = []
    const store: SyncStore = { currentUser: () => 'u1', applyRemoteHistory: (a) => void (got = a) }
    await engine(sb, store).onUser('u1')
    expect(got).toHaveLength(2500)
    expect(log.selects.filter((s) => s.table === 'attempts').map((s) => s.range)).toEqual([
      [0, 999],
      [1000, 1999],
      [2000, 2999],
    ])
  })
})

describe('reconnexion : lignes encore en file réappliquées localement', () => {
  it('après le pull, la file (gardée à la déconnexion) revient dans les données locales', async () => {
    const kv = memKV()
    // file d'une session précédente (non envoyée), données locales effacées depuis
    const queued = attempt('c-queued')
    const state = { card_id: 'c-queued', subject: 'P2', state: {}, due: '2026-12-11T00:00:00.000Z', updated_at: '2026-12-10T10:00:00.000Z' }
    kv.setItem(
      'cima:v1:sync:u1:queue',
      JSON.stringify([
        { table: 'attempts', row: queued, key: `at:${attemptKey(queued)}`, qid: 'q1' },
        { table: 'card_states', row: state, key: 'cs:c-queued', qid: 'q2' },
      ]),
    )
    let online = false
    const { sb } = fakeSupabase()
    const local = { attempts: [] as AttemptRow[], states: {} as Record<string, typeof state> }
    const store: SyncStore = {
      currentUser: () => 'u1',
      getCardStates: () => local.states,
      applyRemoteStates: (rows) => rows.forEach((r) => (local.states[r.card_id] = r as typeof state)),
      applyRemoteHistory: (a) => void local.attempts.push(...a),
    }
    const eng = engine(sb, store, { storage: kv, isOnline: () => online })
    online = true
    await eng.onUser('u1')
    expect(local.attempts.map((a) => a.card_id)).toEqual(['c-queued'])
    expect(local.states['c-queued']).toBeDefined()
  })
})

describe('sécurité : created_at jamais dans le futur', () => {
  it('horloge de l’appareil en avance : created_at borné à l’heure serveur, client_id d’origine', async () => {
    const serverNow = Date.parse('2026-12-14T09:00:00.000Z')
    const future = '2026-12-14T11:00:00.000Z' // appareil 2 h en avance
    const { sb, log } = fakeSupabase()
    const eng = engine(sb, { currentUser: () => 'u1' }, { now: () => serverNow })
    await eng.onUser('u1')
    eng.enqueue([
      { table: 'attempts', row: attempt('c1', future) },
      { table: 'exam_sessions', row: { id: 'e1', subject: 'P2', total: 2, correct: 1, by_section: {}, duration_s: 60, created_at: future } },
    ])
    await eng.flush()
    const sent = log.writes.find((w) => w.table === 'attempts')!.rows[0]
    expect(sent.created_at).toBe(new Date(serverNow).toISOString())
    expect(sent.client_id).toBe(`c1|${Date.parse(future)}`)
    expect(log.writes.find((w) => w.table === 'exam_sessions')!.rows[0].created_at).toBe(new Date(serverNow).toISOString())
  })
})

describe('sécurité : erreurs permanentes vs réseau', () => {
  it('classe les codes', () => {
    for (const code of ['23514', '23505', '22007', '22P02', '42501', 'P0001']) expect(isPermanentError({ code })).toBe(true)
    for (const code of ['', 'PGRST301', '57014', '08006', '500']) expect(isPermanentError({ code })).toBe(false)
    expect(isPermanentError(new TypeError('Failed to fetch'))).toBe(false)
  })

  it('une ligne refusée (23514, P0001) est retirée de la file sans bloquer les autres', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { sb, log } = fakeSupabase({
      write: (table, rows) => {
        if (table === 'attempts' && rows.some((r) => r.card_id === 'bad')) return { code: '23514', message: 'check_violation' }
        if (table === 'attempts' && rows.some((r) => r.card_id === 'cap')) return { code: 'P0001', message: 'attempts_daily_limit' }
        if (table === 'exam_sessions') return { code: '23514', message: 'exam_sessions_scores_check' }
        return null
      },
    })
    const eng = engine(sb, { currentUser: () => 'u1' })
    await eng.onUser('u1')
    eng.enqueue([
      { table: 'exam_sessions', row: { id: 'e1', subject: 'P2', total: 1, correct: 9, by_section: {}, duration_s: 60, created_at: '2026-12-10T10:00:00Z' } },
      ...['a', 'bad', 'b', 'cap', 'c'].map((id, i) => ({ table: 'attempts' as const, row: attempt(id, `2026-12-10T10:00:0${i}.000Z`) })),
      { table: 'lesson_progress', row: { lesson_id: 'l1', stars: 2, best_score: 4, attempts_count: 1, completed_at: null, updated_at: '2026-12-10T10:00:00Z' } },
    ])
    await eng.flush()
    expect(eng.pendingCount()).toBe(0)
    expect(eng.getStatus()).toBe('idle')
    const ok = log.writes.filter((w) => w.table === 'attempts' && w.rows.length === 1 && !['bad', 'cap'].includes(String(w.rows[0].card_id)))
    expect(ok.map((w) => w.rows[0].card_id).sort()).toEqual(['a', 'b', 'c'])
    expect(log.writes.some((w) => w.table === 'lesson_progress')).toBe(true)
    expect(warn.mock.calls.filter((c) => String(c[0]).includes('retirée de la file'))).toHaveLength(3)
  })

  it('erreur réseau / 5xx : toute la file reste et repartira', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    let down = true
    const { sb } = fakeSupabase({ write: () => (down ? { code: '', message: 'TypeError: Failed to fetch' } : null) })
    const eng = engine(sb, { currentUser: () => 'u1' })
    await eng.onUser('u1')
    eng.enqueue([attempt('a'), attempt('b', '2026-12-10T10:00:01.000Z')].map((row) => ({ table: 'attempts' as const, row })))
    await eng.flush()
    expect(eng.pendingCount()).toBe(2)
    expect(eng.getStatus()).toBe('error')
    down = false
    await eng.flush()
    expect(eng.pendingCount()).toBe(0)
  })

  it('42501 alors que la session n’est plus celle du compte (jeton perdu) : gardé en file', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { sb } = fakeSupabase({ sessionUser: null, write: () => ({ code: '42501', message: 'new row violates row-level security policy' }) })
    const eng = engine(sb, { currentUser: () => 'u1' })
    await eng.onUser('u1')
    eng.enqueue({ table: 'attempts', row: attempt('a') })
    await eng.flush()
    expect(eng.pendingCount()).toBe(1)
  })

  it('42501 avec la bonne session : ligne retirée', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { sb } = fakeSupabase({ write: () => ({ code: '42501', message: 'rls' }) })
    const eng = engine(sb, { currentUser: () => 'u1' })
    await eng.onUser('u1')
    eng.enqueue({ table: 'profile_settings', row: { updated_at: '2026-12-10T10:00:00Z', confidence: true } })
    await eng.flush()
    expect(eng.pendingCount()).toBe(0)
  })
})
