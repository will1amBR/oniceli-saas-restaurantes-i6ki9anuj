import { Package, BrainCircuit, BarChart3, Smartphone, Truck, UtensilsCrossed } from 'lucide-react'

const features = [
  {
    icon: Package,
    title: 'Estoque que se baixa sozinho',
    description:
      'Cada pedido no salão, no bar ou no cardápio digital dá baixa dos insumos pela ficha técnica — em ml, gramas e unidades. Sem lançamento manual.',
  },
  {
    icon: BrainCircuit,
    title: 'IA de recompra',
    description:
      'A IA aprende o consumo real do dia a dia e sugere exatamente o que e quanto comprar, antes de faltar. Pedidos de compra gerados em um clique.',
  },
  {
    icon: BarChart3,
    title: 'Curva ABC e margem real',
    description:
      'Descubra o que realmente dá lucro: ABC de vendas, custo por prato, teórico vs real e desperdício — tudo em um painel simples.',
  },
  {
    icon: Smartphone,
    title: 'Cardápio digital que vende',
    description:
      'Cardápio com QR Code, pedidos diretos para a cozinha e integração com salão e bar. O cliente pede, o sistema cuida do resto.',
  },
  {
    icon: Truck,
    title: 'Compras e fornecedores',
    description:
      'Histórico de pedidos, lead time por fornecedor, lotes coletivos entre restaurantes e recompra disparada ao BPO ou direto ao fornecedor.',
  },
  {
    icon: UtensilsCrossed,
    title: 'Ficha técnica que trava o custo',
    description:
      'Cada prato e bebida com sua receita, rendimento e custo atualizado. Preço de venda calculado com a margem que você quer.',
  },
]

export function LandingFeatures() {
  return (
    <section id="recursos" className="py-20 lg:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
            Tudo que o seu restaurante precisa, em um só lugar
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Do pedido ao fornecedor, a Oniceli conecta cada etapa — com IA trabalhando por você nos
            bastidores.
          </p>
        </div>

        <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => (
            <div
              key={feature.title}
              className="group rounded-2xl border border-border/60 bg-card p-6 shadow-sm transition-shadow hover:shadow-md"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 transition-colors group-hover:bg-emerald-600 group-hover:text-white dark:bg-emerald-950 dark:text-emerald-300">
                <feature.icon className="h-5.5 w-5.5" aria-hidden />
              </div>
              <h3 className="mt-4 text-base font-bold text-foreground">{feature.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {feature.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
