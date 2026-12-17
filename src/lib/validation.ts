export type ServiceName =
  | 'Cardiologista'
  | 'Dermatologista'
  | 'Ortopedista'
  | 'Oftalmologista'
  | 'Castração';
export type LeadServiceInterest = 'Geral' | ServiceName;
export type AppointmentSource = 'formulario-agendamento' | 'servico-card' | 'hero-agendar';
export type LeadSource = 'popup-contato' | 'whatsapp-flutuante' | 'hero-cta' | 'loja-card';
export type AppointmentStatus = 'pendente' | 'confirmado' | 'concluido' | 'cancelado';
export type LeadStatus = 'novo' | 'em_atendimento' | 'convertido' | 'arquivado';

export type ServiceDurations = Record<ServiceName, number>;

export const CLINIC_WHATSAPP_DIGITS = '5575982431926';
export const CLINIC_WHATSAPP_DISPLAY = '75 9 8243-1926';
export const CLINIC_INSTAGRAM_URL = 'https://www.instagram.com/clinica.vetdovale/';
export const CLINIC_INSTAGRAM_HANDLE = '@clinica.vetdovale';
export const LGPD_CONSENT_VERSION = '2026-12-v1';
export const LGPD_APPOINTMENT_PURPOSE =
  'Registrar agendamento veterinário e confirmar horário pelo WhatsApp da Clínica Vet do Vale.';
export const LGPD_LEAD_PURPOSE =
  'Responder dúvidas e iniciar atendimento pelo WhatsApp da Clínica Vet do Vale.';

export const SERVICES: readonly ServiceName[] = [
  'Cardiologista',
  'Dermatologista',
  'Ortopedista',
  'Oftalmologista',
  'Castração',
] as const;

export const LEAD_INTERESTS: readonly LeadServiceInterest[] = [
  'Geral',
  'Cardiologista',
  'Dermatologista',
  'Ortopedista',
  'Oftalmologista',
  'Castração',
] as const;

export const DEFAULT_SERVICE_DURATIONS: ServiceDurations = {
  Cardiologista: 60,
  Dermatologista: 60,
  Ortopedista: 60,
  Oftalmologista: 60,
  Castração: 120,
};

export const VALID_DURATIONS: readonly number[] = [30, 60, 90, 120, 150, 180, 210, 240] as const;

const UNUSED_BR_DDDS = new Set([20, 23, 25, 26, 29, 30, 36, 39, 40, 50, 52, 56, 57, 58, 59, 60, 70, 72, 76, 78, 80, 90]);

export function sanitizeText(input: unknown, maxLength = 100): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export function normalizeBrazilianWhatsapp(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const digitsOnly = input.replace(/\D/g, '');
  let normalized = digitsOnly;

  if (normalized.length === 10 || normalized.length === 11) {
    normalized = `55${normalized}`;
  } else if (normalized.startsWith('0') && (normalized.length === 11 || normalized.length === 12)) {
    normalized = `55${normalized.slice(1)}`;
  }

  if (!/^55[1-9]{2}9?[0-9]{8}$/.test(normalized)) {
    return null;
  }

  const dddNum = Number(normalized.slice(2, 4));
  if (dddNum < 11 || dddNum > 99 || UNUSED_BR_DDDS.has(dddNum)) {
    return null;
  }

  const localNumber = normalized.slice(4);
  if (/^(\d)\1+$/.test(localNumber)) {
    return null;
  }

  return normalized;
}

export function formatWhatsappDisplay(normalizedDigits: string): string {
  const digits = normalizedDigits.replace(/\D/g, '');
  const local = digits.startsWith('55') && digits.length >= 12 ? digits.slice(2) : digits;
  if (local.length === 11) {
    return `(${local.slice(0, 2)}) ${local.slice(2, 3)} ${local.slice(3, 7)}-${local.slice(7)}`;
  }
  if (local.length === 10) {
    return `(${local.slice(0, 2)}) ${local.slice(2, 6)}-${local.slice(6)}`;
  }
  return normalizedDigits;
}

