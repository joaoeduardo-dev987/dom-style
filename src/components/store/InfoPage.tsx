export function InfoPage({ script, title, children }: { script: string; title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-3xl px-gutter-md py-section md:px-gutter-lg">
      <span className="font-script text-script text-gold-dark">{script}</span>
      <h1 className="mb-gutter-lg font-headline text-headline-mobile uppercase md:text-headline-lg">{title}</h1>
      <div className="space-y-gutter-md font-body text-body-lg text-on-surface-variant [&_h2]:pt-gutter-md [&_h2]:font-headline [&_h2]:text-headline-sm [&_h2]:text-on-surface [&_h2]:uppercase">
        {children}
      </div>
    </div>
  )
}
