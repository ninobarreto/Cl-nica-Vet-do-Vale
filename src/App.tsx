import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Instagram,
  Lock,
  Menu,
  MessageCircle,
  Pause,
  Play,
  X,
} from 'lucide-react';
import { AdminModal } from './components/AdminModal';
import { BookingSection } from './components/BookingSection';
import { GalleryCarousel } from './components/GalleryCarousel';
import { LeadPopup } from './components/LeadPopup';
import { PrivacyPolicyModal } from './components/PrivacyPolicyModal';
import { ShopCarousel } from './components/ShopCarousel';
import { fetchServiceDurations } from './lib/firebase';
import {
  buildWhatsappUrl,
  CLINIC_INSTAGRAM_HANDLE,
  CLINIC_INSTAGRAM_URL,
  CLINIC_WHATSAPP_DISPLAY,
  DEFAULT_SERVICE_DURATIONS,
  type AppointmentSource,
  type ServiceDurations,
  type ServiceName,
} from './lib/validation';

const HERO_VIDEO_SRC = '/assets/aistudio/hero_2759dcdf.mp4';
const WHATSAPP_MAIN_URL = buildWhatsappUrl(
  'Olá! Vim pela página da Clínica Vet do Vale e quero mais informações para o meu pet.'
);

interface ServiceCardSpec {
  num: string;
  name: ServiceName;
  bullets: readonly string[];
  actionLabel: string;
}

const SERVICE_CARDS: readonly ServiceCardSpec[] = [
  {
    num: '01',
    name: 'Cardiologista',
    bullets: [
      'Atendimento com agendamento prévio',
      'Avaliação cardiológica e acompanhamento',
      'Tudo explicado com clareza para o tutor',
    ],
    actionLabel: 'Agendar cardiologista',
  },
  {
    num: '02',
    name: 'Dermatologista',
    bullets: [
      'Atendimento com agendamento prévio',
      'Cuidado especializado para pele e pelagem',
      'Horário marcado, sem espera',
    ],
    actionLabel: 'Agendar dermatologista',
  },
  {
    num: '03',
    name: 'Ortopedista',
    bullets: [
      'Atendimento com agendamento prévio',
      'Avaliação ortopédica e cuidado com a mobilidade',
      'Acompanhamento próximo em cada etapa',
    ],
    actionLabel: 'Agendar ortopedista',
  },
  {
    num: '04',
    name: 'Oftalmologista',
    bullets: [
      'Atendimento com agendamento prévio',
      'Avaliação e cuidado com a saúde ocular',
      'Horário reservado com calma no Vale do Capão',
    ],
    actionLabel: 'Agendar oftalmologista',
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    num: '01',
    title: 'Escolha ou chame no WhatsApp',
    body: 'Selecione o serviço e um horário livre na agenda aqui na página ou conte direto pelo WhatsApp o que seu pet precisa.',
  },
  {
    num: '02',
    title: 'A gente confirma tudo',
    body: 'Seu horário fica bloqueado para evitar conflitos e nossa equipe confirma preparo e orientações antes da visita.',
  },
  {
    num: '03',
    title: 'Você traz seu pet',
    body: 'Chega sem fila, no horário combinado, e volta para casa com todas as orientações explicadas.',
  },
] as const;

