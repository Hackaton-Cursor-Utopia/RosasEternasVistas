type IconProps = {
  name: string
  className?: string
  filled?: boolean
  /** Texto alternativo cuando el icono dice algo (p. ej. "Error"); sin él es decorativo. */
  label?: string
}

export function Icon({ name, className = '', filled = false, label }: IconProps) {
  return (
    <span
      className={`material-symbols-outlined ${className}`}
      style={filled ? { fontVariationSettings: "'FILL' 1" } : undefined}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      {name}
    </span>
  )
}
