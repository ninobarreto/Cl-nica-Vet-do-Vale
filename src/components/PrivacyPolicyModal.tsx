import { useEffect } from 'react';
import { X } from 'lucide-react';
import { CLINIC_WHATSAPP_DISPLAY, LGPD_CONSENT_VERSION } from '../lib/validation';

interface PrivacyPolicyModalProps {
  open: boolean;
  onClose: () => void;
}

export function PrivacyPolicyModal({ open, onClose }: PrivacyPolicyModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#080e09]/75 p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-policy-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl max-h-[85vh] overflow-y-auto bg-[#fbf8f2] border border-[#dfd6c3] text-[#1f261d] p-6 sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-5 border-b border-[#dfd6c3]">
          <div>
            <p className="text-xs tracking-[0.18em] text-[#8a6d2f] font-semibold">
              LGPD · Versão {LGPD_CONSENT_VERSION}
            </p>
            <h2
              id="privacy-policy-title"
              className="font-editorial text-3xl text-[#1d2b1f] mt-1 leading-tight"
            >
              Política de Privacidade e Proteção de Dados
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar política de privacidade"
            className="w-10 h-10 shrink-0 flex items-center justify-center border border-[#dfd6c3] text-[#1d2b1f] hover:bg-[#efe8d8] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-5 mt-6 text-sm leading-relaxed text-[#394137]">
          <section>
            <h3 className="font-editorial text-xl text-[#1d2b1f] mb-1.5">1. Controlador dos dados</h3>
            <p>
              A <strong>Clínica Vet do Vale</strong> (Vale do Capão, Bahia) é a controladora dos dados
              pessoais coletados neste site, em conformidade com a Lei Geral de Proteção de Dados Pessoais
              (Lei nº 13.709/2018 — LGPD).
            </p>
          </section>

          <section>
            <h3 className="font-editorial text-xl text-[#1d2b1f] mb-1.5">2. Quais dados coletamos</h3>
            <p>
              Coletamos exclusivamente os dados informados voluntariamente por você nos formulários de
              agendamento ou contato: <strong>nome</strong>, <strong>número de WhatsApp</strong>,{' '}
              <strong>serviço de interesse</strong>, <strong>data e horário solicitados</strong>,{' '}
              <strong>origem do contato na página</strong> e o <strong>registro do seu consentimento</strong>.
              Não coletamos dados bancários, CPF ou documentos sensíveis por este site.
            </p>
          </section>

          <section>
            <h3 className="font-editorial text-xl text-[#1d2b1f] mb-1.5">
              3. Finalidade e base legal do tratamento
            </h3>
            <p>
              Os dados são tratados mediante <strong>consentimento explícito do titular</strong> (art. 7º, I
              da LGPD) com a finalidade estrita de: (a) registrar e organizar sua solicitação de agendamento,
              evitando choques de horário na agenda da clínica; e (b) entrar em contato pelo WhatsApp para
              confirmar o atendimento ou responder sua dúvida. Não vendemos nem compartilhamos seus dados com
              terceiros para fins publicitários.
            </p>
          </section>

          <section>
            <h3 className="font-editorial text-xl text-[#1d2b1f] mb-1.5">
              4. Armazenamento e segurança
            </h3>
            <p>
              Os registros de agendamentos e contatos são armazenados em banco de dados protegido na nuvem
              com controle de acesso restrito exclusivamente à equipe autorizada da Clínica Vet do Vale. A
              grade pública de disponibilidade exibe apenas horários livres ou ocupados, sem expor nenhum
              dado pessoal de tutores.
            </p>
          </section>

          <section>
            <h3 className="font-editorial text-xl text-[#1d2b1f] mb-1.5">
              5. Retenção e direitos do titular
            </h3>
            <p>
              Mantemos os registros apenas pelo período necessário para a prestação e organização do
              atendimento. A qualquer momento, você pode solicitar confirmação de tratamento, acesso,
              correção, revogação do consentimento ou eliminação dos seus dados enviando uma mensagem para o
              nosso WhatsApp oficial <strong>{CLINIC_WHATSAPP_DISPLAY}</strong>.
            </p>
          </section>
        </div>

        <div className="mt-8 pt-5 border-t border-[#dfd6c3] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 bg-[#1d2b1f] text-[#f6f1e7] text-sm font-medium hover:bg-[#2a3e2d] transition-colors cursor-pointer"
          >
            Entendi
          </button>
        </div>
      </div>
    </div>
  );
}