export function formatPhoneMask(raw: string): string {
  let digits = raw.replace(/\D/g, '');
  if (digits.startsWith('55') && digits.length > 11) {
    digits = digits.slice(2);
  }
  digits = digits.slice(0, 11);
  if (digits.length === 0) return '';
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 3)} ${digits.slice(3, 7)}-${digits.slice(7)}`;
}

export function getBahiaNowParts(): { dateStr: string; minutesFromMidnight: number } {
  const now = new Date();
  const bahiaMs = now.getTime() - 3 * 60 * 60 * 1000;
  const b = new Date(bahiaMs);
  const year = b.getUTCFullYear();
  const month = String(b.getUTCMonth() + 1).padStart(2, '0');
  const day = String(b.getUTCDate()).padStart(2, '0');
  return {
    dateStr: `${year}-${month}-${day}`,
    minutesFromMidnight: b.getUTCHours() * 60 + b.getUTCMinutes(),
  };
}

export function getDayOfWeek(dateStr: string): number | null {
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(dateStr)) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    return null;
  }
  return dt.getUTCDay();
}

export function getBusinessHoursForDate(
  dateStr: string
): { openMinutes: number; closeMinutes: number; label: string } | null {
  const dow = getDayOfWeek(dateStr);
  if (dow === null || dow === 0) return null;
  if (dow === 6) {
    return { openMinutes: 7 * 60, closeMinutes: 15 * 60, label: 'Sábado · 7h às 15h' };
  }
  return { openMinutes: 7 * 60, closeMinutes: 17 * 60, label: 'Segunda a sexta · 7h às 17h' };
}

export function timeToMinutes(timeStr: string): number | null {
  if (!/^(0[7-9]|1[0-6]):(00|30)$/.test(timeStr)) return null;
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + m;
}

export function minutesToTime(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function buildSlotId(dateStr: string, timeStr: string): string {
  return `${dateStr}_${timeStr.replace(':', '')}`;
}

export function computeRequiredSlotIds(
  dateStr: string,
  timeStr: string,
  durationMinutes: number
): string[] | null {
  const startMin = timeToMinutes(timeStr);
  if (startMin === null) return null;
  if (!VALID_DURATIONS.includes(durationMinutes)) return null;
  const hours = getBusinessHoursForDate(dateStr);
  if (!hours) return null;
  if (startMin < hours.openMinutes || startMin + durationMinutes > hours.closeMinutes) {
    return null;
  }

  const count = durationMinutes / 30;
  const slots: string[] = [];
  for (let i = 0; i < count; i++) {
    slots.push(buildSlotId(dateStr, minutesToTime(startMin + i * 30)));
  }
  return slots;
}

export function getCandidateStartTimes(dateStr: string, durationMinutes: number): string[] {
  const hours = getBusinessHoursForDate(dateStr);
  if (!hours) return [];
  const times: string[] = [];
  for (let m = hours.openMinutes; m + durationMinutes <= hours.closeMinutes; m += 30) {
    times.push(minutesToTime(m));
  }
  return times;
}

export function getDefaultOpenDate(): string {
  const { dateStr, minutesFromMidnight } = getBahiaNowParts();
  const [y, m, d] = dateStr.split('-').map(Number);
  const base = new Date(Date.UTC(y, m - 1, d));

  for (let offset = 0; offset < 14; offset++) {
    const dt = new Date(base.getTime() + offset * 86400000);
    const candidate = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
    const hours = getBusinessHoursForDate(candidate);
    if (!hours) continue;
    if (offset === 0 && minutesFromMidnight >= hours.closeMinutes - 60) {
      continue;
    }
    return candidate;
  }
  return dateStr;
}

export function formatDatePtBr(dateStr: string): string {
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

export interface ValidatedBookingPayload {
  name: string;
  whatsapp: string;
  service: ServiceName;
  durationMinutes: number;
  date: string;
  time: string;
  slotIds: string[];
  source: AppointmentSource;
  lgpdConsent: true;
  lgpdConsentVersion: string;
  lgpdPurpose: string;
}

export interface ValidationResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

export function validateBookingInput(
  raw: Record<string, unknown>,
  durations: ServiceDurations = DEFAULT_SERVICE_DURATIONS
): ValidationResult<ValidatedBookingPayload> {
  const name = sanitizeText(raw.name, 100);
  if (name.length < 2) {
    return { ok: false, error: 'Informe seu nome completo (mínimo 2 caracteres).' };
  }

  const whatsapp = normalizeBrazilianWhatsapp(raw.whatsapp);
  if (!whatsapp) {
    return {
      ok: false,
      error: 'Informe um número de WhatsApp válido com DDD (ex.: 75 9 8243-1926).',
    };
  }

  const service = raw.service as ServiceName;
  if (!SERVICES.includes(service)) {
    return { ok: false, error: 'Selecione um serviço válido.' };
  }

  const durationMinutes = durations[service] ?? DEFAULT_SERVICE_DURATIONS[service];
  if (!VALID_DURATIONS.includes(durationMinutes)) {
    return { ok: false, error: 'Duração do serviço inválida.' };
  }

  const date = typeof raw.date === 'string' ? raw.date.trim() : '';
  const hours = getBusinessHoursForDate(date);
  if (!hours) {
    const dow = getDayOfWeek(date);
    if (dow === 0) {
      return {
        ok: false,
        error: 'Não atendemos aos domingos. Escolha de segunda a sexta (7h–17h) ou sábado (7h–15h).',
      };
    }
    return { ok: false, error: 'Escolha uma data válida para o agendamento.' };
  }

  const { dateStr: todayBahia, minutesFromMidnight } = getBahiaNowParts();
  if (date < todayBahia) {
    return { ok: false, error: 'Escolha uma data de hoje em diante.' };
  }

  const [ty, tm, td] = todayBahia.split('-').map(Number);
  const [dy, dm, dd] = date.split('-').map(Number);
  const diffDays = Math.round((Date.UTC(dy, dm - 1, dd) - Date.UTC(ty, tm - 1, td)) / 86400000);
  if (diffDays > 90) {
    return { ok: false, error: 'Agendamentos online estão disponíveis para os próximos 90 dias.' };
  }

  const time = typeof raw.time === 'string' ? raw.time.trim() : '';
  const startMin = timeToMinutes(time);
  if (startMin === null) {
    return { ok: false, error: 'Selecione um horário disponível na grade.' };
  }

  if (date === todayBahia && startMin <= minutesFromMidnight + 15) {
    return {
      ok: false,
      error: 'Esse horário já passou ou está muito próximo. Escolha um horário posterior.',
    };
  }

  const slotIds = computeRequiredSlotIds(date, time, durationMinutes);
  if (!slotIds) {
    const closeHour = `${Math.floor(hours.closeMinutes / 60)}h`;
    return {
      ok: false,
      error: `Para ${service} (${durationMinutes} min), o atendimento precisa terminar até às ${closeHour}. Escolha um horário anterior.`,
    };
  }

  if (raw.lgpdConsent !== true) {
    return {
      ok: false,
      error: 'É necessário concordar com o uso dos seus dados conforme a LGPD para concluir o agendamento.',
    };
  }

  const allowedSources: AppointmentSource[] = [
    'formulario-agendamento',
    'servico-card',
    'hero-agendar',
  ];
  const source: AppointmentSource = allowedSources.includes(raw.source as AppointmentSource)
    ? (raw.source as AppointmentSource)
    : 'formulario-agendamento';

  return {
    ok: true,
    data: {
      name,
      whatsapp,
      service,
      durationMinutes,
      date,
      time,
      slotIds,
      source,
      lgpdConsent: true,
      lgpdConsentVersion: LGPD_CONSENT_VERSION,
      lgpdPurpose: LGPD_APPOINTMENT_PURPOSE,
    },
  };
}

export interface ValidatedLeadPayload {
  name: string;
  whatsapp: string;
  serviceInterest: LeadServiceInterest;
  source: LeadSource;
  lgpdConsent: true;
  lgpdConsentVersion: string;
  lgpdPurpose: string;
}

export function validateLeadInput(raw: Record<string, unknown>): ValidationResult<ValidatedLeadPayload> {
  const name = sanitizeText(raw.name, 100);
  if (name.length < 2) {
    return { ok: false, error: 'Informe seu nome (mínimo 2 caracteres).' };
  }

  const whatsapp = normalizeBrazilianWhatsapp(raw.whatsapp);
  if (!whatsapp) {
    return {
      ok: false,
      error: 'Informe um número de WhatsApp válido com DDD (ex.: 75 9 8243-1926).',
    };
  }

  const serviceInterest: LeadServiceInterest = LEAD_INTERESTS.includes(
    raw.serviceInterest as LeadServiceInterest
  )
    ? (raw.serviceInterest as LeadServiceInterest)
    : 'Geral';

  const allowedSources: LeadSource[] = [
    'popup-contato',
    'whatsapp-flutuante',
    'hero-cta',
    'loja-card',
  ];
  const source: LeadSource = allowedSources.includes(raw.source as LeadSource)
    ? (raw.source as LeadSource)
    : 'popup-contato';

  if (raw.lgpdConsent !== true) {
    return {
      ok: false,
      error: 'Marque o consentimento LGPD para que possamos entrar em contato pelo WhatsApp.',
    };
  }

  return {
    ok: true,
    data: {
      name,
      whatsapp,
      serviceInterest,
      source,
      lgpdConsent: true,
      lgpdConsentVersion: LGPD_CONSENT_VERSION,
      lgpdPurpose: LGPD_LEAD_PURPOSE,
    },
  };
}

export function buildWhatsappUrl(message: string): string {
  return `https://wa.me/${CLINIC_WHATSAPP_DIGITS}?text=${encodeURIComponent(message)}`;
}
