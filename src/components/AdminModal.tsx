import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Download,
  ExternalLink,
  Lock,
  LogOut,
  RefreshCw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import {
  auth,
  deleteAppointmentAndSlots,
  deleteLeadRecord,
  fetchAdminAppointments,
  fetchAdminLeads,
  saveServiceDurations,
  signInClinicAdmin,
  signOutClinicAdmin,
  updateAppointmentStatus,
  updateLeadStatus,
  type AppointmentRecord,
  type LeadRecord,
} from '../lib/firebase';
import {
  formatDatePtBr,
  formatWhatsappDisplay,
  SERVICES,
  VALID_DURATIONS,
  type AppointmentStatus,
  type LeadStatus,
  type ServiceDurations,
  type ServiceName,
} from '../lib/validation';

interface AdminModalProps {
  open: boolean;
  durations: ServiceDurations;
  onDurationsUpdated: (next: ServiceDurations) => void;
  onClose: () => void;
}

type AdminTab = 'agendamentos' | 'leads' | 'duracoes';

const APPOINTMENT_STATUS_LABELS: Record<AppointmentStatus, string> = {
  pendente: 'Pendente',
  confirmado: 'Confirmado',
  concluido: 'Concluído',
  cancelado: 'Cancelado',
};

const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  novo: 'Novo',
  em_atendimento: 'Em atendimento',
  convertido: 'Convertido',
  arquivado: 'Arquivado',
};

