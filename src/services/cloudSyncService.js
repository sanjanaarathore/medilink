import {
  collection,
  doc,
  setDoc,
  onSnapshot,
  onSnapshotsInSync,
} from 'firebase/firestore';
import { getFirestoreDb } from '../config/firebase.js';
import { getRecord, putRecord } from './dbService.js';
import { STORES } from '../db/schema.js';

export const CLOUD_COLLECTIONS = {
  PATIENTS: 'patients',
  REFERRALS: 'referrals',
  RECEIVED_REFERRALS: 'receivedReferrals',
};

const COLLECTION_TO_STORE = {
  [CLOUD_COLLECTIONS.PATIENTS]: {
    store: STORES.PATIENTS,
    idField: 'patientId',
  },
  [CLOUD_COLLECTIONS.REFERRALS]: {
    store: STORES.REFERRALS_OUTGOING,
    idField: 'referralId',
  },
  [CLOUD_COLLECTIONS.RECEIVED_REFERRALS]: {
    store: STORES.REFERRALS_RECEIVED,
    idField: 'referralId',
  },
};

const stateSubscribers = new Set();
const dataSubscribers = new Set();

let unsubscribers = [];
let listenersStarted = false;
let networkListenersBound = false;

let syncState = {
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine !== false : false,
  isFirestoreReady: false,
  isSyncActive: false,
  isSyncing: false,
  hasPendingWrites: false,
  lastSyncedAt: null,
  lastError: null,
};

function notifyStateSubscribers() {
  const snapshot = { ...syncState };
  stateSubscribers.forEach((cb) => {
    try {
      cb(snapshot);
    } catch {
      // Ignore subscriber errors
    }
  });
}

function updateSyncState(patch) {
  syncState = { ...syncState, ...patch };
  notifyStateSubscribers();
}

function notifyDataSubscribers(collectionName, changedIds = []) {
  const detail = { collection: collectionName, changedIds };
  dataSubscribers.forEach((cb) => {
    try {
      cb(detail);
    } catch {
      // Ignore subscriber errors
    }
  });
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      window.dispatchEvent(new CustomEvent('medilink:cloud-sync', { detail }));
    } catch {
      // Ignore CustomEvent failure in restricted contexts
    }
  }
}

/**
 * Strips `undefined` values recursively so Firestore `setDoc` never rejects
 * records with optional undefined properties.
 */
export function sanitizeForFirestore(record) {
  if (!record || typeof record !== 'object') return record;
  return JSON.parse(JSON.stringify(record));
}

function getRecordTimestamp(record) {
  if (!record || typeof record !== 'object') return 0;
  const candidate =
    record.updatedAt ||
    record.receivedAt ||
    record.createdAt ||
    record.lastUpdated ||
    0;
  const ms = typeof candidate === 'number' ? candidate : Date.parse(candidate);
  return Number.isFinite(ms) ? ms : 0;
}

function shouldApplyRemoteRecord(localRecord, remoteRecord) {
  if (!localRecord) return true;
  const remoteTs = getRecordTimestamp(remoteRecord);
  const localTs = getRecordTimestamp(localRecord);
  if (remoteTs > localTs) return true;
  if (remoteTs === localTs) {
    // Merge if remote carries envelope/status updates missing locally
    if (!localRecord.sealedEnvelope && remoteRecord.sealedEnvelope) return true;
    if (localRecord.status !== remoteRecord.status) return true;
    if (localRecord.triageStatus !== remoteRecord.triageStatus) return true;
  }
  return false;
}

function bindNetworkListeners() {
  if (networkListenersBound || typeof window === 'undefined') return;
  networkListenersBound = true;

  const handleOnline = () => {
    updateSyncState({
      isOnline: true,
      lastError: null,
      isSyncActive: listenersStarted && Boolean(getFirestoreDb()),
    });
  };
  const handleOffline = () => {
    updateSyncState({
      isOnline: false,
      isSyncActive: false,
      isSyncing: false,
    });
  };

  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);
}

/**
 * Writes a single record to Firestore non-blockingly using { merge: true }.
 * Safe to invoke in Node.js tests or while offline; never throws or logs PII.
 */
async function syncRecordToCollection(collectionName, docId, record) {
  if (typeof window === 'undefined' || !docId || !record) return false;
  const db = getFirestoreDb();
  if (!db) return false;

  const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
  updateSyncState({
    isSyncing: isOnline,
    hasPendingWrites: true,
  });

  try {
    const payload = sanitizeForFirestore({
      ...record,
      cloudSyncedAt: new Date().toISOString(),
    });
    const ref = doc(db, collectionName, String(docId));
    await setDoc(ref, payload, { merge: true });
    updateSyncState({
      isSyncing: false,
      hasPendingWrites: false,
      lastSyncedAt: new Date().toISOString(),
      lastError: null,
      isSyncActive: typeof navigator === 'undefined' || navigator.onLine !== false,
    });
    return true;
  } catch (err) {
    updateSyncState({
      isSyncing: false,
      lastError: err?.code || err?.message || 'Cloud sync write deferred',
    });
    return false;
  }
}

