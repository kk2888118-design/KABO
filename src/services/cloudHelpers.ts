import { User as FirebaseUser } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { BOOTSTRAP_ADMIN_EMAIL, auth, db, handleFirestoreError, OperationType } from '../firebase';

export { auth, db, handleFirestoreError, OperationType };

export async function BOOTSTRAPPED_ADMIN_CHECK(fbUser: FirebaseUser | null): Promise<boolean> {
  if (!fbUser || !fbUser.emailVerified) return false;
  if (fbUser.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()) return true;
  try {
    const snap = await getDoc(doc(db, 'admins', fbUser.uid));
    return snap.exists();
  } catch {
    return false;
  }
}
