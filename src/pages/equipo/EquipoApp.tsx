import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { PanelPage } from '../PanelPage'
import { Icon } from '../../components/ui/Icon'
import { Cargando } from '../../components/ui/Estados'
import { AvisoSinConexion } from '../../components/ui/AvisoSinConexion'
import { PaymentAlerts } from '../../components/panel/PaymentAlerts'
import { ATELIER } from '../../lib/atelier'
import { USE_MOCKS } from '../../lib/env'
import { cerrarSesion, iniciarSesion, sesionActual, type Usuario } from '../../api/auth'
import { EVENTO_SIN_SESION, mensajeError } from '../../api/client'

export function EquipoApp() {
  // undefined: comprobando la sesión; null: sin sesión.
  const [sesion, setSesion] = useState<Usuario | null | undefined>(undefined)
  const [usuario, setUsuario] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)
  // La comprobación de la sesión falló (servidor caído o sin red): se ofrece Reintentar.
  const [fallaComprobacion, setFallaComprobacion] = useState(false)
  const [errorSalida, setErrorSalida] = useState<string | null>(null)

  const comprobar = useCallback(() => {
    setFallaComprobacion(false)
    sesionActual().then(
      (usuarioActual) => {
        setError(null)
        setSesion(usuarioActual)
      },
      (err: unknown) => {
        setError(mensajeError(err, 'No se pudo comprobar la sesión.'))
        setFallaComprobacion(true)
        setSesion(null)
      },
    )
  }, [])

  const reintentarComprobacion = () => {
    setError(null)
    setSesion(undefined)
    comprobar()
  }

  useEffect(comprobar, [comprobar])

  // Cualquier 401 de una pantalla del panel regresa aquí mismo, sin redirigir.
  useEffect(() => {
    const alExpirar = () => {
      setSesion((actual) => {
        if (actual) setError('Tu sesión expiró. Inicia sesión de nuevo.')
        return actual ? null : actual
      })
    }
    window.addEventListener(EVENTO_SIN_SESION, alExpirar)
    return () => window.removeEventListener(EVENTO_SIN_SESION, alExpirar)
  }, [])

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setFallaComprobacion(false)
    setCargando(true)
    try {
      const user = await iniciarSesion(usuario.trim(), password)
      setPassword('')
      setSesion(user)
    } catch (err) {
      setError(mensajeError(err, 'No se pudo iniciar sesión.'))
    } finally {
      setCargando(false)
    }
  }

  const handleLogout = async () => {
    setErrorSalida(null)
    try {
      await cerrarSesion()
      setError(null)
      setSesion(null)
    } catch (err) {
      setErrorSalida(mensajeError(err, 'No se pudo cerrar la sesión.'))
    }
  }

  if (sesion === undefined) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-surface">
        <Cargando texto="Comprobando tu sesión..." />
      </div>
    )
  }

  if (sesion) {
    return (
      <div className="relative min-h-dvh">
        {/* Barra superior de sesión activa del equipo */}
        <div className="bg-inverse-surface text-surface px-4 py-2 text-[12px] flex items-center justify-between gap-2 sticky top-0 z-50 shadow-md">
          <div className="flex min-w-0 items-center gap-2">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-tertiary-fixed animate-pulse" />
            <span className="truncate font-bold">
              Sesión Activa: {sesion.name}
              {USE_MOCKS ? ' (datos de prueba)' : ''}
            </span>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="flex shrink-0 items-center gap-1.5 rounded-lg bg-surface-variant/20 px-3 py-1 text-[11px] font-bold text-on-primary-container hover:bg-surface-variant/40 transition-colors"
          >
            <Icon name="logout" className="text-[14px]" />
            Cerrar Sesión
          </button>
        </div>
        {errorSalida && (
          <p role="alert" className="bg-error-container px-4 py-2 text-center text-[12px] font-semibold text-on-error-container">
            {errorSalida}
          </p>
        )}
        <PaymentAlerts />
        <PanelPage />
        <AvisoSinConexion contexto="equipo" />
      </div>
    )
  }

  return (
    <>
    <div className="min-h-dvh flex flex-col justify-center items-center bg-surface px-4 py-12">
      <div className="w-full max-w-sm rounded-3xl bg-surface-container-lowest p-6 md:p-8 shadow-xl ring-1 ring-surface-variant/70">
        <div className="flex flex-col items-center text-center">
          <img src={ATELIER.logoUrl} alt="Dulce Eternidad" className="h-12 w-auto object-contain" />
          <h1 className="font-headline text-2xl font-bold text-primary mt-3">Panel de Equipo</h1>
          <p className="text-[12px] text-on-surface-variant mt-1">
            Acceso exclusivo para floristas, vendedores y administración del taller CDMX.
          </p>
        </div>

        {error && (
          <div role="alert" className="mt-4 flex flex-col items-center rounded-xl bg-error-container p-3 text-[12px] font-semibold text-on-error-container text-center">
            <p>{error}</p>
            {fallaComprobacion && (
              <button type="button" onClick={reintentarComprobacion} className="mt-2 min-h-10 rounded-xl bg-white/70 px-4 text-[12px] font-bold">
                Reintentar
              </button>
            )}
          </div>
        )}

        <form onSubmit={handleLogin} className="mt-6 flex flex-col gap-4">
          <div>
            <label htmlFor="eq-1" className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">
              Usuario de Taller
            </label>
            <div className="mt-1 flex items-center gap-2 rounded-xl bg-surface-container-low px-3.5 py-2.5 ring-1 ring-surface-variant/70">
              <Icon name="person" className="text-[18px] text-primary" />
              <input id="eq-1"
                type="text"
                name="usuario"
                required
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="next"
                value={usuario}
                onChange={(e) => setUsuario(e.target.value)}
                autoComplete="username"
                autoCapitalize="none"
                placeholder="Tu usuario"
                className="w-full bg-transparent text-[13px] text-on-surface outline-none font-medium"
              />
            </div>
          </div>

          <div>
            <label htmlFor="eq-2" className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">
              Contraseña
            </label>
            <div className="mt-1 flex items-center gap-2 rounded-xl bg-surface-container-low px-3.5 py-2.5 ring-1 ring-surface-variant/70">
              <Icon name="lock" className="text-[18px] text-primary" />
              <input id="eq-2"
                type="password"
                name="password"
                enterKeyHint="go"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                placeholder="Tu contraseña"
                className="w-full bg-transparent text-[13px] text-on-surface outline-none font-medium"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={cargando}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-[14px] font-bold text-on-primary shadow-md hover:opacity-95 active:scale-[0.98] transition-all"
          >
            <Icon name={cargando ? 'sync' : 'login'} className={`text-[18px] ${cargando ? 'animate-spin' : ''}`} />
            {cargando ? 'Entrando al Taller...' : 'Entrar al Taller'}
          </button>
        </form>

        <div className="mt-6 text-center text-[11px] text-on-surface-variant border-t border-surface-variant/40 pt-4">
          <p>¿Eres comprador? Visita la tienda pública en <a href="/" className="font-bold text-primary hover:underline">la portada</a>.</p>
        </div>
      </div>
    </div>
    <AvisoSinConexion contexto="equipo" />
    </>
  )
}