export function syncPatientToCloud(patient) {
  if (!patient?.patientId) return Promise.resolve(false);
  return syncRecordToCollection(CLOUD_COLLECTIONS.PATIENTS, patient.patientId, patient);
}

export function syncOutgoingReferralToCloud(referral) {
  if (!referral?.referralId) return Promise.resolve(false);
  return syncRecordToCollection(CLOUD_COLLECTIONS.REFERRALS, referral.referralId, referral);
}

export function syncReceivedReferralToCloud(receivedReferral) {
  if (!receivedReferral?.referralId) return Promise.resolve(false);
  return syncRecordToCollection(
    CLOUD_COLLECTIONS.RECEIVED_REFERRALS,
    receivedReferral.referralId,
    receivedReferral
  );
}

async function mergeSnapshotIntoIndexedDb(collectionName, snapshot) {
  const mapping = COLLECTION_TO_STORE[collectionName];
  if (!mapping) return;

  const changedIds = [];
  const docChanges = snapshot.docChanges ? snapshot.docChanges() : [];

  for (const change of docChanges) {
    if (change.type === 'removed') continue;
    const data = change.doc.data();
    const id = data?.[mapping.idField] || change.doc.id;
    if (!id) continue;

    try {
      const existing = await getRecord(mapping.store, id);
      const normalized = {
        ...data,
        [mapping.idField]: id,
      };
      if (shouldApplyRemoteRecord(existing, normalized)) {
        await putRecord(mapping.store, normalized);
        changedIds.push(id);
      }
    } catch {
      // IndexedDB merge error for single record should not abort remaining updates
    }
  }

  if (changedIds.length > 0) {
    notifyDataSubscribers(collectionName, changedIds);
  }
}

/**
 * Starts real-time Firestore snapshot listeners for `patients`, `referrals`,
 * and `receivedReferrals`, merging remote updates into IndexedDB.
 * Safe no-op in Node.js test environments.
 */
export function startCloudSyncListeners() {
  bindNetworkListeners();

  if (typeof window === 'undefined' || typeof indexedDB === 'undefined') {
    return () => {};
  }

  if (listenersStarted) {
    return stopCloudSyncListeners;
  }

  const db = getFirestoreDb();
  if (!db) {
    updateSyncState({
      isFirestoreReady: false,
      isSyncActive: false,
    });
    return () => {};
  }

  listenersStarted = true;
  const onlineNow = typeof navigator === 'undefined' || navigator.onLine !== false;
  updateSyncState({
    isOnline: onlineNow,
    isFirestoreReady: true,
    isSyncActive: onlineNow,
    lastError: null,
  });

  const collectionNames = [
    CLOUD_COLLECTIONS.PATIENTS,
    CLOUD_COLLECTIONS.REFERRALS,
    CLOUD_COLLECTIONS.RECEIVED_REFERRALS,
  ];

  unsubscribers = collectionNames.map((colName) => {
    const colRef = collection(db, colName);
    return onSnapshot(
      colRef,
      { includeMetadataChanges: true },
      (snapshot) => {
        const hasPending = Boolean(snapshot.metadata?.hasPendingWrites);
        const fromCache = Boolean(snapshot.metadata?.fromCache);
        const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;

        updateSyncState({
          isOnline,
          isFirestoreReady: true,
          isSyncActive: isOnline,
          hasPendingWrites: hasPending,
          isSyncing: isOnline && hasPending,
          lastError: null,
          ...(isOnline && !fromCache ? { lastSyncedAt: new Date().toISOString() } : {}),
        });

        void mergeSnapshotIntoIndexedDb(colName, snapshot);
      },
      (err) => {
        updateSyncState({
          isSyncActive: false,
          isSyncing: false,
          lastError: err?.code || err?.message || 'Firestore listener error',
        });
      }
    );
  });

  try {
    const unsubInSync = onSnapshotsInSync(db, () => {
      const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
      updateSyncState({
        isOnline,
        isSyncActive: isOnline,
        isSyncing: false,
        hasPendingWrites: false,
        ...(isOnline ? { lastSyncedAt: new Date().toISOString() } : {}),
      });
    });
    unsubscribers.push(unsubInSync);
  } catch {
    // Optional helper
  }

  return stopCloudSyncListeners;
}

export function stopCloudSyncListeners() {
  unsubscribers.forEach((unsub) => {
    try {
      if (typeof unsub === 'function') unsub();
    } catch {
      // Ignore cleanup error
    }
  });
  unsubscribers = [];
  listenersStarted = false;
  updateSyncState({
    isSyncActive: false,
    isSyncing: false,
  });
}

export function getCloudSyncState() {
  return { ...syncState };
}

export function subscribeCloudSyncState(callback) {
  if (typeof callback !== 'function') return () => {};
  stateSubscribers.add(callback);
  callback({ ...syncState });
  return () => {
    stateSubscribers.delete(callback);
  };
}

export function subscribeCloudUpdates(callback) {
  if (typeof callback !== 'function') return () => {};
  dataSubscribers.add(callback);
  return () => {
    dataSubscribers.delete(callback);
  };
}
