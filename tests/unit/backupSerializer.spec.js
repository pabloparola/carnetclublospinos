import fs from 'node:fs'
import path from 'node:path'
import { describe, it, expect } from 'vitest'
import {
  BACKUP_COLLECTIONS,
  BACKUP_EXCLUDED_COLLECTIONS,
  BACKUP_SCHEMA_VERSION,
  buildBackupFilename,
  buildBackupPayload,
  chunkOperations,
  deserializeFirestoreValue,
  serializeFirestoreValue,
  validateBackupPayload
} from '@/modules/admin/utils/backupSerializer'

describe('backupSerializer (exportación, validación y restauración)', () => {
  it('serializa y reconstruye Timestamps y estructuras anidadas sin pérdida de tipo', () => {
    const fakeTimestamp = { toDate: () => new Date('2026-12-24T13:00:00.000Z') }
    const input = {
      nombre: 'PABLO',
      createdAt: fakeTimestamp,
      historial: [{ fecha: new Date('2026-06-01T00:00:00.000Z'), activo: true }],
      vacio: undefined
    }

    const serialized = serializeFirestoreValue(input)
    expect(serialized).toEqual({
      nombre: 'PABLO',
      createdAt: { __type: 'timestamp', iso: '2026-12-24T13:00:00.000Z' },
      historial: [{ fecha: { __type: 'timestamp', iso: '2026-06-01T00:00:00.000Z' }, activo: true }]
    })

    const reconstructed = deserializeFirestoreValue(serialized, (d) => ({ reconstructedMs: d.getTime() }))
    expect(reconstructed.createdAt).toEqual({ reconstructedMs: Date.parse('2026-12-24T13:00:00.000Z') })
    expect(reconstructed.historial[0].fecha).toEqual({ reconstructedMs: Date.parse('2026-06-01T00:00:00.000Z') })
  })

  it('arma payload con las 10 colecciones, conteos exactos y nombre de archivo local', () => {
    const now = new Date(2026, 11, 24, 10, 55)
    expect(buildBackupFilename(now)).toBe('backup-club-los-pinos-2026-12-24_1055.json')

    const payload = buildBackupPayload({
      collectionsData: {
        socios: [{ id: 'soc-1', data: { nombre: 'JUAN', dni: '35111222' } }],
        cuotas: [
          { id: 'c-1', data: { periodo: '2026-12', estado: 'pagada' } },
          { id: 'c-2', data: { periodo: '2026-11', estado: 'pendiente' } }
        ]
      },
      exportedBy: { uid: 'admin-1', email: 'admin@lospinos.com', nombre: 'ADMIN' },
      now
    })

    expect(payload.metadata.version).toBe(BACKUP_SCHEMA_VERSION)
    expect(payload.metadata.totalDocs).toBe(3)
    expect(payload.metadata.counts.socios).toBe(1)
    expect(payload.metadata.counts.cuotas).toBe(2)
    expect(Object.keys(payload.collections)).toHaveLength(BACKUP_COLLECTIONS.length)
  })

  it('valida backups correctos y rechaza colecciones desconocidas o versiones inválidas', () => {
    const validPayload = buildBackupPayload({
      collectionsData: {
        tarifas: [{ id: 'ADHERENTE', data: { montoBase: 21000 } }],
        anulaciones_cuotas: [{ id: 'an-1', data: { motivo: 'Error' } }]
      }
    })
    const ok = validateBackupPayload(validPayload)
    expect(ok.valid).toBe(true)
    expect(ok.summary.totalDocs).toBe(2)
    expect(ok.summary.collections.find((c) => c.name === 'anulaciones_cuotas')?.createOnly).toBe(true)

    const badCollection = validateBackupPayload({
      metadata: { version: 1 },
      collections: { coleccion_inexistente: [{ id: 'x', data: {} }] }
    })
    expect(badCollection.valid).toBe(false)
    expect(badCollection.errors[0]).toContain('Colección no permitida')

    const badVersion = validateBackupPayload({
      metadata: { version: 99 },
      collections: { socios: [] }
    })
    expect(badVersion.valid).toBe(false)
    expect(badVersion.errors[0]).toContain('Versión de backup no soportada')
  })

  it('divide operaciones en lotes de máximo 400 elementos', () => {
    const items = Array.from({ length: 850 }, (_, i) => i)
    const chunks = chunkOperations(items, 400)
    expect(chunks).toHaveLength(3)
    expect(chunks[0]).toHaveLength(400)
    expect(chunks[1]).toHaveLength(400)
    expect(chunks[2]).toHaveLength(50)
  })

  it('guardia: toda colección declarada en firestore.rules debe estar en BACKUP_COLLECTIONS o BACKUP_EXCLUDED_COLLECTIONS', () => {
    const rulesPath = path.resolve(process.cwd(), 'firestore.rules')
    const rulesContent = fs.readFileSync(rulesPath, 'utf8')

    // Extrae todas las colecciones raíz `match /<coleccion>/{...}` ignorando `match /databases/{database}/documents`
    const matches = [...rulesContent.matchAll(/^\s*match\s+\/([a-zA-Z0-9_-]+)\/\{[^}]+\}\s*\{/gm)]
    const rulesCollections = [...new Set(matches.map((m) => m[1]))].sort()

    const backupNames = BACKUP_COLLECTIONS.map((c) => c.name)
    const covered = new Set([...backupNames, ...BACKUP_EXCLUDED_COLLECTIONS])

    const missingFromBackup = rulesCollections.filter((col) => !covered.has(col))
    const unknownInBackup = backupNames.filter((col) => !rulesCollections.includes(col))

    expect(
      missingFromBackup,
      `Colecciones nuevas en firestore.rules faltantes en BACKUP_COLLECTIONS: ${missingFromBackup.join(', ')}`
    ).toEqual([])
    expect(
      unknownInBackup,
      `Colecciones en BACKUP_COLLECTIONS que no existen en firestore.rules: ${unknownInBackup.join(', ')}`
    ).toEqual([])
  })
})
