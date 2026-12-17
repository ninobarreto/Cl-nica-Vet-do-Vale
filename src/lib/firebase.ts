import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  DEFAULT_SERVICE_DURATIONS,
  VALID_DURATIONS,
  type AppointmentSource,
  type AppointmentStatus,
  type LeadServiceInterest,
  type LeadSource,
  type LeadStatus,
  type ServiceDurations,
  type ServiceName,
  type ValidatedBookingPayload,
  type ValidatedLeadPayload,
} from './validation';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function generateSafeDocId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${rand}`;
}

export interface AppointmentRecord {
  id: string;
  name: string;
  whatsapp: string;
  service: ServiceName;
  durationMinutes: number;
  date: string;
  time: string;
  slotIds: string[];
  source: AppointmentSource;
  status: AppointmentStatus;
  lgpdConsent: boolean;
  lgpdConsentVersion: string;
  lgpdPurpose: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface LeadRecord {
  id: string;
  name: string;
  whatsapp: string;
  serviceInterest: LeadServiceInterest;
  source: LeadSource;
  status: LeadStatus;
  lgpdConsent: boolean;
  lgpdConsentVersion: string;
  lgpdPurpose: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export async function fetchServiceDurations(): Promise<ServiceDurations> {
  const path = 'clinic_settings/durations';
  try {
    const snap = await getDoc(doc(db, 'clinic_settings', 'durations'));
    if (!snap.exists()) {
      return { ...DEFAULT_SERVICE_DURATIONS };
    }
    const data = snap.data() as Record<string, unknown>;
    const pick = (firestoreKey: string, serviceKey: ServiceName) => {
      const val = data[firestoreKey];
      return typeof val === 'number' && VALID_DURATIONS.includes(val)
        ? val
        : DEFAULT_SERVICE_DURATIONS[serviceKey];
    };
    return {
      Cardiologista: pick('Cardiologista', 'Cardiologista'),
      Dermatologista: pick('Dermatologista', 'Dermatologista'),
      Ortopedista: pick('Ortopedista', 'Ortopedista'),
      Oftalmologista: pick('Oftalmologista', 'Oftalmologista'),
      Castração: pick('Castracao', 'Castração'),
    };
  } catch (error) {
    // Non-fatal fallback for public page load if doc does not exist yet
    if (error instanceof Error && error.message.includes('offline')) {
      return { ...DEFAULT_SERVICE_DURATIONS };
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveServiceDurations(durations: ServiceDurations): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Usuário não autenticado.');
  const path = 'clinic_settings/durations';
  try {
    await setDoc(doc(db, 'clinic_settings', 'durations'), {
      Cardiologista: durations.Cardiologista,
      Dermatologista: durations.Dermatologista,
      Ortopedista: durations.Ortopedista,
      Oftalmologista: durations.Oftalmologista,
      Castracao: durations.Castração,
      updatedAt: serverTimestamp(),
      updatedBy: uid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchOccupiedSlotIdsForDate(dateStr: string): Promise<Set<string>> {
  const path = 'occupied_slots';
  try {
    const q = query(collection(db, path), where('date', '==', dateStr), limit(60));
    const snap = await getDocs(q);
    const set = new Set<string>();
    snap.forEach((docSnap) => set.add(docSnap.id));
    return set;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createBookingAtomically(
  payload: ValidatedBookingPayload
): Promise<{ appointmentId: string; conflict?: boolean }> {
  const appointmentId = generateSafeDocId('apt');
  const batch = writeBatch(db);

  // Pre-check occupied slots on that date so we give instant feedback before batch commit
  const currentlyOccupied = await fetchOccupiedSlotIdsForDate(payload.date);
  for (const slotId of payload.slotIds) {
    if (currentlyOccupied.has(slotId)) {
      return { appointmentId: '', conflict: true };
    }
  }

  const appointmentRef = doc(db, 'appointments', appointmentId);
  batch.set(appointmentRef, {
    name: payload.name,
    whatsapp: payload.whatsapp,
    service: payload.service,
    durationMinutes: payload.durationMinutes,
    date: payload.date,
    time: payload.time,
    slotIds: payload.slotIds,
    source: payload.source,
    status: 'pendente',
    lgpdConsent: true,
    lgpdConsentVersion: payload.lgpdConsentVersion,
    lgpdPurpose: payload.lgpdPurpose,
    createdAt: serverTimestamp(),
  });

  for (const slotId of payload.slotIds) {
    const timePart = slotId.split('_')[1];
    const formattedTime = `${timePart.slice(0, 2)}:${timePart.slice(2, 4)}`;
    const slotRef = doc(db, 'occupied_slots', slotId);
    batch.set(slotRef, {
      date: payload.date,
      time: formattedTime,
      appointmentId,
      service: payload.service,
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return { appointmentId };
  } catch (error) {
    // If another visitor reserved any of the same slots concurrently, Firestore rules deny update on occupied_slots
    const latestOccupied = await fetchOccupiedSlotIdsForDate(payload.date).catch(() => new Set<string>());
    const hasConflict = payload.slotIds.some((id) => latestOccupied.has(id));
    if (hasConflict) {
      return { appointmentId: '', conflict: true };
    }
    handleFirestoreError(error, OperationType.CREATE, `appointments/${appointmentId}`);
  }
}

export async function createLeadRecord(payload: ValidatedLeadPayload): Promise<string> {
  const leadId = generateSafeDocId('lead');
  const path = `leads/${leadId}`;
  try {
    await setDoc(doc(db, 'leads', leadId), {
      name: payload.name,
      whatsapp: payload.whatsapp,
      serviceInterest: payload.serviceInterest,
      source: payload.source,
      status: 'novo',
      lgpdConsent: true,
      lgpdConsentVersion: payload.lgpdConsentVersion,
      lgpdPurpose: payload.lgpdPurpose,
      createdAt: serverTimestamp(),
    });
    return leadId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchAdminAppointments(): Promise<AppointmentRecord[]> {
  const path = 'appointments';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(150));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AppointmentRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAdminLeads(): Promise<LeadRecord[]> {
  const path = 'leads';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(150));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<LeadRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateAppointmentStatus(
  appointment: AppointmentRecord,
  newStatus: AppointmentStatus
): Promise<void> {
  const path = `appointments/${appointment.id}`;
  try {
    if (newStatus === 'cancelado') {
      const batch = writeBatch(db);
      batch.update(doc(db, 'appointments', appointment.id), {
        status: newStatus,
        updatedAt: serverTimestamp(),
      });
      for (const slotId of appointment.slotIds || []) {
        batch.delete(doc(db, 'occupied_slots', slotId));
      }
      await batch.commit();
      return;
    }

    await updateDoc(doc(db, 'appointments', appointment.id), {
      status: newStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAppointmentAndSlots(appointment: AppointmentRecord): Promise<void> {
  const path = `appointments/${appointment.id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'appointments', appointment.id));
    for (const slotId of appointment.slotIds || []) {
      batch.delete(doc(db, 'occupied_slots', slotId));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateLeadStatus(leadId: string, newStatus: LeadStatus): Promise<void> {
  const path = `leads/${leadId}`;
  try {
    await updateDoc(doc(db, 'leads', leadId), {
      status: newStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteLeadRecord(leadId: string): Promise<void> {
  const path = `leads/${leadId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'leads', leadId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function signInClinicAdmin() {
  return signInWithPopup(auth, googleProvider);
}

export async function signOutClinicAdmin() {
  return signOut(auth);
}
