import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface GallerySlide {
  src: string;
  alt: string;
  caption: string;
}

const SLIDES: readonly GallerySlide[] = [
  {
    src: '/imagens/capa.jpg',
    alt: 'Labrador correndo atrás da bolinha na praça do Vale do Capão',
    caption: 'Movimento e bem-estar ao ar livre no Vale do Capão.',
  },
  {
    src: '/src/assets/images/galeria_gato_varanda_1797519151076.jpg',
    alt: 'Gato amarelo descansando em varanda de madeira com vista para as montanhas do vale',
    caption: 'Tranquilidade felina com vista para as montanhas do Vale do Capão.',
  },
  {
    src: '/imagens/hero.jpg',
    alt: 'Tutora e labrador na praça com vista das montanhas do Vale do Capão',
    caption: 'Cuidado próximo de quem faz parte da rotina do vale.',
  },
  {
    src: '/src/assets/images/galeria_gato_colo_1797519152431.jpg',
    alt: 'Tutora sorrindo com gata tricolor no colo em jardim florido no vale',
    caption: 'Vínculo e carinho no cuidado diário com os felinos.',
  },
  {
    src: '/imagens/beneficios.jpg',
    alt: 'Labrador saudável trazendo a bolinha de volta para a tutora',
    caption: 'Atendimento com calma para manter o ritmo de quem você ama.',
  },
  {
    src: '/src/assets/images/galeria_gato_gramado_1797519154474.jpg',
    alt: 'Gato cinza e branco atento no gramado cercado por flores e montanhas',
    caption: 'Saúde em dia para explorar o jardim com segurança.',
  },
  {
    src: '/imagens/detalhe.jpg',
    alt: 'Tutora recebendo a bolinha da boca do labrador com carinho',
    caption: 'Atenção aos detalhes em cada visita à clínica.',
  },
  {
    src: '/src/assets/images/galeria_gato_cuidado_1797519155144.jpg',
    alt: 'Gato creme tranquilo recebendo carinho durante atendimento em sala iluminada',
    caption: 'Manejo acolhedor e sem pressa também para os gatos.',
  },
];

export function GalleryCarousel() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [failedImages, setFailedImages] = useState<Record<number, boolean>>({});

  const goTo = (index: number) => {
    setActiveIndex((index + SLIDES.length) % SLIDES.length);
  };

  const current = SLIDES[activeIndex];

  return (
    <section id="galeria" className="py-20 lg:py-28 bg-[#f6f1e7]">
      <div className="max-w-[1120px] mx-auto px-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-10">
          <div>
            <p className="text-xs tracking-[0.22em] text-[#8a6d2f] font-semibold">Galeria</p>
            <h2 className="font-editorial text-4xl sm:text-5xl text-[#1d2b1f] mt-3 leading-[1.08]">
              Por dentro <em className="italic text-[#8a6d2f]">do vale.</em>
            </h2>
          </div>

          <div className="flex items-center gap-4">
            <span className="text-sm text-[#576054] tabular-nums" aria-live="polite">
              {String(activeIndex + 1).padStart(2, '0')} / {String(SLIDES.length).padStart(2, '0')}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => goTo(activeIndex - 1)}
                aria-label="Foto anterior"
                className="w-11 h-11 rounded-full border border-[#c7bba0] text-[#1d2b1f] flex items-center justify-center hover:bg-[#1d2b1f] hover:text-[#f6f1e7] hover:border-[#1d2b1f] transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => goTo(activeIndex + 1)}
                aria-label="Próxima foto"
                className="w-11 h-11 rounded-full border border-[#c7bba0] text-[#1d2b1f] flex items-center justify-center hover:bg-[#1d2b1f] hover:text-[#f6f1e7] hover:border-[#1d2b1f] transition-colors cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        <figure className="overflow-hidden border border-[#dfd6c3] bg-[#1d2b1f]">
          <div className="relative aspect-[16/9] max-h-[560px] w-full overflow-hidden">
            {failedImages[activeIndex] ? (
              <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#1d2b1f] to-[#2c3f2e] text-[#f6f1e7] p-8 text-center">
                <p className="font-editorial text-2xl">{current.alt}</p>
              </div>
            ) : (
              <img
                src={current.src}
                alt={current.alt}
                referrerPolicy="no-referrer"
                onError={() =>
                  setFailedImages((prev) => ({
                    ...prev,
                    [activeIndex]: true,
                  }))
                }
                className="w-full h-full object-cover transition-opacity duration-300"
              />
            )}
          </div>
          <figcaption className="px-5 py-3.5 bg-white border-t border-[#dfd6c3] text-sm text-[#495246]">
            {current.caption}
          </figcaption>
        </figure>

        <div
          className="grid grid-cols-4 sm:grid-cols-8 gap-2.5 sm:gap-3 mt-4"
          role="tablist"
          aria-label="Miniaturas da galeria"
        >
          {SLIDES.map((slide, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={slide.src}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={`Ver foto ${idx + 1}: ${slide.alt}`}
                onClick={() => goTo(idx)}
                className={`relative aspect-[16/10] overflow-hidden border transition-all cursor-pointer ${
                  isActive
                    ? 'border-[#8a6d2f] ring-2 ring-[#c9a45c] opacity-100'
                    : 'border-[#dfd6c3] opacity-60 hover:opacity-90'
                }`}
              >
                <img
                  src={slide.src}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
