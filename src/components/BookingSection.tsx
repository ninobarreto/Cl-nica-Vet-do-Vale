import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Calendar, CheckCircle2, Clock, ExternalLink, RefreshCw, ShieldCheck } from 'lucide-react';
import { createBookingAtomically, fetchOccupiedSlotIdsForDate } from '../lib/firebase';
import {
  buildWhatsappUrl,
  computeRequiredSlotIds,
  formatDatePtBr,
  formatPhoneMask,
  getBahiaNowParts,
  getBusinessHoursForDate,
  getCandidateStartTimes,
  getDayOfWeek,
  getDefaultOpenDate,
  LGPD_APPOINTMENT_PURPOSE,
  SERVICES,
  timeToMinutes,
  validateBookingInput,
  type AppointmentSource,
  type ServiceDurations,
  type ServiceName,
  type ValidatedBookingPayload,
} from '../lib/validation';

interface BookingSectionProps {
  selectedService: ServiceName;
  bookingSource: AppointmentSource;
  durations: ServiceDurations;
  onSelectService: (svc: ServiceName) => void;
  onOpenPrivacy: () => void;
}

interface ConfirmedBooking {
  appointmentId: string;
  payload: ValidatedBookingPayload;
}

export function BookingSection({
  selectedService,
  bookingSource,
  durations,
  onSelectService,
  onOpenPrivacy,
}: BookingSectionProps) {
  const [name, setName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [date, setDate] = useState<string>(() => getDefaultOpenDate());
  const [selectedTime, setSelectedTime] = useState<string>('');
  const [lgpdConsent, setLgpdConsent] = useState(false);

  const [occupiedSlots, setOccupiedSlots] = useState<Set<string>>(new Set());
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotsError, setSlotsError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<ConfirmedBooking | null>(null);

  const { dateStr: todayBahia, minutesFromMidnight } = useMemo(() => getBahiaNowParts(), [date]);

  const maxDate = useMemo(() => {
    const [y, m, d] = todayBahia.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d) + 90 * 86400000);
    return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(
      dt.getUTCDate()
    ).padStart(2, '0')}`;
  }, [todayBahia]);

  const activeDuration = durations[selectedService];
  const dayHours = useMemo(() => getBusinessHoursForDate(date), [date]);
  const isSunday = useMemo(() => getDayOfWeek(date) === 0, [date]);

  const loadSlotsForDate = useCallback(async (targetDate: string) => {
    const hours = getBusinessHoursForDate(targetDate);
    if (!hours) {
      setOccupiedSlots(new Set());
      setSlotsError(null);
      return;
    }
    setLoadingSlots(true);
    setSlotsError(null);
    try {
      const set = await fetchOccupiedSlotIdsForDate(targetDate);
      setOccupiedSlots(set);
    } catch {
      setSlotsError('Não foi possível consultar a disponibilidade agora. Tente atualizar.');
    } finally {
      setLoadingSlots(false);
    }
  }, []);

  useEffect(() => {
    void loadSlotsForDate(date);
  }, [date, loadSlotsForDate]);

  // Compute candidate slots and their live status (available, occupied, or past)
  const slotOptions = useMemo(() => {
    const candidates = getCandidateStartTimes(date, activeDuration);
    return candidates.map((time) => {
      const requiredIds = computeRequiredSlotIds(date, time, activeDuration) || [];
      const isOccupied = requiredIds.some((id) => occupiedSlots.has(id));
      const startMin = timeToMinutes(time) ?? 0;
      const isPast = date === todayBahia && startMin <= minutesFromMidnight + 15;
      return {
        time,
        isOccupied,
        isPast,
        available: !isOccupied && !isPast,
      };
    });
  }, [date, activeDuration, occupiedSlots, todayBahia, minutesFromMidnight]);

  // Clear selected time if it becomes unavailable after changing date/service
  useEffect(() => {
    if (!selectedTime) return;
    const match = slotOptions.find((s) => s.time === selectedTime);
    if (!match || !match.available) {
      setSelectedTime('');
    }
  }, [slotOptions, selectedTime]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);

    try {
      const rawBody = {
        name,
        whatsapp,
        service: selectedService,
        date,
        time: selectedTime,
        source: bookingSource,
        lgpdConsent,
        durations,
      };

      let validated: ValidatedBookingPayload | null = null;
      try {
        const resp = await fetch('/api/validate-booking', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(rawBody),
        });
        const json = (await resp.json()) as {
          ok: boolean;
          data?: ValidatedBookingPayload;
          error?: string;
        };
        if (!resp.ok || !json.ok || !json.data) {
          setFormError(json.error || 'Revise os campos do agendamento.');
          setSubmitting(false);
          return;
        }
        validated = json.data;
      } catch {
        const localCheck = validateBookingInput(rawBody, durations);
        if (!localCheck.ok || !localCheck.data) {
          setFormError(localCheck.error || 'Revise os campos do agendamento.');
          setSubmitting(false);
          return;
        }
        validated = localCheck.data;
      }

      const result = await createBookingAtomically(validated);
      if (result.conflict) {
        await loadSlotsForDate(validated.date);
        setSelectedTime('');
        setFormError(
          'Esse horário acabou de ser reservado por outro tutor. Selecione outro horário disponível na grade.'
        );
        setSubmitting(false);
        return;
      }

      await loadSlotsForDate(validated.date);
      setConfirmed({ appointmentId: result.appointmentId, payload: validated });
    } catch {
      setFormError(
        'Não foi possível concluir o agendamento agora. Você pode tentar novamente ou chamar no WhatsApp (71) 9 9212-9125.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setConfirmed(null);
    setSelectedTime('');
    setFormError(null);
    void loadSlotsForDate(date);
  };

  const availableCount = slotOptions.filter((s) => s.available).length;

  return (
    <section id="agendar" className="py-20 lg:py-28 bg-[#efe8d8] border-y border-[#dfd6c3]">
      <div className="max-w-[1120px] mx-auto px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-start">
          {/* Left editorial column */}
          <div className="lg:col-span-5 space-y-6">
            <div>
              <p className="text-xs tracking-[0.22em] text-[#8a6d2f] font-semibold">Agendamento</p>
              <h2 className="font-editorial text-4xl sm:text-5xl text-[#1d2b1f] mt-3 leading-[1.08]">
                Agende seu <em className="italic text-[#8a6d2f]">horário.</em>
              </h2>
            </div>

            <p className="text-[#394137] leading-relaxed">
              Escolha o serviço, o dia e um horário livre na agenda da clínica. Seu horário fica
              reservado na hora para evitar fila e sobreposição, e você finaliza a confirmação pelo
              WhatsApp.
            </p>

            <div className="border-t border-[#d8ceb8] pt-6 space-y-4 text-sm text-[#2c352a]">
              <div className="flex items-start gap-3">
                <Clock className="w-4 h-4 text-[#8a6d2f] mt-0.5 shrink-0" />
                <div>
                  <p className="font-semibold text-[#1d2b1f]">Horários de funcionamento</p>
                  <p className="text-[#4a5247] mt-0.5">
                    Segunda a sexta · 7h às 17h
                    <br />
                    Sábado · 7h às 15h
                    <br />
                    Domingo · fechado
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Calendar className="w-4 h-4 text-[#8a6d2f] mt-0.5 shrink-0" />
                <div>
                  <p className="font-semibold text-[#1d2b1f]">Duração prevista por serviço</p>
                  <p className="text-[#4a5247] mt-0.5 tabular-nums">
                    Cirurgias {durations.Cirurgias} min · Banho {durations.Banho} min · Tosa{' '}
                    {durations.Tosa} min · Loja {durations.Loja} min
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <ShieldCheck className="w-4 h-4 text-[#8a6d2f] mt-0.5 shrink-0" />
                <div>
                  <p className="font-semibold text-[#1d2b1f]">Privacidade garantida (LGPD)</p>
                  <p className="text-[#4a5247] mt-0.5">
                    Seus dados são usados apenas para registrar e confirmar este atendimento. A agenda
                    pública nunca exibe nomes ou telefones.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right booking form column */}
          <div className="lg:col-span-7 bg-white border border-[#dfd6c3] p-6 sm:p-8">
            {confirmed ? (
              <div className="space-y-6">
                <div className="flex items-start gap-3.5">
                  <CheckCircle2 className="w-7 h-7 text-[#1a8f48] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs tracking-[0.18em] text-[#1a8f48] font-semibold">
                      Horário reservado
                    </p>
                    <h3 className="font-editorial text-3xl text-[#1d2b1f] mt-1">
                      Pedido registrado para {confirmed.payload.name}
                    </h3>
                    <p className="text-sm text-[#4a5247] mt-2 leading-relaxed">
                      O horário foi bloqueado na nossa agenda para evitar conflitos. Clique abaixo para
                      enviar os detalhes no WhatsApp da Clínica Vet do Vale e receber as orientações da
                      visita.
                    </p>
                  </div>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#fbf8f2] border border-[#e5decb] p-5 text-sm">
                  <div>
                    <dt className="text-xs text-[#697265]">Serviço</dt>
                    <dd className="font-semibold text-[#1d2b1f] mt-0.5">
                      {confirmed.payload.service} ({confirmed.payload.durationMinutes} min)
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#697265]">Data e horário</dt>
                    <dd className="font-semibold text-[#1d2b1f] mt-0.5 tabular-nums">
                      {formatDatePtBr(confirmed.payload.date)} às {confirmed.payload.time}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#697265]">Código de controle</dt>
                    <dd className="font-mono text-xs text-[#4a5247] mt-0.5">
                      {confirmed.appointmentId}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#697265]">Status inicial</dt>
                    <dd className="font-medium text-[#8a6d2f] mt-0.5">
                      Aguardando confirmação no WhatsApp
                    </dd>
                  </div>
                </dl>

                <div className="flex flex-col sm:flex-row gap-3 pt-1">
                  <a
                    href={buildWhatsappUrl(
                      `Olá! Sou ${confirmed.payload.name}. Agendei ${confirmed.payload.service} (${confirmed.payload.durationMinutes} min) na Clínica Vet do Vale para o dia ${formatDatePtBr(
                        confirmed.payload.date
                      )} às ${confirmed.payload.time}. Código: ${confirmed.appointmentId}.`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 bg-[#25d366] text-[#062b16] font-bold text-sm px-6 py-3.5 rounded-full hover:bg-[#1ebe5b] transition-colors whitespace-nowrap"
                  >
                    <span>Confirmar pelo WhatsApp</span>
                    <ExternalLink className="w-4 h-4" />
                  </a>
                  <button
                    type="button"
                    onClick={resetForm}
                    className="px-5 py-3.5 border border-[#c9c0a8] text-sm font-medium text-[#1d2b1f] hover:bg-[#f6f1e7] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Fazer outro agendamento
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="agendar-nome" className="block text-xs font-semibold text-[#2d362b] mb-1.5">
                      Seu nome
                    </label>
                    <input
                      id="agendar-nome"
                      type="text"
                      required
                      maxLength={100}
                      autoComplete="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Nome completo"
                      className="w-full px-3.5 py-3 border border-[#c9c0a8] bg-white text-sm text-[#1f261d] focus:border-[#1d2b1f]"
                    />
                  </div>

                  <div>
                    <label htmlFor="agendar-zap" className="block text-xs font-semibold text-[#2d362b] mb-1.5">
                      Seu WhatsApp (com DDD)
                    </label>
                    <input
                      id="agendar-zap"
                      type="tel"
                      required
                      inputMode="tel"
                      autoComplete="tel"
                      value={whatsapp}
                      onChange={(e) => setWhatsapp(formatPhoneMask(e.target.value))}
                      placeholder="(71) 9 9212-9125"
                      className="w-full px-3.5 py-3 border border-[#c9c0a8] bg-white text-sm text-[#1f261d] tabular-nums focus:border-[#1d2b1f]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="agendar-servico"
                      className="block text-xs font-semibold text-[#2d362b] mb-1.5"
                    >
                      Serviço
                    </label>
                    <select
                      id="agendar-servico"
                      value={selectedService}
                      onChange={(e) => onSelectService(e.target.value as ServiceName)}
                      className="w-full px-3.5 py-3 border border-[#c9c0a8] bg-white text-sm text-[#1f261d] focus:border-[#1d2b1f]"
                    >
                      {SERVICES.map((svc) => (
                        <option key={svc} value={svc}>
                          {svc} ({durations[svc]} min)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="agendar-data" className="block text-xs font-semibold text-[#2d362b] mb-1.5">
                      Dia
                    </label>
                    <input
                      id="agendar-data"
                      type="date"
                      required
                      min={todayBahia}
                      max={maxDate}
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full px-3.5 py-3 border border-[#c9c0a8] bg-white text-sm text-[#1f261d] tabular-nums focus:border-[#1d2b1f]"
                    />
                  </div>
                </div>

                {/* Live Availability Grid */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-semibold text-[#2d362b]">
                      Horário disponível{' '}
                      {dayHours ? (
                        <span className="font-normal text-[#636c60]">
                          · {dayHours.label} · {availableCount} livre{availableCount === 1 ? '' : 's'}
                        </span>
                      ) : null}
                    </span>
                    <button
                      type="button"
                      onClick={() => void loadSlotsForDate(date)}
                      disabled={loadingSlots}
                      className="inline-flex items-center gap-1.5 text-xs text-[#8a6d2f] hover:text-[#1d2b1f] cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingSlots ? 'animate-spin' : ''}`} />
                      <span>Atualizar agenda</span>
                    </button>
                  </div>

                  {isSunday ? (
                    <div className="p-4 bg-[#fbf8f2] border border-[#e3dccb] text-sm text-[#4a5247]">
                      Não atendemos aos domingos. Selecione uma data de segunda a sexta (7h às 17h) ou
                      sábado (7h às 15h).
                    </div>
                  ) : slotsError ? (
                    <div className="p-4 bg-[#fdf2f2] border border-[#f0c7c7] text-sm text-[#8f2424]">
                      {slotsError}
                    </div>
                  ) : loadingSlots ? (
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                      {Array.from({ length: 8 }).map((_, i) => (
                        <div
                          key={i}
                          className="h-11 bg-[#f4efe4] border border-[#e5decb] animate-pulse"
                        />
                      ))}
                    </div>
                  ) : slotOptions.length === 0 ? (
                    <div className="p-4 bg-[#fbf8f2] border border-[#e3dccb] text-sm text-[#4a5247]">
                      Não há horários disponíveis para {selectedService} ({activeDuration} min) nesta data.
                      Tente outro dia.
                    </div>
                  ) : (
                    <div
                      className="grid grid-cols-3 sm:grid-cols-4 gap-2"
                      role="radiogroup"
                      aria-label="Horários disponíveis"
                    >
                      {slotOptions.map((slot) => {
                        const isSelected = selectedTime === slot.time;
                        return (
                          <button
                            key={slot.time}
                            type="button"
                            role="radio"
                            aria-checked={isSelected}
                            disabled={!slot.available}
                            onClick={() => setSelectedTime(slot.time)}
                            className={`min-h-[44px] px-2 py-2 border text-center transition-colors tabular-nums ${
                              !slot.available
                                ? 'bg-[#f4f1ea] border-[#e4dfd2] text-[#8a9087] cursor-not-allowed'
                                : isSelected
                                  ? 'bg-[#1d2b1f] border-[#1d2b1f] text-[#f6f1e7] font-semibold cursor-pointer'
                                  : 'bg-white border-[#c9c0a8] text-[#1d2b1f] hover:border-[#1d2b1f] hover:bg-[#fbf8f2] cursor-pointer'
                            }`}
                          >
                            <span className="block text-sm leading-none">{slot.time}</span>
                            {slot.isOccupied && (
                              <span className="block text-[10px] mt-1 text-[#8f2424] font-medium">
                                Ocupado
                              </span>
                            )}
                            {!slot.isOccupied && slot.isPast && (
                              <span className="block text-[10px] mt-1 text-[#788076]">Encerrado</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Explicit LGPD Consent */}
                <label className="flex items-start gap-2.5 pt-1 text-xs text-[#495246] leading-relaxed cursor-pointer">
                  <input
                    type="checkbox"
                    checked={lgpdConsent}
                    onChange={(e) => setLgpdConsent(e.target.checked)}
                    required
                    className="mt-0.5 w-4 h-4 shrink-0 accent-[#1d2b1f]"
                  />
                  <span>
                    Concordo com o uso do meu nome e WhatsApp pela Clínica Vet do Vale exclusivamente
                    para: {LGPD_APPOINTMENT_PURPOSE}{' '}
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

                {formError && (
                  <p
                    role="alert"
                    className="text-xs text-[#8f2424] bg-[#fdf2f2] border border-[#f0c7c7] px-3.5 py-2.5"
                  >
                    {formError}
                  </p>
                )}

                <div className="pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <button
                    type="submit"
                    disabled={submitting || isSunday}
                    className="inline-flex items-center justify-center bg-[#25d366] text-[#062b16] font-bold text-sm px-8 py-4 rounded-full hover:bg-[#1ebe5b] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {submitting ? 'Registrando horário...' : 'Reservar e confirmar no WhatsApp'}
                  </button>
                  <p className="text-xs text-[#636c60]">
                    Reserva imediata com validação de horário livre.
                  </p>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
