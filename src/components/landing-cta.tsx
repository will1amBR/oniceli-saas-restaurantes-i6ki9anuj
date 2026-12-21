import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function LandingCTA() {
  return (
    <section className="bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-800 py-20 lg:py-24">
      <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
        <h2 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
          Pronto para colocar seu restaurante no piloto automático?
        </h2>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-emerald-50/90">
          Crie sua conta agora e veja a baixa de estoque e a IA de recompra funcionando já no
          primeiro dia. Ou fale com nosso time e monte o plano ideal para a sua operação.
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Button size="lg" asChild className="bg-white text-emerald-700 hover:bg-emerald-50">
            <a href="#planos">
              Começar agora
              <ArrowRight className="ml-1.5 h-4 w-4" aria-hidden />
            </a>
          </Button>
          <Button
            size="lg"
            variant="outline"
            asChild
            className="border-white/40 bg-transparent text-white hover:bg-white/10 hover:text-white"
          >
            <a
              href="https://wa.me/5500000000000?text=Ol%C3%A1!%20Quero%20falar%20com%20vendas%20sobre%20o%20Oniceli"
              target="_blank"
              rel="noreferrer"
            >
              Falar com vendas
            </a>
          </Button>
        </div>
        <p className="mt-6 text-xs text-emerald-100/80">
          Sem cartão de crédito · Sem fidelidade · Suporte em português
        </p>
      </div>
    </section>
  )
}
