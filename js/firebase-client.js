import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/11.1.0/firebase-auth.js';
import { getFirestore } from 'https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js';

/**
 * Cole aqui o objeto firebaseConfig do seu projeto no Firebase Console:
 * Configurações do Projeto -> Seus aplicativos -> App da Web (</>)
 */
const firebaseConfig = {
  apiKey: "AIzaSyAeB8NjABbe8Xi2Ea1zXshooeTrestu6u4",
  authDomain: "quintaldacidade-30563.firebaseapp.com",
  projectId: "quintaldacidade-30563",
  storageBucket: "quintaldacidade-30563.firebasestorage.app",
  messagingSenderId: "700789172238",
  appId: "1:700789172238:web:94a696687ef1746a9eb45f",
  measurementId: "G-1LG3GE029W"
};

export function isFirebaseConfigured() {
  return (
    Boolean(firebaseConfig.apiKey) &&
    !firebaseConfig.apiKey.includes('SUA-API-KEY') &&
    Boolean(firebaseConfig.projectId) &&
    !firebaseConfig.projectId.includes('SEU-PROJETO')
  );
}

export const app = isFirebaseConfigured() ? initializeApp(firebaseConfig) : null;
export const auth = app ? getAuth(app) : null;
export const db = app ? getFirestore(app) : null;
