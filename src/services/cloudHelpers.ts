import { User as FirebaseUser } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { BOOTSTRAP_ADMIN_EMAIL, BOOTSTRAP_ADMIN_EMAILS, auth, db, handleFirestoreError, OperationType } from '../firebase';

export { auth, db, handleFirestoreError, OperationType };

export async function BOOTSTRAPPED_ADMIN_CHECK(fbUser: FirebaseUser | null): Promise<boolean> {
  if (!fbUser) return false;
  const emailLower = fbUser.email?.trim().toLowerCase() || '';
  if (emailLower === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()) return true;
  if (fbUser.emailVerified && BOOTSTRAP_ADMIN_EMAILS.includes(emailLower)) return true;
  if (!fbUser.emailVerified) return false;
  const path = `admins/${fbUser.uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', fbUser.uid));
    return snap.exists();
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export function formatFirestoreErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || 'Unknown Firestore error');
  try {
    const parsed = JSON.parse(raw) as {
      error?: string;
      operationType?: string;
      path?: string | null;
    };
    if (parsed && typeof parsed.error === 'string') {
      const op = parsed.operationType ? `[${parsed.operationType}] ` : '';
      const path = parsed.path ? ` (${parsed.path})` : '';
      return `Firestore ${op}${parsed.error}${path}`;
    }
  } catch {
    // raw is already a plain message
  }
  return raw;
}
