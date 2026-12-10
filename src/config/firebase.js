import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  initializeFirestore,
  getFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';

export const firebaseConfig = {
  apiKey: "AIzaSyD9QBP4I5Y_FEvOUAUC_skapp7aw1ZkAkI",
  authDomain: "medilink-offline.firebaseapp.com",
  projectId: "medilink-offline",
  storageBucket: "medilink-offline.firebasestorage.app",
  messagingSenderId: "584323181161",
  appId: "1:584323181161:web:c9110303d423a33c2e50f8",
};

const isBrowserRuntime =
  typeof window !== 'undefined' && typeof indexedDB !== 'undefined';

let firebaseApp = null;
let firestoreDb = null;

if (isBrowserRuntime) {
  try {
    firebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    try {
      firestoreDb = initializeFirestore(firebaseApp, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      });
    } catch (initErr) {
      // Fall back to existing Firestore instance (e.g., hot reload) or in-memory cache
      try {
        firestoreDb = getFirestore(firebaseApp);
      } catch (_fallbackErr) {
        firestoreDb = null;
      }
    }
  } catch (_appErr) {
    firebaseApp = null;
    firestoreDb = null;
  }
}

/**
 * Returns the initialized Firestore database instance in browser contexts,
 * or null in Node.js test environments / unsupported runtimes.
 */
export function getFirestoreDb() {
  return firestoreDb;
}

export const app = firebaseApp;
export const db = firestoreDb;
export default { app: firebaseApp, db: firestoreDb, firebaseConfig, getFirestoreDb };
