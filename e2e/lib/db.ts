import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/** Racine du dépôt (là où `supabase` est lié au projet distant). */
export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')

type Row = Record<string, unknown>

function run(args: string[]): string {
  return execFileSync('supabase', args, { cwd: REPO_ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 90_000 })
}

/** Exécute une requête SQL sur le projet lié et renvoie les lignes (JSON de la CLI). */
export function sql(query: string, { readOnly = true } = {}): Row[] {
  const out = run(['db', 'query', '--remote', '--yes', ...(readOnly ? ['--read-only'] : []), query])
  const start = out.indexOf('{')
  if (start < 0) throw new Error(`Réponse SQL inattendue : ${out.slice(0, 300)}`)
  const json = JSON.parse(out.slice(start)) as { rows?: Row[]; error?: { message: string } }
  if (json.error) throw new Error(`Erreur SQL : ${json.error.message}`)
  return json.rows ?? []
}

/** uid des comptes e2e correspondant au motif LIKE (ex. `e2e.%@example.com`). */
export function e2eUserIds(like: string): string[] {
  return sql(`select id::text as id from auth.users where email like '${like.replace(/'/g, "''")}'`).map((r) => String(r.id))
}

/** Supprime les avatars puis les comptes e2e correspondant au motif. Renvoie le nombre de comptes visés. */
export function deleteE2eUsers(like = 'e2e.%@example.com'): number {
  const ids = e2eUserIds(like)
  for (const id of ids) {
    const objects = sql(`select name from storage.objects where bucket_id = 'avatars' and name like '${id}/%'`)
    if (objects.length) {
      try {
        run(['storage', 'rm', '--experimental', '--remote', '--yes', '-r', `ss:///avatars/${id}`])
      } catch (e) {
        console.warn(`[e2e] suppression des avatars de ${id} impossible : ${String(e).slice(0, 200)}`)
      }
    }
  }
  if (ids.length || like) {
    execFileSync('sh', ['-c', `cd "${REPO_ROOT}" && supabase db query --remote --yes "delete from auth.users where email like '${like.replace(/'/g, "''")}'"`], {
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 90_000,
    })
  }
  return ids.length
}

/** Tables publiques portant une colonne user_id (pour vérifier qu'un compte supprimé n'a plus aucune ligne). */
export function userTables(): string[] {
  return sql(
    `select c.table_name from information_schema.columns c join information_schema.tables t using (table_schema, table_name)
     where c.table_schema = 'public' and c.column_name = 'user_id' and t.table_type = 'BASE TABLE' order by 1`,
  ).map((r) => String(r.table_name))
}

/** Nombre de lignes restantes pour un uid, par table (auth.users, profiles, storage et chaque table user_id). */
export function rowsForUser(uid: string): Record<string, number> {
  const parts = [
    `select 'auth.users' as t, count(*)::int as n from auth.users where id = '${uid}'`,
    `select 'profiles', count(*)::int from public.profiles where id = '${uid}'`,
    `select 'storage.avatars', count(*)::int from storage.objects where bucket_id = 'avatars' and name like '${uid}/%'`,
    ...userTables().map((t) => `select '${t}', count(*)::int from public."${t}" where user_id = '${uid}'`),
  ]
  const rows = sql(parts.join(' union all '))
  return Object.fromEntries(rows.map((r) => [String(r.t), Number(r.n)]))
}