function formatTimestampPtBr(ts?: { toDate?: () => Date }): string {
  if (!ts || typeof ts.toDate !== 'function') return '—';
  const d = ts.toDate();
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function escapeCsvCell(value: unknown): string {
  const raw = String(value ?? '');
  // Neutralize spreadsheet formula prefixes
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function triggerCsvDownload(filename: string, headers: string[], rows: string[][]) {
  const csv = [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.map(escapeCsvCell).join(','))].join(
    '\n'
  );
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function AdminModal({ open, durations, onDurationsUpdated, onClose }: AdminModalProps) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>('agendamentos');

  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [draftDurations, setDraftDurations] = useState<ServiceDurations>(durations);
  const [savingDurations, setSavingDurations] = useState(false);

  const [statusFilter, setStatusFilter] = useState<string>('todos');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    setDraftDurations(durations);
  }, [durations]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const loadAdminData = useCallback(async () => {
    if (!auth.currentUser) return;
    setLoadingData(true);
    setAccessDenied(false);
    setFeedback(null);
    try {
      const [apts, lds] = await Promise.all([fetchAdminAppointments(), fetchAdminLeads()]);
      setAppointments(apts);
      setLeads(lds);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient')) {
        setAccessDenied(true);
      } else {
        setFeedback('Não foi possível carregar os registros agora. Tente atualizar.');
      }
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (open && authReady && user) {
      void loadAdminData();
    }
  }, [open, authReady, user, loadAdminData]);

  if (!open) return null;

  const handleLogin = async () => {
    setFeedback(null);
    try {
      await signInClinicAdmin();
    } catch {
      setFeedback('Login cancelado ou bloqueado pelo navegador. Tente novamente.');
    }
  };

  const handleLogout = async () => {
    await signOutClinicAdmin();
    setAppointments([]);
    setLeads([]);
    setAccessDenied(false);
  };

  const handleAppointmentStatusChange = async (apt: AppointmentRecord, nextStatus: AppointmentStatus) => {
    setFeedback(null);
    try {
      await updateAppointmentStatus(apt, nextStatus);
      setAppointments((prev) =>
        prev.map((item) => (item.id === apt.id ? { ...item, status: nextStatus } : item))
      );
      if (nextStatus === 'cancelado') {
        setFeedback('Agendamento cancelado e horário liberado novamente na agenda pública.');
      }
    } catch {
      setFeedback('Erro ao atualizar status do agendamento.');
    }
  };

  const handleDeleteAppointment = async (apt: AppointmentRecord) => {
    setFeedback(null);
    try {
      await deleteAppointmentAndSlots(apt);
      setAppointments((prev) => prev.filter((item) => item.id !== apt.id));
      setConfirmDeleteId(null);
      setFeedback('Agendamento removido (LGPD) e horários liberados.');
    } catch {
      setFeedback('Erro ao excluir agendamento.');
    }
  };

  const handleLeadStatusChange = async (leadId: string, nextStatus: LeadStatus) => {
    setFeedback(null);
    try {
      await updateLeadStatus(leadId, nextStatus);
      setLeads((prev) =>
        prev.map((item) => (item.id === leadId ? { ...item, status: nextStatus } : item))
      );
    } catch {
      setFeedback('Erro ao atualizar status do lead.');
    }
  };

  const handleDeleteLead = async (leadId: string) => {
    setFeedback(null);
    try {
      await deleteLeadRecord(leadId);
      setLeads((prev) => prev.filter((item) => item.id !== leadId));
      setConfirmDeleteId(null);
      setFeedback('Lead excluído com sucesso (LGPD).');
    } catch {
      setFeedback('Erro ao excluir lead.');
    }
  };

  const handleSaveDurations = async () => {
    setSavingDurations(true);
    setFeedback(null);
    try {
      await saveServiceDurations(draftDurations);
      onDurationsUpdated(draftDurations);
      setFeedback('Durações padrão atualizadas na agenda pública.');
    } catch {
      setFeedback('Erro ao salvar durações dos serviços.');
    } finally {
      setSavingDurations(false);
    }
  };

  const filteredAppointments =
    statusFilter === 'todos'
      ? appointments
      : appointments.filter((a) => a.status === statusFilter);

  const filteredLeads =
    statusFilter === 'todos' ? leads : leads.filter((l) => l.status === statusFilter);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#080e09]/80 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-5xl max-h-[90vh] flex flex-col bg-[#fbf8f2] border border-[#dfd6c3] text-[#1f261d] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 bg-[#1d2b1f] text-[#f6f1e7]">
          <div className="flex items-center gap-3 min-w-0">
            <Lock className="w-4 h-4 text-[#c9a45c] shrink-0" />
            <h2 id="admin-modal-title" className="font-editorial text-2xl truncate">
              Área da Clínica · Leads e Agendamentos
            </h2>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {user && (
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 text-xs text-[#e3dccb] hover:text-white cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sair</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar painel da clínica"
              className="w-9 h-9 flex items-center justify-center border border-white/20 text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {!authReady ? (
            <p className="text-sm text-[#576054] py-12 text-center">Verificando sessão...</p>
          ) : !user ? (
            <div className="max-w-md mx-auto py-12 text-center space-y-5">
              <h3 className="font-editorial text-3xl text-[#1d2b1f]">Acesso restrito à equipe</h3>
              <p className="text-sm text-[#4a5247] leading-relaxed">
                A listagem de agendamentos, leads e configurações de duração é protegida por
                autenticação e regras de banco de dados (LGPD). Entre com a conta Google autorizada da
                Clínica Vet do Vale.
              </p>
              <button
                type="button"
                onClick={handleLogin}
                className="inline-flex items-center justify-center bg-[#1d2b1f] text-[#f6f1e7] text-sm font-semibold px-7 py-3.5 hover:bg-[#2a3e2d] transition-colors cursor-pointer"
              >
                Entrar com Google
              </button>
              {feedback && <p className="text-xs text-[#8f2424]">{feedback}</p>}
            </div>
          ) : accessDenied ? (
            <div className="max-w-md mx-auto py-12 text-center space-y-4">
              <h3 className="font-editorial text-3xl text-[#1d2b1f]">Conta sem permissão</h3>
              <p className="text-sm text-[#4a5247] leading-relaxed">
                A conta <strong>{user.email}</strong> não está cadastrada como administradora da
                Clínica Vet do Vale. Por segurança (LGPD), os dados pessoais permanecem bloqueados.
              </p>
              <button
                type="button"
                onClick={handleLogout}
                className="px-6 py-2.5 border border-[#c9c0a8] text-sm font-medium text-[#1d2b1f] hover:bg-[#efe8d8] cursor-pointer"
              >
                Trocar de conta
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Controls row */}
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#dfd6c3]">
                <div className="flex items-center gap-1 p-1 bg-[#efe8d8] border border-[#dfd6c3]">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('agendamentos');
                      setStatusFilter('todos');
                    }}
                    className={`px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      activeTab === 'agendamentos'
                        ? 'bg-[#1d2b1f] text-[#f6f1e7]'
                        : 'text-[#394137] hover:text-[#1d2b1f]'
                    }`}
                  >
                    Agendamentos ({appointments.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('leads');
                      setStatusFilter('todos');
                    }}
                    className={`px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      activeTab === 'leads'
                        ? 'bg-[#1d2b1f] text-[#f6f1e7]'
                        : 'text-[#394137] hover:text-[#1d2b1f]'
                    }`}
                  >
                    Leads ({leads.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('duracoes')}
                    className={`px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      activeTab === 'duracoes'
                        ? 'bg-[#1d2b1f] text-[#f6f1e7]'
                        : 'text-[#394137] hover:text-[#1d2b1f]'
                    }`}
                  >
                    Durações dos serviços
                  </button>
                </div>

                <div className="flex items-center gap-2.5">
                  {activeTab !== 'duracoes' && (
                    <>
                      <select
                        aria-label="Filtrar por status"
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="px-3 py-2 border border-[#c9c0a8] bg-white text-xs text-[#1f261d]"
                      >
                        <option value="todos">Todos os status</option>
                        {activeTab === 'agendamentos'
                          ? (Object.keys(APPOINTMENT_STATUS_LABELS) as AppointmentStatus[]).map((k) => (
                              <option key={k} value={k}>
                                {APPOINTMENT_STATUS_LABELS[k]}
                              </option>
                            ))
                          : (Object.keys(LEAD_STATUS_LABELS) as LeadStatus[]).map((k) => (
                              <option key={k} value={k}>
                                {LEAD_STATUS_LABELS[k]}
                              </option>
                            ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => {
                          if (activeTab === 'agendamentos') {
                            triggerCsvDownload(
                              'agendamentos-vet-do-vale.csv',
                              [
                                'ID',
                                'Nome',
                                'WhatsApp',
                                'Serviço',
                                'Duração (min)',
                                'Data',
                                'Hora',
                                'Origem',
                                'Status',
                                'LGPD',
                                'Criado em',
                              ],
                              filteredAppointments.map((a) => [
                                a.id,
                                a.name,
                                formatWhatsappDisplay(a.whatsapp),
                                a.service,
                                String(a.durationMinutes),
                                formatDatePtBr(a.date),
                                a.time,
                                a.source,
                                APPOINTMENT_STATUS_LABELS[a.status],
                                a.lgpdConsent ? `Sim (${a.lgpdConsentVersion})` : 'Não',
                                formatTimestampPtBr(a.createdAt),
                              ])
                            );
                          } else {
                            triggerCsvDownload(
                              'leads-vet-do-vale.csv',
                              [
                                'ID',
                                'Nome',
                                'WhatsApp',
                                'Interesse',
                                'Origem',
                                'Status',
                                'LGPD',
                                'Criado em',
                              ],
                              filteredLeads.map((l) => [
                                l.id,
                                l.name,
                                formatWhatsappDisplay(l.whatsapp),
                                l.serviceInterest,
                                l.source,
                                LEAD_STATUS_LABELS[l.status],
                                l.lgpdConsent ? `Sim (${l.lgpdConsentVersion})` : 'Não',
                                formatTimestampPtBr(l.createdAt),
                              ])
                            );
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#c9c0a8] bg-white text-xs font-medium text-[#1d2b1f] hover:bg-[#efe8d8] cursor-pointer whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Exportar CSV</span>
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => void loadAdminData()}
                    disabled={loadingData}
                    className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#c9c0a8] bg-white text-xs font-medium text-[#1d2b1f] hover:bg-[#efe8d8] cursor-pointer whitespace-nowrap disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
                    <span>Atualizar</span>
                  </button>
                </div>
              </div>

              {feedback && (
                <p className="text-xs bg-white border border-[#dfd6c3] px-4 py-2.5 text-[#1d2b1f]">
                  {feedback}
                </p>
              )}

              {/* Appointments Table */}
              {activeTab === 'agendamentos' && (
                <div className="overflow-x-auto bg-white border border-[#dfd6c3]">
                  {loadingData ? (
                    <p className="p-8 text-sm text-[#576054] text-center">Carregando agendamentos...</p>
                  ) : filteredAppointments.length === 0 ? (
                    <p className="p-8 text-sm text-[#576054] text-center">
                      Nenhum agendamento registrado ainda para este filtro.
                    </p>
                  ) : (
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-[#dfd6c3] bg-[#f6f1e7] text-xs text-[#4a5247]">
                          <th className="py-3 px-4 font-semibold">Tutor e WhatsApp</th>
                          <th className="py-3 px-4 font-semibold">Serviço</th>
                          <th className="py-3 px-4 font-semibold">Data e hora</th>
                          <th className="py-3 px-4 font-semibold">Origem / LGPD</th>
                          <th className="py-3 px-4 font-semibold">Status</th>
                          <th className="py-3 px-4 font-semibold text-right">Ações</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#ece5d5]">
                        {filteredAppointments.map((apt) => (
                          <tr key={apt.id} className="hover:bg-[#fbf8f2]">
                            <td className="py-3.5 px-4">
                              <p className="font-semibold text-[#1d2b1f]">{apt.name}</p>
                              <a
                                href={`https://wa.me/${apt.whatsapp}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs text-[#1a8f48] hover:underline tabular-nums mt-0.5"
                              >
                                <span>{formatWhatsappDisplay(apt.whatsapp)}</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            </td>
                            <td className="py-3.5 px-4">
                              <p className="font-medium text-[#1d2b1f]">{apt.service}</p>
                              <p className="text-xs text-[#636c60] tabular-nums">
                                {apt.durationMinutes} min
                              </p>
                            </td>
                            <td className="py-3.5 px-4 tabular-nums">
                              <p className="font-medium text-[#1d2b1f]">
                                {formatDatePtBr(apt.date)} · {apt.time}
                              </p>
                              <p className="text-xs text-[#636c60]">
                                Criado: {formatTimestampPtBr(apt.createdAt)}
                              </p>
                            </td>
                            <td className="py-3.5 px-4 text-xs text-[#4a5247]">
                              <p>{apt.source}</p>
                              <p className="text-[#1a8f48] mt-0.5">
                                LGPD aceita ({apt.lgpdConsentVersion})
                              </p>
                            </td>
                            <td className="py-3.5 px-4">
                              <select
                                aria-label={`Status de ${apt.name}`}
                                value={apt.status}
                                onChange={(e) =>
                                  void handleAppointmentStatusChange(
                                    apt,
                                    e.target.value as AppointmentStatus
                                  )
                                }
                                className="px-2.5 py-1.5 border border-[#c9c0a8] bg-white text-xs text-[#1d2b1f]"
                              >
                                {(Object.keys(APPOINTMENT_STATUS_LABELS) as AppointmentStatus[]).map(
                                  (st) => (
                                    <option key={st} value={st}>
                                      {APPOINTMENT_STATUS_LABELS[st]}
                                    </option>
                                  )
                                )}
                              </select>
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              {confirmDeleteId === apt.id ? (
                                <div className="inline-flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteAppointment(apt)}
                                    className="text-xs font-semibold text-[#8f2424] hover:underline cursor-pointer"
                                  >
                                    Confirmar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="text-xs text-[#576054] hover:underline cursor-pointer"
                                  >
                                    Cancelar
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(apt.id)}
                                  aria-label={`Excluir agendamento de ${apt.name}`}
                                  className="p-2 text-[#697265] hover:text-[#8f2424] cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}

              {/* Leads Table */}
              {activeTab === 'leads' && (
                <div className="overflow-x-auto bg-white border border-[#dfd6c3]">
                  {loadingData ? (
                    <p className="p-8 text-sm text-[#576054] text-center">Carregando leads...</p>
                  ) : filteredLeads.length === 0 ? (
                    <p className="p-8 text-sm text-[#576054] text-center">
                      Nenhum lead capturado ainda para este filtro.
                    </p>
                  ) : (
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-[#dfd6c3] bg-[#f6f1e7] text-xs text-[#4a5247]">
                          <th className="py-3 px-4 font-semibold">Nome e WhatsApp</th>
                          <th className="py-3 px-4 font-semibold">Interesse</th>
                          <th className="py-3 px-4 font-semibold">Origem e criação</th>
                          <th className="py-3 px-4 font-semibold">LGPD</th>
                          <th className="py-3 px-4 font-semibold">Status</th>
                          <th className="py-3 px-4 font-semibold text-right">Ações</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#ece5d5]">
                        {filteredLeads.map((lead) => (
                          <tr key={lead.id} className="hover:bg-[#fbf8f2]">
                            <td className="py-3.5 px-4">
                              <p className="font-semibold text-[#1d2b1f]">{lead.name}</p>
                              <a
                                href={`https://wa.me/${lead.whatsapp}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs text-[#1a8f48] hover:underline tabular-nums mt-0.5"
                              >
                                <span>{formatWhatsappDisplay(lead.whatsapp)}</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            </td>
                            <td className="py-3.5 px-4 text-[#1d2b1f]">{lead.serviceInterest}</td>
                            <td className="py-3.5 px-4 text-xs text-[#4a5247] tabular-nums">
                              <p>{lead.source}</p>
                              <p className="text-[#697265] mt-0.5">
                                {formatTimestampPtBr(lead.createdAt)}
                              </p>
                            </td>
                            <td className="py-3.5 px-4 text-xs text-[#1a8f48]">
                              Aceita ({lead.lgpdConsentVersion})
                            </td>
                            <td className="py-3.5 px-4">
                              <select
                                aria-label={`Status de ${lead.name}`}
                                value={lead.status}
                                onChange={(e) =>
                                  void handleLeadStatusChange(lead.id, e.target.value as LeadStatus)
                                }
                                className="px-2.5 py-1.5 border border-[#c9c0a8] bg-white text-xs text-[#1d2b1f]"
                              >
                                {(Object.keys(LEAD_STATUS_LABELS) as LeadStatus[]).map((st) => (
                                  <option key={st} value={st}>
                                    {LEAD_STATUS_LABELS[st]}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              {confirmDeleteId === lead.id ? (
                                <div className="inline-flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteLead(lead.id)}
                                    className="text-xs font-semibold text-[#8f2424] hover:underline cursor-pointer"
                                  >
                                    Confirmar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="text-xs text-[#576054] hover:underline cursor-pointer"
                                  >
                                    Cancelar
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(lead.id)}
                                  aria-label={`Excluir lead ${lead.name}`}
                                  className="p-2 text-[#697265] hover:text-[#8f2424] cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}

              {/* Editable Service Durations */}
              {activeTab === 'duracoes' && (
                <div className="bg-white border border-[#dfd6c3] p-6 max-w-xl space-y-5">
                  <div>
                    <h3 className="font-editorial text-2xl text-[#1d2b1f]">
                      Durações padrão dos serviços
                    </h3>
                    <p className="text-sm text-[#4a5247] mt-1 leading-relaxed">
                      Ajuste o tempo reservado na agenda para cada serviço. As alterações valem
                      imediatamente para novos agendamentos.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {SERVICES.map((svc: ServiceName) => (
                      <div key={svc}>
                        <label
                          htmlFor={`duracao-${svc}`}
                          className="block text-xs font-semibold text-[#2d362b] mb-1.5"
                        >
                          {svc}
                        </label>
                        <select
                          id={`duracao-${svc}`}
                          value={draftDurations[svc]}
                          onChange={(e) =>
                            setDraftDurations((prev) => ({
                              ...prev,
                              [svc]: Number(e.target.value),
                            }))
                          }
                          className="w-full px-3.5 py-2.5 border border-[#c9c0a8] bg-white text-sm text-[#1d2b1f] tabular-nums"
                        >
                          {VALID_DURATIONS.map((mins) => (
                            <option key={mins} value={mins}>
                              {mins} minutos
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleSaveDurations()}
                    disabled={savingDurations}
                    className="inline-flex items-center gap-2 bg-[#1d2b1f] text-[#f6f1e7] text-sm font-semibold px-6 py-3 hover:bg-[#2a3e2d] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>{savingDurations ? 'Salvando...' : 'Salvar durações'}</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
