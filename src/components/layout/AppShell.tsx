import type { ReactNode } from 'react'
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
        {/* Aviso de confianza: va en el flujo (se va al hacer scroll) para que el encabezado fijo no gaste alto */}
        <p className="mt-3 mb-4 flex select-none items-center justify-center gap-1.5 rounded-full bg-primary/5 px-4 py-1 text-center text-[10px] font-bold uppercase tracking-wider text-primary md:text-[11px]">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-tertiary" />
          Entrega exclusiva en CDMX y Área Metropolitana
        </p>
        {children}
      </main>
      {showFab ? <WhatsAppFab /> : null}
      <BottomNav />
    </div>
  )
}