export default function App() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [videoPaused, setVideoPaused] = useState(false);

  const [durations, setDurations] = useState<ServiceDurations>(DEFAULT_SERVICE_DURATIONS);
  const [selectedService, setSelectedService] = useState<ServiceName>('Cardiologista');
  const [bookingSource, setBookingSource] = useState<AppointmentSource>('formulario-agendamento');

  const [popupOpen, setPopupOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);

  const heroVideoRef = useRef<HTMLVideoElement | null>(null);
  const parallaxBandRef = useRef<HTMLImageElement | null>(null);

  // Load customizable service durations from Firestore
  useEffect(() => {
    void fetchServiceDurations()
      .then((loaded) => setDurations(loaded))
      .catch(() => {
        // Fallback to default editable durations
      });
  }, []);

  // Scroll listener for top bar transition + subtle compositor-only parallax (respects reduced motion)
  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;

    const updateOnScroll = () => {
      rafId = 0;
      setScrolled(window.scrollY > 40);

      if (prefersReducedMotion) return;

      const applyParallax = (el: HTMLElement | null) => {
        if (!el || !el.parentElement) return;
        const rect = el.parentElement.getBoundingClientRect();
        const offset = (rect.top + rect.height / 2 - window.innerHeight / 2) * -0.07;
        const clamped = Math.max(-72, Math.min(72, offset));
        el.style.transform = `translate3d(0, ${clamped.toFixed(1)}px, 0)`;
      };

      applyParallax(heroVideoRef.current);
      applyParallax(parallaxBandRef.current);
    };

    const handleScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateOnScroll);
      }
    };

    updateOnScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  // Lead pop-up after 18s dwell (never on first arrival, once per session)
  useEffect(() => {
    try {
      if (sessionStorage.getItem('vet_vale_popup_seen') === '1') return;
    } catch {
      // Ignore storage access restrictions
    }

    const timer = window.setTimeout(() => {
      setPopupOpen((alreadyOpen) => {
        if (alreadyOpen || privacyOpen || adminOpen) return alreadyOpen;
        try {
          sessionStorage.setItem('vet_vale_popup_seen', '1');
        } catch {
          // Ignore storage access restrictions
        }
        return true;
      });
    }, 18000);

    return () => window.clearTimeout(timer);
  }, [privacyOpen, adminOpen]);

  const toggleHeroVideo = () => {
    const vid = heroVideoRef.current;
    if (!vid) return;
    if (vid.paused) {
      void vid.play();
      setVideoPaused(false);
    } else {
      vid.pause();
      setVideoPaused(true);
    }
  };

  const jumpToBooking = (service?: ServiceName, source: AppointmentSource = 'servico-card') => {
    if (service) setSelectedService(service);
    setBookingSource(source);
    setMobileMenuOpen(false);
    const el = document.getElementById('agendar');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen bg-[#f6f1e7] text-[#1f261d]">
      {/* Fixed Top Navigation — Strict 3-Zone Contract */}
      <header
        className={`fixed inset-x-0 top-0 z-30 transition-colors duration-200 ${
          scrolled
            ? 'bg-[#1d2b1f]/95 backdrop-blur-md border-b border-white/10'
            : 'bg-gradient-to-b from-[#080e09]/75 to-transparent'
        }`}
      >
        <div className="max-w-[1120px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#inicio"
            className="font-editorial text-xl sm:text-2xl text-white tracking-tight whitespace-nowrap shrink-0"
          >
            Clínica Vet do Vale
          </a>

          {/* Zone 2: 5 Concise Single-Line Anchor Links */}
          <nav
            aria-label="Navegação principal"
            className="hidden md:flex items-center gap-7 text-sm text-white/90"
          >
            <a
              href="#sobre"
              className="hover:text-[#c9a45c] transition-colors whitespace-nowrap shrink-0"
            >
              Sobre
            </a>
            <a
              href="#servicos"
              className="hover:text-[#c9a45c] transition-colors whitespace-nowrap shrink-0"
            >
              Serviços
            </a>
            <a
              href="#galeria"
              className="hover:text-[#c9a45c] transition-colors whitespace-nowrap shrink-0"
            >
              Galeria
            </a>
            <a
              href="#agendar"
              className="hover:text-[#c9a45c] transition-colors whitespace-nowrap shrink-0"
            >
              Agendar
            </a>
            <a
              href="#contato"
              className="hover:text-[#c9a45c] transition-colors whitespace-nowrap shrink-0"
            >
              Contato
            </a>
          </nav>

          {/* Zone 3: Single Primary Action (Desktop) / Menu Toggle (Mobile) */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => jumpToBooking(undefined, 'hero-agendar')}
              className="hidden md:inline-flex items-center justify-center bg-[#25d366] text-[#062b16] text-xs font-bold px-5 py-2.5 rounded-full hover:bg-[#1ebe5b] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Agendar horário
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden w-11 h-11 flex items-center justify-center text-white cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Anchor Drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Menu mobile"
            className="md:hidden bg-[#1d2b1f] border-t border-white/10 px-6 py-5 space-y-3 text-white"
          >
            {[
              { href: '#sobre', label: 'Sobre' },
              { href: '#servicos', label: 'Serviços' },
              { href: '#galeria', label: 'Galeria' },
              { href: '#agendar', label: 'Agendar' },
              { href: '#contato', label: 'Contato' },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="block py-2 text-base text-white/90 hover:text-[#c9a45c]"
              >
                {item.label}
              </a>
            ))}
            <button
              type="button"
              onClick={() => jumpToBooking(undefined, 'hero-agendar')}
              className="w-full mt-2 bg-[#25d366] text-[#062b16] font-bold text-sm py-3.5 px-5 rounded-full cursor-pointer"
            >
              Agendar horário
            </button>
          </nav>
        )}
      </header>

      <main id="inicio">
        {/* Hero with Parallax Video */}
        <section className="relative min-h-[100svh] flex items-end overflow-hidden bg-[#1d2b1f]">
          <video
            ref={heroVideoRef}
            src={HERO_VIDEO_SRC}
            poster="/imagens/capa.jpg"
            autoPlay
            muted
            loop
            playsInline
            className="absolute -top-[12%] inset-x-0 w-full h-[124%] object-cover will-change-transform"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#080e09]/85 via-[#080e09]/30 to-[#080e09]/20"
          />

          <div className="relative z-10 w-full max-w-[1120px] mx-auto px-6 pt-28 pb-16 sm:pb-20 text-white">
            <p className="text-xs tracking-[0.22em] text-[#c9a45c] font-semibold">
              Vale do Capão · Bahia
            </p>
            <h1 className="font-editorial text-5xl sm:text-6xl lg:text-[4.85rem] font-normal leading-[1.03] max-w-[13ch] mt-4 mb-5">
              Seu melhor amigo merece cuidado de{' '}
              <em className="italic text-[#c9a45c]">verdade.</em>
            </h1>
            <p className="text-base sm:text-lg text-white/90 max-w-xl leading-relaxed mb-8">
              Especialidades com agendamento — Cardiologista, Dermatologista, Ortopedista e
              Oftalmologista — e castração com carinho perto de você no Vale do Capão.
            </p>

            <div className="flex flex-wrap items-center gap-3.5">
              <a
                href={WHATSAPP_MAIN_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center bg-[#25d366] text-[#062b16] font-bold text-sm px-7 py-4 rounded-full hover:bg-[#1ebe5b] transition-colors whitespace-nowrap"
              >
                Falar no WhatsApp
              </a>
              <button
                type="button"
                onClick={() => jumpToBooking(undefined, 'hero-agendar')}
                className="inline-flex items-center justify-center bg-transparent text-white border border-white/75 font-semibold text-sm px-7 py-4 rounded-full hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
              >
                Agendar horário
              </button>
            </div>
          </div>

          {/* Subtle accessibility control to pause/play hero video */}
          <button
            type="button"
            onClick={toggleHeroVideo}
            aria-label={videoPaused ? 'Reproduzir vídeo de fundo' : 'Pausar vídeo de fundo'}
            className="absolute right-6 bottom-6 z-10 w-10 h-10 rounded-full bg-[#080e09]/45 text-white/90 border border-white/25 flex items-center justify-center hover:bg-[#080e09]/70 transition-colors cursor-pointer"
          >
            {videoPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
          </button>
        </section>

        {/* Operating Hours Strip */}
        <div className="bg-[#1d2b1f] text-[#f6f1e7] py-4 px-6 border-t border-white/10">
          <div className="max-w-[1120px] mx-auto flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs sm:text-sm tracking-[0.01em] text-center">
            <span>Segunda a sexta das 7h às 17h</span>
            <span aria-hidden="true" className="text-[#c9a45c]">
              ·
            </span>
            <span>Sábado das 7h às 15h</span>
            <span aria-hidden="true" className="text-[#c9a45c]">
              ·
            </span>
            <a
              href={WHATSAPP_MAIN_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#c9a45c] hover:underline tabular-nums font-medium"
            >
              WhatsApp {CLINIC_WHATSAPP_DISPLAY}
            </a>
            <span aria-hidden="true" className="text-[#c9a45c]">
              ·
            </span>
            <a
              href={CLINIC_INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[#f6f1e7] hover:text-[#c9a45c] transition-colors font-medium"
            >
              <Instagram className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{CLINIC_INSTAGRAM_HANDLE}</span>
            </a>
          </div>
        </div>

        {/* Sobre (#sobre) */}
        <section id="sobre" className="py-20 lg:py-28">
          <div className="max-w-[1120px] mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs tracking-[0.22em] text-[#8a6d2f] font-semibold">
                Nossa essência
              </p>
              <h2 className="font-editorial text-4xl sm:text-5xl text-[#1d2b1f] mt-3 mb-6 leading-[1.08]">
                Cuidado que nasce <em className="italic text-[#8a6d2f]">do lugar.</em>
              </h2>
              <p className="text-base text-[#394137] leading-relaxed">
                Com 16 anos de experiência no mercado, dispomos dos melhores veterinários da Bahia,
                cada um atuando em sua área e disposto a colaborar com a qualidade do atendimento na
                Clínica Vet do Vale.
              </p>
              <p className="text-sm text-[#576054] mt-5 leading-relaxed">
                Atendemos com horário marcado para reduzir a espera e tornar cada visita mais leve
                para o seu companheiro.
              </p>
            </div>

            <div className="lg:col-span-6 overflow-hidden border border-[#dfd6c3] bg-[#1d2b1f] min-h-[320px]">
              <img
                src="/imagens/hero.jpg"
                alt="Tutora e labrador na praça com vista do Vale do Capão"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </section>

        {/* Full-Width Parallax Image Band */}
        <section
          aria-label="Por que escolher a Clínica Vet do Vale"
          className="relative min-h-[58vh] flex items-center overflow-hidden bg-[#1d2b1f] text-white"
        >
          <img
            ref={parallaxBandRef}
            src="/imagens/beneficios.jpg"
            alt="Labrador saudável correndo de volta com a bolinha"
            referrerPolicy="no-referrer"
            className="absolute -top-[14%] inset-x-0 w-full h-[128%] object-cover will-change-transform"
          />
          <div aria-hidden="true" className="absolute inset-0 bg-[#0a120b]/55" />
          <div className="relative z-10 max-w-[1120px] mx-auto px-6 py-20 w-full">
            <p className="text-xs tracking-[0.22em] text-[#c9a45c] font-semibold">
              Por que chamar a gente
            </p>
            <h2 className="font-editorial text-4xl sm:text-5xl lg:text-6xl leading-[1.06] max-w-2xl mt-3">
              Sem fila, sem estresse,{' '}
              <em className="italic text-[#c9a45c]">sem sair do vale.</em>
            </h2>
          </div>
        </section>

        {/* Problema × Solução */}
        <section className="py-20 lg:py-28">
          <div className="max-w-[1120px] mx-auto px-6 grid grid-cols-1 md:grid-cols-2 gap-10 lg:gap-16 items-start">
            <div className="pb-8 md:pb-0 md:pr-8 border-b md:border-b-0 md:border-r border-[#dfd6c3]">
              <p className="text-xs tracking-[0.22em] text-[#697265] font-semibold">
                O desafio no dia a dia
              </p>
              <h2 className="font-editorial text-3xl sm:text-4xl text-[#1d2b1f] mt-3 mb-4 leading-tight">
                O problema
              </h2>
              <p className="text-base text-[#394137] leading-relaxed">
                Pet precisando de cuidado e o tutor sem saber por onde começar: deslocamento longo,
                espera incerta e dúvida sobre horário livre ou qual serviço agendar.
              </p>
            </div>

            <div>
              <p className="text-xs tracking-[0.22em] text-[#8a6d2f] font-semibold">
                Como resolvemos
              </p>
              <h2 className="font-editorial text-3xl sm:text-4xl text-[#1d2b1f] mt-3 mb-4 leading-tight">
                Com a Vet do Vale
              </h2>
              <p className="text-base text-[#394137] leading-relaxed">
                Você consulta os horários disponíveis aqui na página ou chama no WhatsApp, escolhe a
                especialidade que seu pet precisa e chega com tudo combinado. Cardiologista,
                dermatologista, ortopedista, oftalmologista e castração com horário marcado.
              </p>
            </div>
          </div>
        </section>

        {/* Serviços (#servicos) */}
        <section id="servicos" className="py-20 lg:py-28 bg-[#efe8d8] border-y border-[#dfd6c3]">
          <div className="max-w-[1120px] mx-auto px-6">
            <div className="max-w-2xl mb-12">
              <p className="text-xs tracking-[0.22em] text-[#8a6d2f] font-semibold">
                Com agendamento
              </p>
              <h2 className="font-editorial text-4xl sm:text-5xl text-[#1d2b1f] mt-3 leading-[1.08]">
                Especialidades com <em className="italic text-[#8a6d2f]">horário marcado.</em>
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {SERVICE_CARDS.map((card) => (
                <article
                  key={card.name}
                  className="bg-white border border-[#e0d7c3] p-7 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="tracking-[0.2em] text-[#8a6d2f] font-semibold tabular-nums">
                        {card.num}
                      </span>
                      <span className="text-[#697265] tabular-nums">
                        Com agendamento · {durations[card.name]} min
                      </span>
                    </div>

                    <h3 className="font-editorial text-3xl text-[#1d2b1f] mt-3 mb-4">
                      {card.name}
                    </h3>

                    <ul className="space-y-2.5 text-sm text-[#394137] mb-7">
                      {card.bullets.map((bullet) => (
                        <li key={bullet} className="flex items-start gap-2.5">
                          <span aria-hidden="true" className="text-[#8a6d2f] font-semibold shrink-0">
                            ✓
                          </span>
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => jumpToBooking(card.name, 'servico-card')}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#8a6d2f] hover:text-[#1d2b1f] transition-colors cursor-pointer whitespace-nowrap text-left"
                  >
                    <span>{card.actionLabel}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </article>
              ))}
            </div>

            {/* Observação sobre Castração */}
            <aside
              aria-label="Observação sobre castração"
              className="mt-10 bg-[#1d2b1f] text-[#f6f1e7] border border-[#2c3f2e] p-8 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
            >
              <div className="lg:col-span-8 space-y-3">
                <p className="text-xs tracking-[0.22em] text-[#c9a45c] font-semibold">
                  Observação importante · Castração
                </p>
                <h3 className="font-editorial text-3xl sm:text-4xl text-white leading-tight">
                  🐾 Castrar é um ato de amor e cuidado!❤️
                </h3>
                <p className="text-sm sm:text-base text-[#e4ded0] leading-relaxed">
                  Além de evitar crias indesejadas, a castração contribui para a saúde e o bem-estar
                  do seu pet, ajudando a prevenir doenças e proporcionando mais qualidade de vida.
                </p>
                <p className="font-editorial italic text-xl text-[#c9a45c]">
                  Cuide de quem te ama incondicionalmente!
                </p>
              </div>

              <div className="lg:col-span-4 flex lg:justify-end">
                <button
                  type="button"
                  onClick={() => jumpToBooking('Castração', 'servico-card')}
                  className="inline-flex items-center justify-center gap-2 bg-[#25d366] text-[#062b16] font-bold text-sm px-7 py-4 rounded-full hover:bg-[#1ebe5b] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Agendar castração</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </aside>
          </div>
        </section>

        {/* Lojinha — Carrossel com 10 itens */}
        <ShopCarousel />

        {/* Galeria com Carrossel e Miniaturas */}
        <GalleryCarousel />

        {/* Como Funciona */}
        <section className="pb-20 lg:pb-28 bg-[#f6f1e7]">
          <div className="max-w-[1120px] mx-auto px-6 pt-12 border-t border-[#dfd6c3]">
            <p className="text-xs tracking-[0.22em] text-[#8a6d2f] font-semibold">Como funciona</p>
            <h2 className="font-editorial text-4xl sm:text-5xl text-[#1d2b1f] mt-3 mb-12 leading-[1.08]">
              Três passos, <em className="italic text-[#8a6d2f]">sem complicação.</em>
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
              {HOW_IT_WORKS_STEPS.map((step) => (
                <div key={step.num} className="space-y-3">
                  <p className="font-editorial text-5xl text-[#c9a45c] leading-none tabular-nums">
                    {step.num}
                  </p>
                  <h3 className="font-editorial text-2xl text-[#1d2b1f]">{step.title}</h3>
                  <p className="text-sm text-[#495246] leading-relaxed">{step.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Agendamento Online com Banco e Bloqueio de Horário Ocupado */}
        <BookingSection
          selectedService={selectedService}
          bookingSource={bookingSource}
          durations={durations}
          onSelectService={setSelectedService}
          onOpenPrivacy={() => setPrivacyOpen(true)}
        />

        {/* Perguntas Frequentes (FAQ) */}
        <section className="py-20 lg:py-28 bg-[#f6f1e7]">
          <div className="max-w-[1120px] mx-auto px-6">
            <p className="text-xs tracking-[0.22em] text-[#8a6d2f] font-semibold">
              Perguntas frequentes
            </p>
            <h2 className="font-editorial text-4xl sm:text-5xl text-[#1d2b1f] mt-3 mb-10 leading-[1.08]">
              Antes de <em className="italic text-[#8a6d2f]">vir.</em>
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
              <div className="space-y-4">
                <details className="group bg-white border border-[#e0d7c3] p-5">
                  <summary className="flex items-center justify-between gap-4 cursor-pointer font-editorial text-xl text-[#1d2b1f] list-none">
                    <span>Quais são os horários de atendimento?</span>
                    <ChevronDown className="w-4 h-4 text-[#8a6d2f] shrink-0 transition-transform group-open:rotate-180" />
                  </summary>
                  <p className="mt-3 text-sm text-[#495246] leading-relaxed">
                    Atendemos de segunda a sexta das 7h às 17h e aos sábados das 7h às 15h. Aos
                    domingos a clínica permanece fechada.
                  </p>
                </details>

                <details className="group bg-white border border-[#e0d7c3] p-5">
                  <summary className="flex items-center justify-between gap-4 cursor-pointer font-editorial text-xl text-[#1d2b1f] list-none">
                    <span>Quais serviços vocês oferecem?</span>
                    <ChevronDown className="w-4 h-4 text-[#8a6d2f] shrink-0 transition-transform group-open:rotate-180" />
                  </summary>
                  <p className="mt-3 text-sm text-[#495246] leading-relaxed">
                    Oferecemos atendimento com agendamento nas especialidades de Cardiologista,
                    Dermatologista, Ortopedista e Oftalmologista, além de Castração no Vale do Capão.
                  </p>
                </details>
              </div>

              <div className="space-y-4">
                <details className="group bg-white border border-[#e0d7c3] p-5">
                  <summary className="flex items-center justify-between gap-4 cursor-pointer font-editorial text-xl text-[#1d2b1f] list-none">
                    <span>Como faço para agendar ou tirar uma dúvida?</span>
                    <ChevronDown className="w-4 h-4 text-[#8a6d2f] shrink-0 transition-transform group-open:rotate-180" />
                  </summary>
                  <p className="mt-3 text-sm text-[#495246] leading-relaxed">
                    Você pode reservar um horário disponível diretamente na seção de agendamento acima
                    ou chamar no WhatsApp {CLINIC_WHATSAPP_DISPLAY} para receber orientações e
                    informações sobre localização, valores e preparo.
                  </p>
                </details>

                <details className="group bg-white border border-[#e0d7c3] p-5">
                  <summary className="flex items-center justify-between gap-4 cursor-pointer font-editorial text-xl text-[#1d2b1f] list-none">
                    <span>Como meus dados são usados no agendamento?</span>
                    <ChevronDown className="w-4 h-4 text-[#8a6d2f] shrink-0 transition-transform group-open:rotate-180" />
                  </summary>
                  <p className="mt-3 text-sm text-[#495246] leading-relaxed">
                    Utilizamos seu nome e WhatsApp exclusivamente para registrar seu pedido, evitar
                    horários duplicados e confirmar o atendimento com você, mediante consentimento
                    explícito (LGPD).{' '}
                    <button
                      type="button"
                      onClick={() => setPrivacyOpen(true)}
                      className="underline text-[#8a6d2f] hover:text-[#1d2b1f] cursor-pointer"
                    >
                      Ver Política de Privacidade
                    </button>
                    .
                  </p>
                </details>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Rodapé Completo (#contato) */}
      <footer id="contato" className="bg-[#1d2b1f] text-[#f6f1e7] pt-16 pb-24 sm:pb-20">
        <div className="max-w-[1120px] mx-auto px-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-10 pb-12 border-b border-white/15">
            <div>
              <h3 className="font-editorial text-2xl text-white">Clínica Vet do Vale</h3>
              <p className="text-sm text-[#d9d2c2] mt-2 leading-relaxed">
                Vale do Capão, Bahia
                <br />
                Especialidades com agendamento e castração
              </p>
            </div>

            <div>
              <h3 className="font-editorial text-2xl text-white">Horários</h3>
              <p className="text-sm text-[#d9d2c2] mt-2 leading-relaxed">
                Segunda a sexta · 7h às 17h
                <br />
                Sábado · 7h às 15h
              </p>
            </div>

            <div>
              <h3 className="font-editorial text-2xl text-white">Contato e Redes</h3>
              <p className="text-sm mt-2">
                <a
                  href={WHATSAPP_MAIN_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#c9a45c] hover:underline font-medium tabular-nums"
                >
                  WhatsApp {CLINIC_WHATSAPP_DISPLAY}
                </a>
              </p>
              <p className="text-sm mt-2">
                <a
                  href={CLINIC_INSTAGRAM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[#d9d2c2] hover:text-[#c9a45c] transition-colors"
                >
                  <Instagram className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Instagram {CLINIC_INSTAGRAM_HANDLE}</span>
                </a>
              </p>
              <button
                type="button"
                onClick={() => setPopupOpen(true)}
                className="mt-2.5 text-xs text-[#d9d2c2] hover:text-white underline cursor-pointer"
              >
                Deixar meu número para retorno
              </button>
            </div>
          </div>

          <div className="pt-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#b8c0b4]">
            <p>© {new Date().getFullYear()} Clínica Vet do Vale · Vale do Capão, Bahia.</p>
            <div className="flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={() => setPrivacyOpen(true)}
                className="hover:text-[#c9a45c] transition-colors cursor-pointer"
              >
                Política de Privacidade (LGPD)
              </button>
              <button
                type="button"
                onClick={() => setAdminOpen(true)}
                className="inline-flex items-center gap-1.5 hover:text-[#c9a45c] transition-colors cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Área da Clínica</span>
              </button>
            </div>
          </div>
        </div>
      </footer>

      {/* Fixed WhatsApp Button — Compact to respect 15% mobile sticky height cap */}
      <a
        href={WHATSAPP_MAIN_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Falar com a Clínica Vet do Vale no WhatsApp"
        className="fixed right-4 bottom-4 z-30 inline-flex items-center gap-2 bg-[#25d366] text-[#062b16] font-bold text-sm px-5 py-3 rounded-full shadow-lg hover:bg-[#1ebe5b] transition-colors whitespace-nowrap"
      >
        <MessageCircle className="w-4 h-4 shrink-0" />
        <span>WhatsApp</span>
      </a>

      {/* Modals */}
      <LeadPopup
        open={popupOpen}
        onClose={() => setPopupOpen(false)}
        onOpenPrivacy={() => setPrivacyOpen(true)}
      />
      <PrivacyPolicyModal open={privacyOpen} onClose={() => setPrivacyOpen(false)} />
      <AdminModal
        open={adminOpen}
        durations={durations}
        onDurationsUpdated={(next) => setDurations(next)}
        onClose={() => setAdminOpen(false)}
      />
    </div>
  );
}
