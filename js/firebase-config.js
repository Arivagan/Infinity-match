// Copy these Web App values from Firebase Console > Project settings > General > Your apps.
// Replace only the placeholder strings below. Do not paste an Admin SDK key here.
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

const firebaseConfig = {
  apiKey: "PASTE_WEB_APP_API_KEY_HERE",
  authDomain: "PASTE_AUTH_DOMAIN_HERE",
  projectId: "PASTE_PROJECT_ID_HERE",
  appId: "PASTE_WEB_APP_APP_ID_HERE",
};

export const firebaseApp = initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);

// A future module under js/ can import Auth with: import { auth } from "./firebase-config.js";
