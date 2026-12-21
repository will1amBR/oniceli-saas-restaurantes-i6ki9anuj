import { Quote, Star } from 'lucide-react'

const metrics = [
  { value: '−32%', label: 'de desperdício em média' },
  { value: '−12h', label: 'de planilha por semana' },
  { value: '+18%', label: 'de margem no primeiro trimestre' },
]

const quotes = [
  {
    quote:
      'Antes eu descobria que faltava insumo no meio do serviço. Hoje a Oniceli avisa dois dias antes e o pedido já sai para o fornecedor.',
    author: 'Serena Café',
    role: 'Cafeteria e bistrô',
  },
  {
    quote:
      'A baixa automática pela ficha técnica acabou com o "achismo" do estoque. Sei exatamente quanto entrou, quanto foi usado e quanto sumiu.',
    author: 'Dark Kitchen',
    role: 'Operação delivery',
  },
]

export function LandingHowItWorks() {
  return (
    <section id="produto" className="bg-muted/30 py-20 lg:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
            Como a Oniceli funciona
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Três passos e o seu restaurante começa a operar com estoque em tempo real.
          </p>
        </div>

        <ol className="mt-14 grid gap-6 md:grid-cols-3">
          {[
            {
              step: '1',
              title: 'Cadastre insumos e fichas técnicas',
              description:
                'Importe seu estoque e monte a receita de cada prato e bebida. A Oniceli já sabe o que cada pedido consome.',
            },
            {
              step: '2',
              title: 'Venda pelo salão, bar ou cardápio digital',
              description:
                'Cada pedido baixa o estoque automaticamente e alimenta a curva ABC e a IA de consumo.',
            },
            {
              step: '3',
              title: 'Receba a recompra na hora certa',
              description:
                'A IA sugere quanto comprar por fornecedor e o pedido de compra sai pronto em um clique.',
            },
          ].map((item) => (
            <li
              key={item.step}
              className="relative rounded-2xl border border-border/60 bg-card p-6 shadow-sm"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-600 text-sm font-extrabold text-white">
                {item.step}
              </span>
              <h3 className="mt-4 text-base font-bold text-foreground">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {item.description}
              </p>
            </li>
          ))}
        </ol>

        {/* Prova do produto */}
        <div className="mt-16 grid gap-6 lg:grid-cols-3">
          {metrics.map((m) => (
            <div
              key={m.label}
              className="rounded-2xl border border-emerald-200/70 bg-emerald-50/60 p-6 text-center dark:border-emerald-900 dark:bg-emerald-950/40"
            >
              <p className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400">
                {m.value}
              </p>
              <p className="mt-1 text-sm font-medium text-muted-foreground">{m.label}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 grid gap-6 md:grid-cols-2">
          {quotes.map((q) => (
            <figure
              key={q.author}
              className="rounded-2xl border border-border/60 bg-card p-6 shadow-sm"
            >
              <Quote className="h-6 w-6 text-emerald-600" aria-hidden />
              <blockquote className="mt-3 text-sm leading-relaxed text-foreground">
                “{q.quote}”
              </blockquote>
              <figcaption className="mt-4 flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-foreground">{q.author}</p>
                  <p className="text-xs text-muted-foreground">{q.role}</p>
                </div>
                <div className="flex gap-0.5" aria-label="Avaliação: 5 de 5 estrelas">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className="h-3.5 w-3.5 fill-amber-400 text-amber-400"
                      aria-hidden
                    />
                  ))}
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  )
}
