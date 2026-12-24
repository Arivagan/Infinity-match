// Firebase Authentication helpers for the browser-only game.
// This module intentionally contains no database or cloud-save code.
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup as firebaseSignInWithPopup,
  signOut as firebaseSignOut,
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { auth } from "./firebase-config.js";

const googleProvider = new GoogleAuthProvider();

// The UI module owns messages and visual states, so errors are returned to it.
// Firebase error objects are never logged and configuration is never exposed.
export function observeAuthState(onChange, onError) {
  return onAuthStateChanged(auth, onChange, onError);
}

export async function signInWithGoogle() {
  const result = await firebaseSignInWithPopup(auth, googleProvider);
  return result.user;
}

export function signOutFromGoogle() {
  return firebaseSignOut(auth);
}
