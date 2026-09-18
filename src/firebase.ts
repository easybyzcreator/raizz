import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyCPA9Y_bWf1nnRBvh82_XD4cDuNEpWjW9s",
  authDomain: "app-raizz.firebaseapp.com",
  projectId: "app-raizz",
  storageBucket: "app-raizz.firebasestorage.app",
  messagingSenderId: "606558137187",
  appId: "1:606558137187:web:ff59c28a5a80ae7af10156",
  measurementId: "G-GQW20ZH42V"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
