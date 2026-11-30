const API_BASE = '/api'
/** Se emite cuando el servidor pide sesión; el panel del equipo muestra su login. */
export const EVENTO_SIN_SESION = 'auth:unauthorized'

export class ApiError extends Error {
  readonly status: number
  readonly payload: unknown

  constructor(message: string, status: number, payload: unknown = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.payload = payload
  }

  /** Código estable del backend (`OUT_OF_STOCK`, `PRICE_CHANGED`, ...). */
  get code(): string {
    const data = this.payload as { code?: unknown } | null
    return data && typeof data === 'object' && typeof data.code === 'string' ? data.code : ''
  }

  get details(): Record<string, unknown> {
    const data = this.payload as { details?: unknown } | null
    return data && typeof data === 'object' && data.details && typeof data.details === 'object'
      ? (data.details as Record<string, unknown>)
      : {}
  }
}

export class NetworkError extends Error {
  constructor(message = 'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.') {
    super(message)
    this.name = 'NetworkError'
  }
}

export type QueryValue = string | number | boolean | null | undefined

export type ApiRequestOptions = Omit<RequestInit, 'body'> & {
  body?: BodyInit | object | null
  query?: Record<string, QueryValue>
}

function buildUrl(path: string, query?: Record<string, QueryValue>): string {
  const normalized = path.startsWith('/') ? path : `/${path}`
  const url = new URL(`${API_BASE}${normalized}`, window.location.origin)

  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === null || value === undefined) continue
      url.searchParams.set(key, String(value))
    }
  }

  return `${url.pathname}${url.search}`
}

function isFormDataBody(body: unknown): body is FormData {
  return typeof FormData !== 'undefined' && body instanceof FormData
}

function isJsonBody(body: unknown): body is object {
  if (body === null || body === undefined) return false
  if (typeof body !== 'object') return false
  if (isFormDataBody(body)) return false
  if (typeof Blob !== 'undefined' && body instanceof Blob) return false
  if (typeof ArrayBuffer !== 'undefined' && body instanceof ArrayBuffer) return false
  if (typeof URLSearchParams !== 'undefined' && body instanceof URLSearchParams) return false
  return true
}

function mensajeDeError(payload: unknown, fallback: string): string {
  if (payload && typeof payload === 'object') {
    const data = payload as Record<string, unknown>
    const base = [data.mensaje, data.message, data.error].find(
      (valor): valor is string => typeof valor === 'string' && valor.trim().length > 0,
    )
    if (!base) return fallback
    // En errores de validación el detalle por campo es lo que dice qué corregir.
    const fields = (data.details as { fields?: Record<string, unknown> } | undefined)?.fields
    if (data.code === 'VALIDATION_ERROR' && fields) {
      const detalle = Object.entries(fields)
        .map(([campo, texto]) => `${campo}: ${String(texto)}`)
        .join('; ')
      if (detalle) return `${base} (${detalle})`
    }
    return base
  }
  // Un cuerpo de texto (HTML de un proxy caído, por ejemplo) no se le muestra a nadie.
  return fallback
}

async function parsePayload(response: Response): Promise<unknown> {
  if (response.status === 204) return null

  const contentType = response.headers.get('content-type') ?? ''
  if (contentType.includes('application/json')) {
    try {
      return await response.json()
    } catch {
      return null
    }
  }

  const text = await response.text()
  return text.length > 0 ? text : null
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { body, query, headers: initHeaders, ...rest } = options
  const headers = new Headers(initHeaders)
  let requestBody: BodyInit | null | undefined

  if (isFormDataBody(body)) {
    requestBody = body
  } else if (isJsonBody(body)) {
    if (!headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json')
    }
    requestBody = JSON.stringify(body)
  } else {
    requestBody = body ?? undefined
  }

  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json')
  }

  let response: Response
  try {
    response = await fetch(buildUrl(path, query), {
      ...rest,
      headers,
      body: requestBody,
      credentials: rest.credentials ?? 'include',
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error
    }
    throw new NetworkError()
  }

  const payload = await parsePayload(response)

  if (!response.ok) {
    const fallback =
      response.status >= 500
        ? `El servidor no está disponible (${response.status}). Intenta de nuevo.`
        : `No se pudo completar la solicitud (${response.status}).`
    const error = new ApiError(mensajeDeError(payload, fallback), response.status, payload)
    // Un login fallido también es 401 (INVALID_CREDENTIALS): ese no cierra sesión.
    if (response.status === 401 && error.code !== 'INVALID_CREDENTIALS' && rest.credentials !== 'omit') {
      window.dispatchEvent(new Event(EVENTO_SIN_SESION))
    }
    throw error
  }

  return payload as T
}

export const api = {
  request: apiRequest,
  get<T>(path: string, options?: Omit<ApiRequestOptions, 'body' | 'method'>) {
    return apiRequest<T>(path, { ...options, method: 'GET' })
  },
  post<T>(path: string, body?: ApiRequestOptions['body'], options?: Omit<ApiRequestOptions, 'body' | 'method'>) {
    return apiRequest<T>(path, { ...options, method: 'POST', body })
  },
  put<T>(path: string, body?: ApiRequestOptions['body'], options?: Omit<ApiRequestOptions, 'body' | 'method'>) {
    return apiRequest<T>(path, { ...options, method: 'PUT', body })
  },
  patch<T>(path: string, body?: ApiRequestOptions['body'], options?: Omit<ApiRequestOptions, 'body' | 'method'>) {
    return apiRequest<T>(path, { ...options, method: 'PATCH', body })
  },
  delete<T>(path: string, options?: Omit<ApiRequestOptions, 'body' | 'method'>) {
    return apiRequest<T>(path, { ...options, method: 'DELETE' })
  },
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError
}

export function isNetworkError(error: unknown): error is NetworkError {
  return error instanceof NetworkError
}

/** Segundos que el servidor pide esperar antes de repetir un cobro. */
export function segundosDeEspera(error: unknown): number {
  const segundos = isApiError(error) ? Number(error.details.retry_after_seconds) : 0
  return Number.isFinite(segundos) && segundos > 0 ? Math.ceil(segundos) : 0
}

/** pey no respondió: la notificación pudo haber llegado, no es un fallo limpio. */
export function pushPudoLlegar(error: unknown): boolean {
  return isApiError(error) && error.details.push_may_have_been_sent === true
}

export function mensajeError(error: unknown, fallback: string): string {
  return error instanceof ApiError || error instanceof NetworkError ? error.message : fallback
}
