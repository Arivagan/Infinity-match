import {
  observeAuthState,
  signInWithGoogle,
  signOutFromGoogle,
} from "./auth.js";
import { getOrCreatePlayerProfile } from "./player-data.js";

const card = document.querySelector("#pilot-access");
const stateLabel = document.querySelector("#auth-state");
const signedOutView = document.querySelector("#auth-signed-out");
const signedInView = document.querySelector("#auth-signed-in");
const signInButton = document.querySelector("#google-sign-in");
const signInLabel = document.querySelector("#google-button-label");
const signOutButton = document.querySelector("#google-sign-out");
const message = document.querySelector("#auth-message");
const displayName = document.querySelector("#auth-display-name");
const playerId = document.querySelector("#auth-uid");
const photo = document.querySelector("#auth-photo");
const avatarFallback = document.querySelector("#auth-avatar-fallback");

let operation = null;
let activeUser = null;
let profileLoaded = false;
let profileLoading = false;
let profileErrorUid = null;
let authVersion = 0;

function setMessage(text, tone = "info") {
  message.textContent = text;
  message.dataset.tone = tone;
}

function setBusy(nextOperation) {
  operation = nextOperation;
  const isBusy = Boolean(operation);
  card.setAttribute("aria-busy", String(isBusy));
  signInButton.disabled = isBusy;
  signOutButton.disabled = isBusy;

  if (operation === "sign-in") {
    signInLabel.textContent = "Connecting…";
    stateLabel.textContent = "CONNECTING";
    card.classList.add("is-busy");
  } else if (operation === "sign-out") {
    stateLabel.textContent = "SIGNING OUT";
    card.classList.add("is-busy");
  } else {
    signInLabel.textContent = "Sign in with Google";
    card.classList.remove("is-busy");
  }
}

function setSignedOut() {
  signedOutView.hidden = false;
  signedInView.hidden = true;
  card.classList.remove("is-authenticated");
  stateLabel.textContent = "OFFLINE";
}

function getInitials(name) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "P";
  return Array.from(parts.slice(0, 2), (part) => Array.from(part)[0]).join("").toUpperCase();
}

function showProfilePhoto(user, name) {
  photo.hidden = true;
  avatarFallback.hidden = false;
  avatarFallback.textContent = getInitials(name);
  photo.removeAttribute("src");

  if (!user.photoURL) return;

  // Google profile images are optional; keep a readable initials fallback.
  photo.onload = () => {
    photo.hidden = false;
    avatarFallback.hidden = true;
  };
  photo.onerror = () => {
    photo.hidden = true;
    avatarFallback.hidden = false;
  };
  photo.src = user.photoURL;
}

function setSignedIn(user) {
  const name = user.displayName?.trim() || "Infinity Match Pilot";
  displayName.textContent = name;
  playerId.textContent = user.uid;
  showProfilePhoto(user, name);
  signedOutView.hidden = true;
  signedInView.hidden = false;
  card.classList.add("is-authenticated");
  stateLabel.textContent = "ONLINE";
}

function publishPlayerEvent(name, detail = {}) {
  window.dispatchEvent(new CustomEvent(`infinity:${name}`, { detail }));
}

function getProfileLoadErrorMessage(error) {
  if (!navigator.onLine || error?.code === "unavailable" || error?.code === "deadline-exceeded") {
    return "Cloud progress is unavailable offline. You can keep playing; sync will retry when you reconnect.";
  }

  return "Cloud progress could not be loaded. You can keep playing locally; no saved progress was replaced.";
}

async function loadActivePlayerProfile(user, version = authVersion) {
  if (profileLoading || activeUser?.uid !== user.uid) return;

  profileLoading = true;
  profileLoaded = false;
  profileErrorUid = null;
  setSignedIn(user);
  setBusy("profile");
  stateLabel.textContent = "SYNCING";
  setMessage("Loading saved pilot progress…");
  publishPlayerEvent("player-profile-unavailable", { uid: user.uid, loading: true });

  try {
    const profile = await getOrCreatePlayerProfile(user);
    if (version !== authVersion || activeUser?.uid !== user.uid) return;

    profileLoaded = true;
    profileErrorUid = null;
    setBusy(null);
    setSignedIn(user);
    setMessage("Saved pilot progress loaded.", "success");
    publishPlayerEvent("player-profile-ready", {
      uid: user.uid,
      progress: profile.progress,
    });
  } catch (error) {
    if (version !== authVersion || activeUser?.uid !== user.uid) return;

    profileLoaded = false;
    profileErrorUid = user.uid;
    setBusy(null);
    setSignedIn(user);
    stateLabel.textContent = navigator.onLine ? "LOCAL ONLY" : "OFFLINE";
    setMessage(getProfileLoadErrorMessage(error), "error");
    publishPlayerEvent("player-profile-unavailable", { uid: user.uid });
  } finally {
    if (version === authVersion) profileLoading = false;
  }
}

