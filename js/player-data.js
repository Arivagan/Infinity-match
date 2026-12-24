// Firestore access for player identity and durable level progress.
// This browser service never stores authentication secrets or email addresses.
import {
  doc,
  getFirestore,
  runTransaction,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { firebaseApp } from "./firebase-config.js";
import { levels } from "./levels.js";

const database = getFirestore(firebaseApp);
const playerCollection = "players";
const highestLevel = levels.length;

function clampLevel(value, fallback = 1) {
  if (!Number.isInteger(value)) return fallback;
  return Math.min(highestLevel, Math.max(1, value));
}

/** Return safe progress values for game state without changing stored data. */
export function normalizePlayerProgress(progress = {}) {
  const source = progress && typeof progress === "object" ? progress : {};
  const completedLevels = Array.isArray(source.completedLevels)
    ? [...new Set(source.completedLevels.filter(
      (level) => Number.isInteger(level) && level >= 1 && level <= highestLevel,
    ))].sort((first, second) => first - second)
    : [];

  const completedUnlock = completedLevels.length > 0
    ? Math.min(highestLevel, Math.max(...completedLevels) + 1)
    : 1;
  const unlockedLevel = Math.max(
    clampLevel(source.unlockedLevel),
    completedUnlock,
  );
  const requestedLevel = clampLevel(source.currentLevel);
  const highestScore = Number.isSafeInteger(source.highestScore) && source.highestScore >= 0
    ? source.highestScore
    : 0;

  return {
    currentLevel: Math.min(requestedLevel, unlockedLevel),
    highestScore,
    completedLevels,
    unlockedLevel,
  };
}

/** Merge updates so records that should only increase never move backwards. */
export function mergePlayerProgress(existingProgress, incomingProgress) {
  const existing = normalizePlayerProgress(existingProgress);
  const incoming = normalizePlayerProgress(incomingProgress);
  const completedLevels = [...new Set([
    ...existing.completedLevels,
    ...incoming.completedLevels,
  ])].sort((first, second) => first - second);
  const completedUnlock = completedLevels.length > 0
    ? Math.min(highestLevel, Math.max(...completedLevels) + 1)
    : 1;
  const unlockedLevel = Math.max(
    existing.unlockedLevel,
    incoming.unlockedLevel,
    completedUnlock,
  );

  return {
    currentLevel: Math.min(incoming.currentLevel, unlockedLevel),
    highestScore: Math.max(existing.highestScore, incoming.highestScore),
    completedLevels,
    unlockedLevel,
  };
}

function getProfileName(user) {
  const name = user.displayName?.trim();
  return name ? name.slice(0, 80) : "Infinity Match Pilot";
}

function getProfilePhoto(user) {
  const photoURL = user.photoURL?.trim();
  return photoURL ? photoURL.slice(0, 2048) : null;
}

/** Load the existing player or create defaults only after a confirmed miss. */
export async function getOrCreatePlayerProfile(user) {
  if (!user?.uid) {
    throw new TypeError("A signed-in Firebase user is required.");
  }

  const playerReference = doc(database, playerCollection, user.uid);
  const profile = {
    uid: user.uid,
    displayName: getProfileName(user),
    photoURL: getProfilePhoto(user),
  };

  return runTransaction(database, async (transaction) => {
    const snapshot = await transaction.get(playerReference);

    if (!snapshot.exists()) {
      const progress = normalizePlayerProgress();
      transaction.set(playerReference, {
        ...profile,
        createdAt: serverTimestamp(),
        lastLoginAt: serverTimestamp(),
        progress,
      });

      return { ...profile, progress };
    }

    const existingData = snapshot.data();
    // Existing progress and unrecognized fields are left untouched on login.
    transaction.update(playerReference, {
      ...profile,
      lastLoginAt: serverTimestamp(),
    });

    return {
      ...profile,
      progress: normalizePlayerProgress(existingData.progress ?? existingData),
    };
  });
}

/** Save only to an already-loaded player document; never create from a save. */
export async function savePlayerProgress(uid, progress) {
  if (!uid) throw new TypeError("A signed-in player ID is required.");

  const playerReference = doc(database, playerCollection, uid);
  const requestedProgress = normalizePlayerProgress(progress);

  return runTransaction(database, async (transaction) => {
    const snapshot = await transaction.get(playerReference);
    if (!snapshot.exists()) {
      const error = new Error("The loaded player profile no longer exists.");
      error.code = "player/not-found";
      throw error;
    }

    const existingData = snapshot.data();
    const mergedProgress = mergePlayerProgress(
      existingData.progress ?? existingData,
      requestedProgress,
    );

    transaction.update(playerReference, { progress: mergedProgress });
    return mergedProgress;
  });
}
