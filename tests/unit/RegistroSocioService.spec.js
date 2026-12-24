import { describe, it, expect, vi, beforeEach } from 'vitest'

const mockCreateUser = vi.hoisted(() => vi.fn())
const mockDeleteUser = vi.hoisted(() => vi.fn())
const mockSendEmailVerification = vi.hoisted(() => vi.fn())
const mockDniExists = vi.hoisted(() => vi.fn())
const mockDniReserve = vi.hoisted(() => vi.fn())
const mockSocioCreate = vi.hoisted(() => vi.fn())
const mockEnsureSocioProfile = vi.hoisted(() => vi.fn())
const mockSendRegistroEmail = vi.hoisted(() => vi.fn())

vi.mock('@/firebase', () => ({
  auth: {},
  db: {}
}))

vi.mock('firebase/auth', () => ({
  createUserWithEmailAndPassword: (...args) => mockCreateUser(...args),
  deleteUser: (...args) => mockDeleteUser(...args),
  sendEmailVerification: (...args) => mockSendEmailVerification(...args)
}))

vi.mock('firebase/firestore', () => ({
  collection: vi.fn(),
  getDocs: vi.fn(),
  query: vi.fn(),
  where: vi.fn()
}))

vi.mock('@/modules/carnet/services/DniRegistryService', () => ({
  normalizeDni: (v) => String(v || '').replace(/\D/g, '').trim(),
  DniRegistryService: {
    exists: (...args) => mockDniExists(...args),
    reserve: (...args) => mockDniReserve(...args)
  }
}))

vi.mock('@/modules/carnet/services/SocioService', () => ({
  SocioService: {
    create: (...args) => mockSocioCreate(...args)
  }
}))

vi.mock('@/services/auth/UserAccessService', () => ({
  UserAccessService: {
    ensureSocioProfile: (...args) => mockEnsureSocioProfile(...args)
  }
}))

vi.mock('@/services/mail/MailService', () => ({
  MailService: {
    sendRegistroSocioEmail: (...args) => mockSendRegistroEmail(...args)
  }
}))

import { RegistroSocioService } from '@/modules/carnet/services/RegistroSocioService'

describe('RegistroSocioService (DNI único y rollback Auth)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockDniExists.mockResolvedValue(false)
    mockDniReserve.mockResolvedValue()
    mockSendEmailVerification.mockResolvedValue()
    mockEnsureSocioProfile.mockResolvedValue()
    mockSendRegistroEmail.mockResolvedValue()
  })

  it('bloquea el registro si el DNI (normalizado) ya existe sin crear usuario en Auth', async () => {
    mockDniExists.mockResolvedValue(true)

    await expect(
      RegistroSocioService.registrarSocio({
        dni: '22.387.265',
        nombre: 'Juan',
        apellido: 'Perez',
        mail: 'juan@ejemplo.com',
        password: 'password123',
        actividadId: 'RUGBY'
      })
    ).rejects.toThrow(/Ya existe un socio registrado con ese DNI/)

    expect(mockDniExists).toHaveBeenCalledWith('22387265')
    expect(mockCreateUser).not.toHaveBeenCalled()
    expect(mockSocioCreate).not.toHaveBeenCalled()
  })

  it('hace rollback con deleteUser si falla SocioService.create tras crear la cuenta en Auth', async () => {
    const fakeUser = { uid: 'uid-orphan', emailVerified: false }
    mockCreateUser.mockResolvedValue({ user: fakeUser })
    mockSocioCreate.mockRejectedValue(new Error('Firestore permission denied'))

    await expect(
      RegistroSocioService.registrarSocio({
        dni: '35111222',
        nombre: 'Ana',
        apellido: 'Gomez',
        mail: 'ana@ejemplo.com',
        password: 'password123',
        actividadId: 'HOCKEY'
      })
    ).rejects.toThrow('Firestore permission denied')

    expect(mockDeleteUser).toHaveBeenCalledWith(fakeUser)
    expect(mockDniReserve).not.toHaveBeenCalled()
  })

  it('reserva el índice dnis/{dni} al completarse el registro', async () => {
    const fakeUser = { uid: 'uid-ok', emailVerified: false }
    mockCreateUser.mockResolvedValue({ user: fakeUser })
    mockSocioCreate.mockResolvedValue({
      id: 'soc-99',
      nombre: 'ANA',
      apellido: 'GOMEZ',
      dni: '35111222',
      mail: 'ana@ejemplo.com'
    })

    await RegistroSocioService.registrarSocio({
      dni: '35.111.222',
      nombre: 'Ana',
      apellido: 'Gomez',
      mail: 'ana@ejemplo.com',
      password: 'password123',
      actividadId: 'COLABORADOR'
    })

    expect(mockDniReserve).toHaveBeenCalledWith('35111222', {
      socioId: 'soc-99',
      uid: 'uid-ok'
    })
  })
})
