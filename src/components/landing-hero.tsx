import { CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/button'

const highlights = [
  'Baixa de estoque automática em tempo real',
  'IA que prevê consumo e sugere recompra',
  'Cardápio digital com pedidos diretos',
]

export function LandingHero() {
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-emerald-50/80 via-background to-background dark:from-emerald-950/30">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-32 left-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-emerald-400/20 blur-3xl dark:bg-emerald-500/10"
      />
      <div className="relative mx-auto grid max-w-7xl gap-12 px-4 pb-20 pt-16 sm:px-6 lg:grid-cols-2 lg:items-center lg:gap-8 lg:px-8 lg:pb-28 lg:pt-24">
        <div className="max-w-xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden />
            Gestão inteligente para restaurantes
          </span>
          <h1 className="mt-5 text-4xl font-extrabold leading-tight tracking-tight text-foreground sm:text-5xl lg:text-6xl">
            Seu restaurante no piloto automático, do{' '}
            <span className="text-emerald-600 dark:text-emerald-400">estoque ao lucro</span>
          </h1>
          <p className="mt-5 text-lg leading-relaxed text-muted-foreground">
            A Oniceli é o SaaS que usa IA para otimizar estoque, vendas e gestão do seu restaurante.
            Cada pedido baixa o insumo pela ficha técnica, e a IA avisa na hora certa o que
            recomprar — sem planilha e sem desperdício.
          </p>
          <ul className="mt-6 space-y-2.5">
            {highlights.map((h) => (
              <li key={h} className="flex items-start gap-2.5 text-sm font-medium text-foreground">
                <CheckCircle2
                  className="mt-0.5 h-4.5 w-4.5 shrink-0 text-emerald-600"
                  aria-hidden
                />
                {h}
              </li>
            ))}
          </ul>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button size="lg" asChild className="bg-emerald-600 text-white hover:bg-emerald-700">
              <a href="#planos">Começar agora</a>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <a href="#planos">Falar com vendas</a>
            </Button>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            Sem cartão de crédito · Implementação guiada · Suporte em português
          </p>
        </div>

        <div className="relative lg:justify-self-end">
          <div className="rounded-3xl border border-border/60 bg-card p-5 shadow-2xl shadow-emerald-900/10">
            <div className="flex items-center justify-between border-b border-border/60 pb-3">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Estoque · Serena Café</p>
                <p className="text-sm font-bold text-foreground">Baixa automática em andamento</p>
              </div>
              <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                AO VIVO
              </span>
            </div>
            <div className="mt-4 space-y-3">
              {[
                { name: 'Café em grãos 1kg', used: '−84 g', note: '2 cappuccinos', left: '68%' },
                {
                  name: 'Leite integral',
                  used: '−360 ml',
                  note: 'latte + flat white',
                  left: '41%',
                },
                { name: 'Pão brioche', used: '−4 un', note: '2 combos', left: '12%' },
              ].map((row) => (
                <div
                  key={row.name}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border/50 bg-background/60 px-3.5 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">{row.name}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {row.used} · {row.note}
                    </p>
                  </div>
                  <div className="w-24 shrink-0">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className={`h-full rounded-full ${
                          Number.parseInt(row.left) < 20
                            ? 'bg-rose-500'
                            : Number.parseInt(row.left) < 50
                              ? 'bg-amber-500'
                              : 'bg-emerald-500'
                        }`}
                        style={{ width: `${row.left}%` }}
                      />
                    </div>
                    <p className="mt-1 text-right text-[10px] font-medium text-muted-foreground">
                      {row.left} restante
                    </p>
                  </div>
                </div>
              ))}
              <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-3 dark:border-emerald-900 dark:bg-emerald-950/40">
                <span className="text-base" aria-hidden>
                  🤖
                </span>
                <p className="text-xs leading-snug text-emerald-800 dark:text-emerald-200">
                  <span className="font-bold">IA Oniceli:</span> pão brioche acaba em ~1,5 dias.
                  Sugerido recomprar 40 un do fornecedor — pedido já pronto.
                </p>
              </div>
            </div>
          </div>
          <div className="absolute -bottom-5 -left-5 hidden rounded-2xl border border-border/60 bg-card px-4 py-3 shadow-xl sm:block">
            <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
              Redução de desperdício
            </p>
            <p className="text-xl font-extrabold text-emerald-600">−32%</p>
          </div>
        </div>
      </div>
    </section>
  )
}
