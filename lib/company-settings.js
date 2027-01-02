import { doc, getDoc, onSnapshot, runTransaction } from 'firebase/firestore';
import { firebaseAuth, firestore } from './firebase';

export const COMPANY_DEFAULTS = {
  name: '', email: '', phone: '', contactPerson: '', address: '', industry: 'Wholesale & retail',
  currency: 'USD', taxId: '', taxLabel: 'Sales tax', pricesIncludeTax: false,
  allowNegativeStock: false, invoiceTerms: '', bankDetails: '', invoiceFooter: '',
  logo: '', backupFolder: '', language: 'en', discountLimitPct: 10
};

export async function loadCompany() {
  if (!firestore) throw new Error('Firebase is unavailable.');
  const snap = await getDoc(doc(firestore, 'organizations', 'default', 'meta', 'company'));
  return { ...COMPANY_DEFAULTS, ...(snap.exists() ? JSON.parse(snap.data().value) : {}) };
}

export function subscribeCompany(onChange, onError) {
  if (!firestore) return () => {};
  return onSnapshot(doc(firestore, 'organizations', 'default', 'meta', 'company'), snap => {
    try {
      onChange({ ...COMPANY_DEFAULTS, ...(snap.exists() ? JSON.parse(snap.data().value) : {}) });
    } catch (error) {
      onError?.(error);
    }
  }, onError);
}

export async function saveCompanySettings(draft, original) {
  if (!firestore || !firebaseAuth?.currentUser) throw new Error('Sign in first.');
  const name = String(draft.name || '').trim(), email = String(draft.email || '').trim();
  if (!name || !/^\S+@\S+\.\S+$/.test(email)) throw new Error('Enter a business name and valid email.');
  if (draft.logo && (!/^data:image\/(png|jpeg|webp);base64,/.test(draft.logo) || draft.logo.length > 700000)) {
    throw new Error('Choose a PNG, JPG or WEBP logo under 500 KB.');
  }
  const limit = Number(draft.discountLimitPct);
  if (!Number.isFinite(limit) || limit < 0 || limit > 100) throw new Error('Enter a discount limit between 0 and 100.');
  if (!/^[A-Z]{3}$/.test(draft.currency)) throw new Error('Choose a valid currency.');
  const target = doc(firestore, 'organizations', 'default', 'meta', 'company');
  return runTransaction(firestore, async tx => {
    const snap = await tx.get(target);
    const current = { ...COMPANY_DEFAULTS, ...(snap.exists() ? JSON.parse(snap.data().value) : {}) };
    if (JSON.stringify(current) !== JSON.stringify(original)) throw new Error('Company settings changed on another device. Reload and try again.');
    const next = { ...current, ...draft, name, email, discountLimitPct: limit, backupFolder: current.backupFolder };
    tx.set(target, { key: 'company', value: JSON.stringify(next) });
    return next;
  });
}
