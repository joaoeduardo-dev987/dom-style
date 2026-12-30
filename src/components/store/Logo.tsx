export function Logo({ dark = false, size = 'md' }: { dark?: boolean; size?: 'md' | 'lg' }) {
  return (
    <span
      className={`font-headline tracking-widest uppercase ${size === 'lg' ? 'text-headline-mobile' : 'text-headline-md'} ${dark ? 'text-cream' : 'text-on-surface'}`}
    >
      DOM STYLE
    </span>
  )
}
