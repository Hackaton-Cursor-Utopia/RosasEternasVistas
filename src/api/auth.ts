import { api, isApiError } from './client'
import { USE_MOCKS } from '../lib/env'

export interface Usuario {
  id: number
  username: string
  name: string
  role: string
}

const USUARIO_DEMO: Usuario = { id: 0, username: 'demo', name: 'Modo demostración', role: 'demo' }
const CLAVE_DEMO = 'de-demo-sesion'

export async function iniciarSesion(username: string, password: string): Promise<Usuario> {
  if (USE_MOCKS) {
    sessionStorage.setItem(CLAVE_DEMO, 'true')
    return { ...USUARIO_DEMO, username }
  }
  const res = await api.post<{ user: Usuario }>('/auth/login', { username, password })
  return res.user
}

/** Usuario de la cookie de sesión, o null si no hay sesión. */
export async function sesionActual(): Promise<Usuario | null> {
  if (USE_MOCKS) {
    return sessionStorage.getItem(CLAVE_DEMO) ? USUARIO_DEMO : null
  }
  try {
    const res = await api.get<{ user: Usuario }>('/auth/me')
    return res.user
  } catch (error) {
    if (isApiError(error) && error.status === 401) return null
    throw error
  }
}

export async function cerrarSesion(): Promise<void> {
  if (USE_MOCKS) {
    sessionStorage.removeItem(CLAVE_DEMO)
    return
  }
  try {
    await api.post<null>('/auth/logout')
  } catch (error) {
    // Si la sesión ya no existía, el resultado es el mismo.
    if (!(isApiError(error) && error.status === 401)) throw error
  }
}
