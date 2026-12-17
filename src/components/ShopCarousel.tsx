import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { buildWhatsappUrl } from '../lib/validation';

type IllustrationKind = 'comedouros' | 'higiene' | 'transporte' | 'farmacia';

interface ShopItem {
  id: string;
  num: string;
  category: string;
  title: string;
  description: string;
  imageSrc?: string;
  imageAlt: string;
  illustration?: IllustrationKind;
}

const SHOP_ITEMS: readonly ShopItem[] = [
  {
    id: 'racao-natural',
    num: '01',
    category: 'Alimentação',
    title: 'Rações selecionadas',
    description: 'Linhas para cães e gatos em diferentes fases de vida e necessidades nutricionais.',
    imageSrc: '/src/assets/images/loja_racao_natural_1797518244775.jpg',
    imageAlt: 'Ração natural para pets em tigela de cerâmica fosca ao lado de embalagem kraft',
  },
  {
    id: 'petiscos-naturais',
    num: '02',
    category: 'Alimentação',
    title: 'Petiscos e biscoitos',
    description: 'Opções leves e saborosas para recompensas no dia a dia e reforço positivo.',
    imageSrc: '/src/assets/images/loja_petiscos_saudaveis_1797518245784.jpg',
    imageAlt: 'Petiscos naturais para pets em pote de vidro com tampa de madeira',
  },
  {
    id: 'coleiras-guias',
    num: '03',
    category: 'Passeio',
    title: 'Coleiras e guias',
    description: 'Acessórios resistentes e confortáveis para caminhadas seguras pelo Vale do Capão.',
    imageSrc: '/src/assets/images/loja_coleira_couro_1797518244961.jpg',
    imageAlt: 'Coleira de couro caramelo e guia trançada de algodão com fecho metálico',
  },
  {
    id: 'banho-cuidado',
    num: '04',
    category: 'Cuidado com a pelagem',
    title: 'Shampoos e escovas',
    description: 'Produtos suaves para pele sensível, hidratação e escovação em casa.',
    imageSrc: '/src/assets/images/loja_shampoo_botanico_1797518247511.jpg',
    imageAlt: 'Frascos âmbar de shampoo pet ao lado de escova de madeira e toalha de algodão',
  },
  {
    id: 'camas-descanso',
    num: '05',
    category: 'Conforto',
    title: 'Camas e almofadas',
    description: 'Tecidos macios e respiráveis pensados para um descanso tranquilo em casa.',
    imageSrc: '/src/assets/images/loja_cama_linho_1797518248013.jpg',
    imageAlt: 'Cama redonda minimalista em linho natural para cães e gatos sobre piso de madeira',
  },
  {
    id: 'brinquedos-enriquecimento',
    num: '06',
    category: 'Bem-estar',
    title: 'Brinquedos de enriquecimento',
    description: 'Cordas, bolinhas e mordedores para estimular energia e diversão saudável.',
    imageSrc: '/src/assets/images/loja_brinquedos_naturais_1797518247588.jpg',
    imageAlt: 'Brinquedos naturais para cães: corda trançada, bolinha fosca e osso de tecido',
  },
  {
    id: 'comedouros-bebedouros',
    num: '07',
    category: 'Alimentação',
    title: 'Comedouros e bebedouros',
    description: 'Tigelas estáveis e fáceis de higienizar para água fresca e refeições organizadas.',
    imageAlt: 'Ilustração editorial de comedouro e bebedouro minimalista para pets',
    illustration: 'comedouros',
  },
  {
    id: 'higiene-diaria',
    num: '08',
    category: 'Higiene',
    title: 'Higiene oral e diária',
    description: 'Itens para limpeza de patinhas, ouvidos, dentes e cuidados preventivos de rotina.',
    imageAlt: 'Ilustração editorial de kit de higiene diária para cães e gatos',
    illustration: 'higiene',
  },
  {
    id: 'transporte-peitorais',
    num: '09',
    category: 'Passeio e viagem',
    title: 'Peitorais e caixas de transporte',
    description: 'Segurança e conforto no trajeto até a clínica ou em passeios mais longos.',
    imageAlt: 'Ilustração editorial de caixa de transporte e peitoral para pets',
    illustration: 'transporte',
  },
  {
    id: 'farmacia-suplementos',
    num: '10',
    category: 'Saúde · Orientação veterinária',
    title: 'Farmácia e suplementos',
    description: 'Antiparasitários, vitaminas e itens de apoio recomendados durante o atendimento.',
    imageAlt: 'Ilustração editorial de linha veterinária de farmácia e suplementos',
    illustration: 'farmacia',
  },
];