function friendlyError(error) {
  switch (error?.code) {
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return "Sign-in was cancelled. You can reconnect whenever you’re ready.";
    case "auth/popup-blocked":
      return "Your browser blocked the sign-in window. Allow popups and try again.";
    case "auth/unauthorized-domain":
      return "This site is not authorized for Google sign-in yet. Check Firebase’s authorized domains.";
    case "auth/operation-not-allowed":
      return "Google sign-in is not enabled for this Firebase project yet.";
    case "auth/network-request-failed":
      return "A network issue interrupted sign-in. Check your connection and try again.";
    case "auth/account-exists-with-different-credential":
      return "This account uses another sign-in method. Contact the game administrator for help.";
    default:
      return "Google sign-in could not be completed. Please try again.";
  }
}

signInButton.addEventListener("click", async () => {
  setBusy("sign-in");
  setMessage("Opening secure Google sign-in…");

  try {
    const user = await signInWithGoogle();
    setSignedIn(user);
    if (profileLoaded && activeUser?.uid === user.uid) {
      setBusy(null);
      setMessage("Saved pilot progress loaded.", "success");
    } else if (profileErrorUid === user.uid) {
      stateLabel.textContent = navigator.onLine ? "LOCAL ONLY" : "OFFLINE";
    } else {
      stateLabel.textContent = "SYNCING";
      setMessage("Google connected. Loading saved pilot progress…");
    }
  } catch (error) {
    setBusy(null);
    setSignedOut();
    const cancelled =
      error?.code === "auth/popup-closed-by-user" ||
      error?.code === "auth/cancelled-popup-request";
    setMessage(friendlyError(error), cancelled ? "info" : "error");
  }
});

signOutButton.addEventListener("click", async () => {
  setBusy("sign-out");
  setMessage("Signing out of this pilot profile…");

  try {
    await signOutFromGoogle();
    setSignedOut();
    setMessage("You have signed out.", "success");
  } catch {
    setMessage("Sign-out could not be completed. Please try again.", "error");
  } finally {
    setBusy(null);
  }
});

observeAuthState(
  (user) => {
    if (user) {
      authVersion += 1;
      activeUser = user;
      profileLoading = false;
      void loadActivePlayerProfile(user, authVersion);
    } else {
      authVersion += 1;
      activeUser = null;
      profileLoaded = false;
      profileLoading = false;
      profileErrorUid = null;
      setSignedOut();
      setBusy(null);
      setMessage("Sign in to connect your pilot profile.");
      publishPlayerEvent("player-signed-out");
    }
  },
  () => {
    authVersion += 1;
    activeUser = null;
    profileLoaded = false;
    profileLoading = false;
    profileErrorUid = null;
    setSignedOut();
    setBusy(null);
    setMessage("Pilot session could not be checked. Reload and try again.", "error");
    publishPlayerEvent("player-signed-out");
  },
);

window.addEventListener("online", () => {
  if (activeUser && !profileLoaded && !profileLoading) {
    void loadActivePlayerProfile(activeUser, authVersion);
  }
});

window.addEventListener("infinity:cloud-save-status", (event) => {
  const { uid, status } = event.detail ?? {};
  if (!activeUser || !profileLoaded || uid !== activeUser.uid || operation) return;

  const messages = {
    saving: ["Saving cloud progress…", "info"],
    saved: ["Cloud progress saved.", "success"],
    offline: ["Cloud save is queued until your connection returns. You can keep playing.", "info"],
    error: ["Cloud save failed. Your local game can continue; retry after checking the connection.", "error"],
  };
  const [text, tone] = messages[status] ?? [];
  if (text) setMessage(text, tone);
});
