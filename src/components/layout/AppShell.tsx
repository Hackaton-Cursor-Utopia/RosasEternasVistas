import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { BottomNav } from './BottomNav'
import { StoreHeader } from './StoreHeader'
import { WhatsAppFab } from './WhatsAppFab'

type AppShellProps = {
  children: ReactNode
  kicker?: string
  showFab?: boolean
  paddedTop?: string
}

export function AppShell({
  children,
  kicker,
  showFab = true,
  paddedTop = 'pt-[calc(4rem+env(safe-area-inset-top,0px))] md:pt-[calc(5rem+env(safe-area-inset-top,0px))]',
}: AppShellProps) {
  return (
    <div className="flex min-h-dvh flex-col bg-surface text-[15px] leading-6 text-on-surface antialiased">
      <StoreHeader kicker={kicker} />
      <main className={`relative flex w-full max-w-6xl mx-auto flex-col px-4 md:px-8 pb-28 md:pb-14 ${paddedTop}`}>
        {/* Separación bajo el encabezado fijo (antes la daba el aviso gris de entrega, ya retirado). */}
        <div aria-hidden className="h-4 md:h-5" />
        {children}
        <footer className="mt-8 border-t border-surface-variant/40 pt-4 text-center text-[11px] text-on-surface-variant">
          <Link to="/privacidad" className="font-semibold underline underline-offset-2 hover:text-primary">
            Aviso de privacidad
          </Link>
        </footer>
      </main>
      {showFab ? <WhatsAppFab /> : null}
      <BottomNav />
    </div>
  )
}