function EditorialItemVisual({ kind, label }: { kind: IllustrationKind; label: string }) {
  return (
    <div
      role="img"
      aria-label={label}
      className="w-full h-full bg-gradient-to-br from-[#efe8d8] via-[#e7dec9] to-[#dcd0b6] flex flex-col items-center justify-center p-8 relative overflow-hidden"
    >
      <div
        aria-hidden="true"
        className="absolute inset-4 border border-[#c9a45c]/45 pointer-events-none"
      />
      {kind === 'comedouros' && (
        <svg viewBox="0 0 180 120" className="w-36 h-24 text-[#1d2b1f]" fill="none" aria-hidden="true">
          <ellipse cx="90" cy="48" rx="54" ry="14" stroke="currentColor" strokeWidth="1.6" />
          <path
            d="M36 48 L44 82 C44 90 65 96 90 96 C115 96 136 90 136 82 L144 48"
            stroke="currentColor"
            strokeWidth="1.6"
          />
          <ellipse cx="90" cy="48" rx="40" ry="8" stroke="#8a6d2f" strokeWidth="1.2" strokeDasharray="3 3" />
          <path d="M72 30 C76 22 82 22 86 30" stroke="#8a6d2f" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M94 27 C98 19 104 19 108 27" stroke="#8a6d2f" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      )}
      {kind === 'higiene' && (
        <svg viewBox="0 0 180 120" className="w-36 h-24 text-[#1d2b1f]" fill="none" aria-hidden="true">
          <rect x="44" y="34" width="38" height="62" rx="6" stroke="currentColor" strokeWidth="1.6" />
          <path d="M55 34 V24 H71 V34" stroke="currentColor" strokeWidth="1.6" />
          <rect x="52" y="50" width="22" height="28" stroke="#8a6d2f" strokeWidth="1.2" />
          <path
            d="M110 88 L136 32"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path d="M126 30 L142 38" stroke="#8a6d2f" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M122 38 L138 46" stroke="#8a6d2f" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="105" cy="90" r="6" stroke="#8a6d2f" strokeWidth="1.4" />
        </svg>
      )}
      {kind === 'transporte' && (
        <svg viewBox="0 0 180 120" className="w-36 h-24 text-[#1d2b1f]" fill="none" aria-hidden="true">
          <rect x="34" y="38" width="112" height="58" rx="8" stroke="currentColor" strokeWidth="1.6" />
          <path d="M68 38 V26 C68 22 72 20 76 20 H104 C108 20 112 22 112 26 V38" stroke="currentColor" strokeWidth="1.6" />
          <line x1="34" y1="64" x2="146" y2="64" stroke="#8a6d2f" strokeWidth="1.3" />
          <rect x="50" y="47" width="16" height="10" rx="2" stroke="currentColor" strokeWidth="1.3" />
          <rect x="74" y="47" width="16" height="10" rx="2" stroke="currentColor" strokeWidth="1.3" />
          <rect x="98" y="47" width="16" height="10" rx="2" stroke="currentColor" strokeWidth="1.3" />
          <circle cx="128" cy="52" r="4" stroke="#8a6d2f" strokeWidth="1.4" />
        </svg>
      )}
      {kind === 'farmacia' && (
        <svg viewBox="0 0 180 120" className="w-36 h-24 text-[#1d2b1f]" fill="none" aria-hidden="true">
          <rect x="52" y="36" width="44" height="58" rx="5" stroke="currentColor" strokeWidth="1.6" />
          <rect x="59" y="24" width="30" height="12" rx="2" stroke="currentColor" strokeWidth="1.6" />
          <path d="M74 54 V74 M64 64 H84" stroke="#8a6d2f" strokeWidth="2" strokeLinecap="round" />
          <ellipse cx="122" cy="76" rx="16" ry="9" transform="rotate(-28 122 76)" stroke="currentColor" strokeWidth="1.6" />
          <line x1="115" y1="69" x2="129" y2="83" stroke="#8a6d2f" strokeWidth="1.4" />
        </svg>
      )}
      <span className="mt-3 text-[11px] tracking-[0.2em] uppercase text-[#6e5725] font-semibold">
        Curadoria Vet do Vale
      </span>
    </div>
  );
}

export function ShopCarousel() {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;

    const handleScroll = () => {
      const firstCard = el.firstElementChild as HTMLElement | null;
      if (!firstCard) return;
      const step = firstCard.offsetWidth + 24;
      if (step <= 0) return;
      const idx = Math.round(el.scrollLeft / step);
      setActiveIndex(Math.max(0, Math.min(SHOP_ITEMS.length - 1, idx)));
    };

    el.addEventListener('scroll', handleScroll, { passive: true });
    return () => el.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToIndex = (index: number) => {
    const el = trackRef.current;
    if (!el) return;
    const bounded = (index + SHOP_ITEMS.length) % SHOP_ITEMS.length;
    const targetCard = el.children[bounded] as HTMLElement | undefined;
    if (targetCard) {
      el.scrollTo({
        left: targetCard.offsetLeft,
        behavior: 'smooth',
      });
    }
    setActiveIndex(bounded);
  };

  return (
    <section id="lojinha" className="py-20 lg:py-28 bg-[#fbf8f2] border-b border-[#dfd6c3]">
      <div className="max-w-[1120px] mx-auto px-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <p className="text-xs tracking-[0.22em] text-[#8a6d2f] font-semibold">Lojinha</p>
            <h2 className="font-editorial text-4xl sm:text-5xl text-[#1d2b1f] mt-3 leading-[1.08]">
              Tudo o que seu pet precisa, <em className="italic text-[#8a6d2f]">no mesmo lugar.</em>
            </h2>
            <p className="text-sm sm:text-base text-[#495246] mt-3 leading-relaxed">
              Conheça os itens da nossa lojinha no Vale do Capão e consulte disponibilidade ou
              valores diretamente pelo WhatsApp.
            </p>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="text-sm text-[#576054] tabular-nums" aria-live="polite">
              {String(activeIndex + 1).padStart(2, '0')} / {String(SHOP_ITEMS.length).padStart(2, '0')}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => scrollToIndex(activeIndex - 1)}
                aria-label="Item anterior da lojinha"
                className="w-11 h-11 rounded-full border border-[#c7bba0] text-[#1d2b1f] flex items-center justify-center hover:bg-[#1d2b1f] hover:text-[#f6f1e7] hover:border-[#1d2b1f] transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => scrollToIndex(activeIndex + 1)}
                aria-label="Próximo item da lojinha"
                className="w-11 h-11 rounded-full border border-[#c7bba0] text-[#1d2b1f] flex items-center justify-center hover:bg-[#1d2b1f] hover:text-[#f6f1e7] hover:border-[#1d2b1f] transition-colors cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Horizontal Snap Carousel of 10 Items */}
        <div
          ref={trackRef}
          role="region"
          aria-label="Carrossel de itens da lojinha"
          className="flex gap-6 overflow-x-auto snap-x snap-mandatory pb-4 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {SHOP_ITEMS.map((item) => {
            const showPhoto = Boolean(item.imageSrc && !failedImages[item.id]);
            const inquiryUrl = buildWhatsappUrl(
              `Olá! Vim pela lojinha da Clínica Vet do Vale e gostaria de consultar disponibilidade e valores de: ${item.title}.`
            );

            return (
              <article
                key={item.id}
                className="snap-start shrink-0 w-[82vw] sm:w-[340px] lg:w-[356px] bg-white border border-[#e0d7c3] flex flex-col justify-between overflow-hidden"
              >
                <div>
                  <div className="aspect-[4/3] w-full overflow-hidden bg-[#efe8d8] border-b border-[#ece5d5]">
                    {showPhoto ? (
                      <img
                        src={item.imageSrc}
                        alt={item.imageAlt}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({
                            ...prev,
                            [item.id]: true,
                          }))
                        }
                        className="w-full h-full object-cover transition-transform duration-300 hover:scale-[1.03]"
                      />
                    ) : (
                      <EditorialItemVisual
                        kind={item.illustration ?? 'comedouros'}
                        label={item.imageAlt}
                      />
                    )}
                  </div>

                  <div className="p-6">
                    <div className="flex items-center gap-2 text-xs text-[#697265]">
                      <span className="text-[#8a6d2f] font-semibold tabular-nums">{item.num}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.category}</span>
                    </div>

                    <h3 className="font-editorial text-2xl sm:text-[1.75rem] text-[#1d2b1f] mt-2 leading-tight">
                      {item.title}
                    </h3>

                    <p className="text-sm text-[#495246] mt-2.5 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </div>

                <div className="px-6 pb-6 pt-2">
                  <a
                    href={inquiryUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#8a6d2f] hover:text-[#1d2b1f] transition-colors whitespace-nowrap"
                  >
                    <span>Consultar no WhatsApp</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>

        {/* 10-item Index Navigation */}
        <div
          className="mt-6 flex flex-wrap items-center justify-center gap-1.5"
          role="tablist"
          aria-label="Selecionar item da lojinha"
        >
          {SHOP_ITEMS.map((item, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={`Ir para item ${item.num}: ${item.title}`}
                onClick={() => scrollToIndex(idx)}
                className={`min-w-[38px] h-9 px-2 text-xs tabular-nums border transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#1d2b1f] border-[#1d2b1f] text-[#f6f1e7] font-semibold'
                    : 'bg-white border-[#dfd6c3] text-[#576054] hover:border-[#8a6d2f] hover:text-[#1d2b1f]'
                }`}
              >
                {item.num}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
