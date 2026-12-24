// Copy these Web App values from Firebase Console > Project settings > General > Your apps.
// Replace only the placeholder strings below. Do not paste an Admin SDK key here.
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyDmtDouZo4TAqZ37uQsy6mTp6puTLn6HpI",
  authDomain: "infinity-match-b962d.firebaseapp.com",
  projectId: "infinity-match-b962d",
  storageBucket: "infinity-match-b962d.firebasestorage.app",
  messagingSenderId: "454753725836",
  appId: "1:454753725836:web:60587cbbd5dcb076637aa9",
  measurementId: "G-SRHEF1B7NM"
};

export const firebaseApp = initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);

// A future module under js/ can import Auth with: import { auth } from "./firebase-config.js";


