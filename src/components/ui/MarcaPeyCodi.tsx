/** Logo de pey | CoDi: el cobro de la tienda se hace con CoDi a través de pey. */
export function MarcaPeyCodi({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold text-on-surface-variant ${className}`}>
      Paga con CoDi vía
      <img src="/brand/pey-codi.svg" alt="pey | CoDi" width={92} height={30} className="h-[22px] w-auto" />
    </span>
  )
}
