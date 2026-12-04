
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';

const firebaseConfig = {
  apiKey: "AIzaSyAHlKyAE2HUqaV-Dl55NhoDiSsNSbg6eDc",
  authDomain: "dietai24-f983c.firebaseapp.com",
  projectId: "dietai24-f983c",
  storageBucket: "dietai24-f983c.firebasestorage.app",
  messagingSenderId: "287858028925",
  appId: "1:287858028925:web:b1b4616c0f0f545bd55c14",
  measurementId: "G-FZNB70SMJR"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);

export default app;
