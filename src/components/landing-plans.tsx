import { Check, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'

const plans = [
  {
    name: 'Plano Lite',
    audience: 'Dark Kitchens e Pequenos Restaurantes',
    priceLabel: 'R$ 290 – 450',
    period: '/mês',
    highlight: false,
    features: [
      'Baixa de estoque automática por pedido',
      'Ficha técnica e ficha de preparo',
      'Cardápio digital com QR Code',
      'KDS para cozinha e bar',
      'Fechamento diário de consumo',
    ],
    cta: 'Começar agora',
  },
  {
    name: 'Plano Pro',
    audience: 'Restaurantes com faturamento de 100 mil +',
    priceLabel: 'R$ 600 – 950',
    period: '/mês',
    highlight: true,
    badge: 'Mais escolhido',
    features: [
      'Tudo do Plano Lite',
      'IA de previsão de consumo e recompra automática',
      'Curva ABC de vendas e insumos',
      'Gestão de desperdício e divergências',
      'Painel BPO e recompra multi-restaurante',
      'Relatórios financeiros com IA',
    ],
    cta: 'Começar agora',
  },
  {
    name: 'Enterprise',
    audience: 'Redes e operações multi-unidade',
    priceLabel: 'R$ 2.000+',
    period: '/mês',
    highlight: false,
    features: [
      'Tudo do Plano Pro',
      'Multi-unidades consolidado em um painel',
      'BPO de compras dedicado',
      'Integrações sob medida e API',
      'Gerente de conta e SLA prioritário',
    ],
    cta: 'Falar com vendas',
  },
]

export function LandingPlans() {
  return (
    <section id="planos" className="bg-muted/30 py-20 lg:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
            Planos para cada porte de operação
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Do início enxuto à rede completa. Escolha o plano e comece hoje a reduzir desperdício e
            aumentar margem.
          </p>
        </div>

        <div className="mt-14 grid gap-8 lg:grid-cols-3">
          {plans.map((plan) => (
            <div
              key={plan.name}
              className={`relative flex flex-col rounded-3xl border p-8 ${
                plan.highlight
                  ? 'border-emerald-500 bg-card shadow-2xl shadow-emerald-900/10 lg:-my-4 lg:py-12'
                  : 'border-border/60 bg-card shadow-sm'
              }`}
            >
              {plan.badge && (
                <span className="absolute -top-3.5 left-1/2 inline-flex -translate-x-1/2 items-center gap-1 rounded-full bg-emerald-600 px-4 py-1 text-xs font-bold text-white">
                  <Sparkles className="h-3 w-3" aria-hidden />
                  {plan.badge}
                </span>
              )}
              <h3 className="text-xl font-bold text-foreground">{plan.name}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{plan.audience}</p>
              <p className="mt-6">
                <span className="text-4xl font-extrabold tracking-tight text-foreground">
                  {plan.priceLabel}
                </span>
                <span className="ml-1 text-sm font-medium text-muted-foreground">
                  {plan.period}
                </span>
              </p>
              <ul className="mt-8 flex-1 space-y-3">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2.5 text-sm text-foreground">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden />
                    {feature}
                  </li>
                ))}
              </ul>
              <Button
                size="lg"
                className={`mt-8 w-full ${
                  plan.highlight
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                    : 'bg-foreground text-background hover:bg-foreground/90'
                }`}
                asChild
              >
                <a
                  href="https://wa.me/5500000000000?text=Ol%C3%A1!%20Tenho%20interesse%20no%20Oniceli"
                  target="_blank"
                  rel="noreferrer"
                >
                  {plan.cta}
                </a>
              </Button>
            </div>
          ))}
        </div>

        <p className="mt-10 text-center text-xs text-muted-foreground">
          Valores mensais conforme o porte da operação. Sem fidelidade — cancele quando quiser.
        </p>
      </div>
    </section>
  )
}
