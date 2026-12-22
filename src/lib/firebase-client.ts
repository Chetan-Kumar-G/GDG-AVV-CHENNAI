// Firebase is used only to prove who someone is with Google. Accounts and data live in Firestore, which only the server can reach.
// These values are public by design (they ship to every browser).
const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
};

export const googleSignInEnabled = Boolean(config.apiKey && config.authDomain && config.projectId);

/** Loads Firebase ahead of the click, so the popup opens while the click still counts. */
export async function loadGoogleSignIn() {
  const [{ getApps, initializeApp }, auth] = await Promise.all([import("firebase/app"), import("firebase/auth")]);
  const instance = auth.getAuth(getApps()[0] ?? initializeApp(config));
  await auth.setPersistence(instance, auth.inMemoryPersistence); // our own cookie is the session
  return async () => {
    const provider = new auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    const { user } = await auth.signInWithPopup(instance, provider);
    const token = await user.getIdToken();
    await auth.signOut(instance);
    return token;
  };
}
