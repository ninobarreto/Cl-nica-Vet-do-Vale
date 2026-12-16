import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, ExternalLink, X } from 'lucide-react';
import { createLeadRecord } from '../lib/firebase';
import {
  buildWhatsappUrl,
  formatPhoneMask,
  LEAD_INTERESTS,
  LGPD_LEAD_PURPOSE,
  validateLeadInput,
  type LeadServiceInterest,
  type ValidatedLeadPayload,
} from '../lib/validation';

interface LeadPopupProps {
  open: boolean;
  onClose: () => void;
  onOpenPrivacy: () => void;
}

export function LeadPopup({ open, onClose, onOpenPrivacy }: LeadPopupProps) {
  const [name, setName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [serviceInterest, setServiceInterest] = useState<LeadServiceInterest>('Geral');
  const [lgpdConsent, setLgpdConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedPayload, setSavedPayload] = useState<ValidatedLeadPayload | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const rawBody = {
        name,
        whatsapp,
        serviceInterest,
        source: 'popup-contato',
        lgpdConsent,
      };

      let validated: ValidatedLeadPayload | null = null;
      try {
        const resp = await fetch('/api/validate-lead', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(rawBody),
        });
        const json = (await resp.json()) as {
          ok: boolean;
          data?: ValidatedLeadPayload;
          error?: string;
        };
        if (!resp.ok || !json.ok || !json.data) {
          setErrorMsg(json.error || 'Revise os dados informados.');
          setSubmitting(false);
          return;
        }
        validated = json.data;
      } catch {
        const localCheck = validateLeadInput(rawBody);
        if (!localCheck.ok || !localCheck.data) {
          setErrorMsg(localCheck.error || 'Revise os dados informados.');
          setSubmitting(false);
          return;
        }
        validated = localCheck.data;
      }

      await createLeadRecord(validated);
      setSavedPayload(validated);
    } catch {
      setErrorMsg(
        'Não foi possível registrar seu contato agora. Você pode falar diretamente pelo WhatsApp (71) 9 9212-9125.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappContinuationUrl = savedPayload
    ? buildWhatsappUrl(
        `Olá! Sou ${savedPayload.name}. Vim pela página da Clínica Vet do Vale e quero informações sobre ${
          savedPayload.serviceInterest === 'Geral'
            ? 'atendimento para o meu pet'
            : savedPayload.serviceInterest.toLowerCase()
        }.`
      )
    : buildWhatsappUrl(
        'Olá! Vim pela página da Clínica Vet do Vale e quero mais informações para o meu pet.'
      );

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#080e09]/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="popup-lead-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[440px] bg-white border border-[#dfd6c3] overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar janela de contato"
          className="absolute top-3 right-3 z-10 w-10 h-10 rounded-full bg-[#080e09]/55 text-white flex items-center justify-center hover:bg-[#080e09]/80 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="relative h-44 bg-[#1d2b1f]">
          <img
            src="/imagens/capa.jpg"
            alt="Labrador na praça do Vale do Capão"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#080e09]/85 via-[#080e09]/35 to-transparent" />
          <h2
            id="popup-lead-title"
            className="font-editorial absolute left-6 right-12 bottom-4 text-white text-2xl sm:text-[1.75rem] leading-tight"
          >
            Quer agendar ou tirar uma dúvida?
          </h2>
        </div>

        <div className="p-6">
          {savedPayload ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3 text-[#1d2b1f]">
                <CheckCircle2 className="w-6 h-6 text-[#1a8f48] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-base">Contato registrado com sucesso</p>
                  <p className="text-sm text-[#4a5247] mt-1 leading-relaxed">
                    Obrigado, {savedPayload.name}. Recebemos seu pedido e também deixamos a conversa
                    pronta no WhatsApp para agilizar o atendimento.
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2.5 pt-2">
                <a
                  href={whatsappContinuationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 bg-[#25d366] text-[#062b16] font-semibold text-sm py-3.5 px-5 rounded-full hover:bg-[#1ebe5b] transition-colors"
                >
                  <span>Abrir conversa no WhatsApp</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-2.5 text-sm text-[#4a5247] hover:text-[#1d2b1f] cursor-pointer"
                >
                  Continuar navegando na página
                </button>
              </div>
            </div>
          ) : (
            <>
              <p className="text-sm text-[#495246] leading-relaxed mb-4">
                Deixe seu nome e WhatsApp que a gente fala com você. Segunda a sexta das 7h às 17h,
                sábado das 7h às 15h.
              </p>

              <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
                <div>
                  <label htmlFor="lead-nome" className="block text-xs font-semibold text-[#2d362b] mb-1">
                    Seu nome
                  </label>
                  <input
                    id="lead-nome"
                    type="text"
                    required
                    maxLength={100}
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Como podemos te chamar?"
                    className="w-full px-3.5 py-2.5 border border-[#c9c0a8] bg-white text-sm text-[#1f261d] focus:border-[#1d2b1f]"
                  />
                </div>

                <div>
                  <label htmlFor="lead-zap" className="block text-xs font-semibold text-[#2d362b] mb-1">
                    WhatsApp com DDD
                  </label>
                  <input
                    id="lead-zap"
                    type="tel"
                    required
                    inputMode="tel"
                    autoComplete="tel"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(formatPhoneMask(e.target.value))}
                    placeholder="(71) 9 9999-9999"
                    className="w-full px-3.5 py-2.5 border border-[#c9c0a8] bg-white text-sm text-[#1f261d] tabular-nums focus:border-[#1d2b1f]"
                  />
                </div>

                <div>
                  <label htmlFor="lead-servico" className="block text-xs font-semibold text-[#2d362b] mb-1">
                    Assunto
                  </label>
                  <select
                    id="lead-servico"
                    value={serviceInterest}
                    onChange={(e) => setServiceInterest(e.target.value as LeadServiceInterest)}
                    className="w-full px-3.5 py-2.5 border border-[#c9c0a8] bg-white text-sm text-[#1f261d] focus:border-[#1d2b1f]"
                  >
                    {LEAD_INTERESTS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt === 'Geral' ? 'Dúvida geral' : opt}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="flex items-start gap-2.5 pt-1 text-xs text-[#495246] leading-relaxed cursor-pointer">
                  <input
                    type="checkbox"
                    checked={lgpdConsent}
                    onChange={(e) => setLgpdConsent(e.target.checked)}
                    required
                    className="mt-0.5 w-4 h-4 shrink-0 accent-[#1d2b1f]"
                  />
                  <span>
                    Autorizo o uso do meu nome e WhatsApp exclusivamente para: {LGPD_LEAD_PURPOSE}{' '}
                    <button
                      type="button"
                      onClick={onOpenPrivacy}
                      className="underline text-[#8a6d2f] hover:text-[#1d2b1f] font-medium cursor-pointer"
                    >
                      Ler Política de Privacidade (LGPD)
                    </button>
                    .
                  </span>
                </label>

                {errorMsg && (
                  <p
                    role="alert"
                    className="text-xs text-[#8f2424] bg-[#fdf2f2] border border-[#f0c7c7] px-3 py-2"
                  >
                    {errorMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full mt-1 bg-[#25d366] text-[#062b16] font-bold text-sm py-3.5 px-6 rounded-full hover:bg-[#1ebe5b] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {submitting ? 'Registrando...' : 'Quero falar no WhatsApp'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
