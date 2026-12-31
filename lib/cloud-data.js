import { roundMoney, validateSaleTotals } from './sale-totals.mjs';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail, signOut, updateProfile } from 'firebase/auth';
import { collection, doc, getDoc, getDocs, getDocsFromServer, onSnapshot, runTransaction, serverTimestamp, setDoc } from 'firebase/firestore';
import { getDownloadURL, getStorage, ref, uploadBytes } from 'firebase/storage';
import { firebaseAuth, firestore, getSecondaryFirebase } from './firebase';

function friendlyAuthError(error) {
  const code = String(error?.code || '');
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return new Error('Wrong email or password.');
    case 'auth/invalid-email':
      return new Error('Enter a valid email address.');
    case 'auth/email-already-in-use':
      return new Error('An account with this email already exists. Try signing in instead.');
    case 'auth/weak-password':
      return new Error('Use at least 6 characters for the password.');
    case 'auth/too-many-requests':
      return new Error('Too many attempts. Please wait a moment and try again.');
    case 'auth/network-request-failed':
      return new Error('Could not reach Firebase. Check your internet connection.');
    case 'auth/operation-not-allowed':
      return new Error('Email/Password sign-in is disabled in Firebase Console.');
    default:
      return new Error(error?.message || 'Authentication failed.');
  }
}

function normalizeUsername(raw, email) {
  const source = String(raw || '').trim().toLowerCase() || String(email || '').split('@')[0] || 'user';
  const cleaned = source.replace(/[^a-z0-9._-]/g, '').slice(0, 24);
  return cleaned.length >= 3 ? cleaned : 'user';
}

function uniqueUsername(existingUsers, preferred, email) {
  const base = normalizeUsername(preferred, email);
  const used = new Set(existingUsers.map(u => String(u.username || '').toLowerCase()));
  if (!used.has(base)) return base;
  let i = 2;
  while (used.has(`${base}${i}`)) i += 1;
  return `${base}${i}`;
}

function toMobileSession(user, row) {
  return {
    organizationId: 'default',
    uid: user.uid,
    id: row.id,
    username: row.username,
    name: row.display_name || user.displayName || row.email || user.email,
    email: row.email || user.email || '',
    role: row.role || 'cashier',
  };
}

async function syncOrCreateUserRow(user, opts = {}) {
  const email = String(opts.email || user.email || '').trim().toLowerCase();
  const displayName = String(opts.name || user.displayName || '').trim() || email.split('@')[0] || 'User';
  const preferredUsername = opts.username || '';
  const now = new Date().toISOString();
  const usersSnap = await getDocsFromServer(collection(firestore, 'organizations', 'default', 'users'));
  const existingUsers = usersSnap.docs.map(d => d.data());
  const existing =
    existingUsers.find(u => u.auth_uid && u.auth_uid === user.uid) ||
    existingUsers.find(u => u.email && String(u.email).toLowerCase() === email);

  if (existing) {
    if (existing.active === 0) {
      throw new Error('This account has been deactivated. Contact the owner.');
    }
    const target = doc(firestore, 'organizations', 'default', 'users', String(existing.id));
    const updated = await runTransaction(firestore, async tx => {
      const snap = await tx.get(target);
      if (!snap.exists()) throw new Error('Account no longer exists.');
      const nextRow = {
        ...snap.data(),
        auth_uid: snap.data().auth_uid || user.uid,
        email: snap.data().email || email,
        last_login: opts.skipLastLogin ? snap.data().last_login : now,
      };
      tx.set(target, nextRow);
      return nextRow;
    });
    return updated;
  }

  const counterRef = doc(firestore, 'organizations', 'default', 'sequences', '_ids');
  const assignedRole = opts.role || (existingUsers.length === 0 ? 'owner' : 'cashier');
  const username = uniqueUsername(existingUsers, preferredUsername, email);
  return runTransaction(firestore, async tx => {
    const counter = await tx.get(counterRef);
    const next = { ...(counter.data()?.next || {}) };
    const id = (next.users = (next.users || 0) + 1);
    const row = {
      id,
      username,
      display_name: displayName,
      email,
      auth_uid: user.uid,
      role: assignedRole,
      secret_hash: '',
      active: 1,
      created_at: now,
      last_login: opts.skipLastLogin ? null : now,
    };
    tx.set(doc(firestore, 'organizations', 'default', 'users', String(id)), row);
    tx.set(counterRef, { next, updatedAt: now });
    return row;
  });
}

async function writeUserProfile(db, user, displayName, email) {
  try {
    await setDoc(doc(db, 'userProfiles', user.uid), {
      uid: user.uid,
      organizationId: 'default',
      displayName: displayName || email,
      email,
      createdAt: serverTimestamp(),
    });
  } catch {
    /* single-org workspace uses organizations/default/users as primary profile */
  }
}

export async function cloudLogin(email, password) {
  if (!firebaseAuth || !firestore) throw new Error('Firebase configuration is missing.');
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!normalizedEmail || !password) throw new Error('Enter your email and password.');
  try {
    const { user } = await signInWithEmailAndPassword(firebaseAuth, normalizedEmail, password);
    const row = await syncOrCreateUserRow(user, { email: normalizedEmail });
    return toMobileSession(user, row);
  } catch (error) {
    if (String(error?.code || '').startsWith('auth/')) {
      throw friendlyAuthError(error);
    }
    if (error?.message?.includes('deactivated')) {
      await signOut(firebaseAuth).catch(() => {});
    }
    throw error;
  }
}

export async function cloudRegister({ name, username, email, password }) {
  if (!firebaseAuth || !firestore) throw new Error('Firebase configuration is missing.');
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const displayName = String(name || '').trim();
  if (!displayName) throw new Error('Enter your full name.');
  if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) throw new Error('Enter a valid email address.');
  if (String(password || '').length < 6) throw new Error('Use at least 6 characters for the password.');
  try {
    const { user } = await createUserWithEmailAndPassword(firebaseAuth, normalizedEmail, password);
    await updateProfile(user, { displayName }).catch(() => {});
    await writeUserProfile(firestore, user, displayName, normalizedEmail);
    const row = await syncOrCreateUserRow(user, {
      email: normalizedEmail,
      name: displayName,
      username,
    });
    return toMobileSession(user, row);
  } catch (error) {
    throw String(error?.code || '').startsWith('auth/') ? friendlyAuthError(error) : error;
  }
}

export async function cloudResetPassword(email) {
  if (!firebaseAuth) throw new Error('Firebase configuration is missing.');
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) throw new Error('Enter a valid email address.');
  try {
    await sendPasswordResetEmail(firebaseAuth, normalizedEmail);
  } catch (error) {
    throw friendlyAuthError(error);
  }
}

export async function cloudListUsers() {
  if (!firestore || !firebaseAuth?.currentUser) throw new Error('Sign in first.');
  const snap = await getDocsFromServer(collection(firestore, 'organizations', 'default', 'users'));
  return snap.docs
    .map(d => d.data())
    .sort((a, b) => String(a.display_name || '').localeCompare(String(b.display_name || '')))
    .map(u => ({
      id: u.id,
      name: u.display_name || u.username || u.email || 'User',
      username: u.username || '',
      email: u.email || '',
      role: u.role || 'cashier',
      active: u.active !== 0,
      lastLogin: u.last_login || null,
      authUid: u.auth_uid || null,
    }));
}

export async function cloudCreateUser({ name, username, email, password, role = 'cashier' }) {
  if (!firestore || !firebaseAuth?.currentUser) throw new Error('Sign in first.');
  const displayName = String(name || '').trim();
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!displayName) throw new Error('Enter the person’s name.');
  if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) throw new Error('Enter a valid email address.');
  if (String(password || '').length < 6) throw new Error('Use at least 6 characters for the password.');

  const usersSnap = await getDocsFromServer(collection(firestore, 'organizations', 'default', 'users'));
  const existing = usersSnap.docs.map(d => d.data());
  if (existing.some(u => u.email && String(u.email).toLowerCase() === normalizedEmail)) {
    throw new Error('That email is already used by another person.');
  }
  const desiredUsername = normalizeUsername(username, normalizedEmail);
  if (username && existing.some(u => String(u.username || '').toLowerCase() === desiredUsername)) {
    throw new Error('That username is already taken.');
  }

  try {
    const secondary = getSecondaryFirebase();
    const { user } = await createUserWithEmailAndPassword(secondary.auth, normalizedEmail, password);
    await updateProfile(user, { displayName }).catch(() => {});
    await writeUserProfile(secondary.db, user, displayName, normalizedEmail);
    await signOut(secondary.auth).catch(() => {});
    const row = await syncOrCreateUserRow(user, {
      email: normalizedEmail,
      name: displayName,
      username: desiredUsername,
      role,
      skipLastLogin: true,
    });
    return {
      id: row.id,
      name: row.display_name,
      username: row.username,
      email: row.email,
      role: row.role,
      active: row.active !== 0,
    };
  } catch (error) {
    throw String(error?.code || '').startsWith('auth/') ? friendlyAuthError(error) : error;
  }
}

export async function cloudUpdateUser(id, patch, currentUserId) {
  if (!firestore || !firebaseAuth?.currentUser) throw new Error('Sign in first.');
  const targetId = Number(id);
  const allSnap = await getDocsFromServer(collection(firestore, 'organizations', 'default', 'users'));
  const allUsers = allSnap.docs.map(d => d.data());
  const target = doc(firestore, 'organizations', 'default', 'users', String(targetId));
  return runTransaction(firestore, async tx => {
    const snap = await tx.get(target);
    if (!snap.exists()) throw new Error('That user no longer exists.');
    const existing = snap.data();
    const nextRole = patch.role ?? existing.role;
    const nextActive = patch.active === false ? 0 : patch.active === true ? 1 : existing.active;
    if (Number(currentUserId) === targetId && (nextRole !== existing.role || nextActive === 0)) {
      throw new Error('You cannot change your own role or deactivate yourself.');
    }
    const otherActiveOwners = allUsers.filter(
      u => u.id !== targetId && u.role === 'owner' && u.active !== 0
    ).length;
    if (existing.role === 'owner' && existing.active !== 0 && (nextRole !== 'owner' || nextActive === 0) && otherActiveOwners === 0) {
      throw new Error('There must always be at least one active owner.');
    }
    const nextRow = {
      ...existing,
      display_name: String(patch.name ?? existing.display_name).trim() || existing.display_name,
      role: nextRole,
      active: nextActive,
    };
    tx.set(target, nextRow);
    return {
      id: nextRow.id,
      name: nextRow.display_name,
      username: nextRow.username,
      email: nextRow.email || '',
      role: nextRow.role,
      active: nextRow.active !== 0,
    };
  });
}

export async function cloudUpdateOwnProfile({ id, name, username }) {
  if (!firestore || !firebaseAuth?.currentUser) throw new Error('Sign in first.');
  const trimmedName = String(name || '').trim();
  if (!trimmedName) throw new Error('Name is required.');
  const targetId = Number(id);
  const target = doc(firestore, 'organizations', 'default', 'users', String(targetId));
  const updated = await runTransaction(firestore, async tx => {
    const snap = await tx.get(target);
    if (!snap.exists()) throw new Error('Account no longer exists.');
    const existing = snap.data();
    const nextUsername = username ? normalizeUsername(username, existing.email) : existing.username;
    const nextRow = { ...existing, display_name: trimmedName, username: nextUsername };
    tx.set(target, nextRow);
    return nextRow;
  });
  await updateProfile(firebaseAuth.currentUser, { displayName: trimmedName }).catch(() => {});
  return toMobileSession(firebaseAuth.currentUser, updated);
}

export const WALK_IN_NAME = 'Walk-in customer';

export async function ensureWalkInCustomer() {
  if (!firestore || !firebaseAuth?.currentUser) throw new Error('Sign in first.');
  const ref = (col, id) => doc(firestore, 'organizations', 'default', col, String(id));
  const now = new Date().toISOString();
  return runTransaction(firestore, async tx => {
    const metaRef = ref('meta', 'walkin_party');
    const metaSnap = await tx.get(metaRef);
    let existingId = null;
    if (metaSnap.exists()) {
      try {
        existingId = JSON.parse(metaSnap.data()?.value || 'null');
      } catch {
        existingId = null;
      }
    }
    if (existingId != null) {
      const partySnap = await tx.get(ref('parties', existingId));
      if (partySnap.exists()) {
        return { ...partySnap.data(), balance: 0, isWalkIn: true };
      }
    }
    const counterRef = ref('sequences', '_ids');
    const counterSnap = await tx.get(counterRef);
    const next = { ...(counterSnap.data()?.next || {}) };
    const id = (next.parties = (next.parties || 0) + 1);
    const row = {
      id,
      kind: 'customer',
      name: WALK_IN_NAME,
      phone: '',
      email: '',
      address: '',
      tax_no: '',
      price_group: 'retail',
      credit_limit: 0,
      credit_days: 0,
      opening_receivable: 0,
      opening_payable: 0,
      opening_date: null,
      active: 1,
      notes: 'Default counter sale customer',
      created_at: now,
    };
    tx.set(ref('parties', id), row);
    tx.set(metaRef, { key: 'walkin_party', value: JSON.stringify(id) });
    tx.set(counterRef, { next, updatedAt: now });
    return { ...row, balance: 0, isWalkIn: true };
  });
}

export async function saveCloudParty(input, kind = 'customer', existingId = null) {
  if (!firestore || !firebaseAuth?.currentUser) throw new Error('Sign in first.');
  const name = String(input.name || '').trim();
  if (!name) throw new Error('Name is required.');
  if (name.toLowerCase() === WALK_IN_NAME.toLowerCase()) {
    throw new Error('“Walk-in customer” is reserved for counter sales.');
  }
  const ref = (col, id) => doc(firestore, 'organizations', 'default', col, String(id));
  return runTransaction(firestore, async tx => {
    const counters = ref('sequences', '_ids');
    const counter = await tx.get(counters);
    const next = { ...(counter.data()?.next || {}) };
    const id = existingId ? Number(existingId) : (next.parties = (next.parties || 0) + 1);
    const target = ref('parties', id);
    const old = await tx.get(target);
    if (existingId && !old.exists()) throw new Error('Record no longer exists.');
    const row = {
      kind,
      email: '',
      tax_no: '',
      price_group: 'retail',
      credit_limit: 0,
      credit_days: 0,
      opening_receivable: 0,
      opening_payable: 0,
      opening_date: null,
      active: 1,
      notes: String(input.shopname || input.notes || '').trim(),
      created_at: new Date().toISOString(),
      ...old.data(),
      id,
      name,
      phone: String(input.phone || '').trim(),
      address: String(input.address || '').trim(),
    };
    tx.set(target, row);
    if (!existingId) tx.set(counters, { next, updatedAt: new Date().toISOString() });
    return { ...row, balance: 0 };
  });
}

export async function deactivateCloudParty(id) {
  if (!firestore || !firebaseAuth?.currentUser) throw new Error('Sign in first.');
  const target = doc(firestore, 'organizations', 'default', 'parties', String(id));
  return runTransaction(firestore, async tx => {
    const row = await tx.get(target);
    if (!row.exists()) throw new Error('Record no longer exists.');
    tx.update(target, { active: 0 });
  });
}

export async function saveCloudEmployee(input, existingId = null) {
  if (!firestore || !firebaseAuth?.currentUser) throw new Error('Sign in first.');
  const name = String(input.name || '').trim();
  const phone = String(input.phone || '').trim();
  const salary = Number(input.salary || 0);
  if (!name || !phone) throw new Error('Employee name and phone are required.');
  if (!Number.isFinite(salary) || salary < 0) throw new Error('Enter a valid monthly salary.');

  const now = new Date().toISOString();
  const org = 'default';
  const employeeCollection = collection(firestore, 'organizations', org, 'employees');
  let target;
  let previous = null;
  let id;

  if (existingId != null) {
    id = Number(existingId);
    if (!Number.isSafeInteger(id) || id < 1) throw new Error('Invalid employee ID.');
    target = doc(employeeCollection, String(id));
    const snapshot = await getDoc(target);
    if (!snapshot.exists()) throw new Error('Employee no longer exists.');
    previous = snapshot.data();
  } else {
    const counterRef = doc(firestore, 'organizations', org, 'sequences', '_ids');
    id = await runTransaction(firestore, async tx => {
      const counter = await tx.get(counterRef);
      const next = { ...(counter.data()?.next || {}) };
      const nextId = (next.employees = (next.employees || 0) + 1);
      tx.set(counterRef, { next, updatedAt: now });
      return nextId;
    });
    target = doc(employeeCollection, String(id));
  }

  let photoUrl = previous?.photo || '';
  if (input.photo?.uri) {
    const response = await fetch(input.photo.uri);
    if (!response.ok) throw new Error('Could not read the selected employee photo.');
    const blob = await response.blob();
    const mimeType = input.photo.mimeType || 'image/jpeg';
    const extension = mimeType.split('/')[1] || 'jpg';
    const photoRef = ref(
      getStorage(firebaseAuth.app),
      `organizations/${org}/employees/${id}/profile.${extension}`
    );
    await uploadBytes(photoRef, blob, { contentType: mimeType });
    photoUrl = await getDownloadURL(photoRef);
  }

  const row = {
    ...previous,
    id,
    name,
    phone,
    salary,
    address: String(input.address || '').trim(),
    photo: photoUrl,
    active: previous?.active ?? 1,
    created_at: previous?.created_at || now,
    updated_at: now,
  };
  await setDoc(target, row);
  return row;
}

export async function deactivateCloudEmployee(id) {
  if (!firestore || !firebaseAuth?.currentUser) throw new Error('Sign in first.');
  const target = doc(firestore, 'organizations', 'default', 'employees', String(id));
  return runTransaction(firestore, async tx => {
    const employee = await tx.get(target);
    if (!employee.exists()) throw new Error('Employee no longer exists.');
    tx.update(target, { active: 0, updated_at: new Date().toISOString() });
  });
}

export async function cloudRecords(organizationId, names = ['products', 'parties', 'documents', 'documentLines', 'accounts', 'payments', 'ledger']) {
  if (!firestore || !organizationId) throw new Error('Firebase workspace is unavailable.');
  const snapshots = await Promise.all(names.map(name => getDocs(collection(firestore, 'organizations', organizationId, name))));
  return Object.fromEntries(names.map((name, i) => [name === 'documentLines' ? 'document_lines' : name, snapshots[i].docs.map(d => d.data())]));
}

export async function subscribeCloudChanges(callback, onError) {
  const { default: storage } = await import('@react-native-async-storage/async-storage');
  const session = JSON.parse(await storage.getItem('cloud-session') || 'null');
  if (!firestore || !session) return () => {};
  const stops = ['documents', 'products', 'parties'].map(name =>
    onSnapshot(collection(firestore, 'organizations', session.organizationId, name), callback, onError)
  );
  return () => stops.forEach(stop => stop());
}

function addLocalDays(date, days) {
  const d = new Date(date + 'T12:00:00');
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Desktop stores numeric IDs in sequences/_ids. Reserve IDs and post the sale together.
export async function postCloudSale({ customerId, items, paid = 0 }) {
  const org = 'default';
  if (!firestore || !firebaseAuth?.currentUser) throw new Error('Sign in to Firebase first.');
  if (!items.length) throw new Error('Add products first.');
  if (new Set(items.map(i => i.id)).size !== items.length) throw new Error('Combine duplicate products first.');
  const ref = (col, id) => doc(firestore, 'organizations', org, col, String(id));
  const round = roundMoney;
  const clock = new Date(), now = clock.toISOString();
  const date = `${clock.getFullYear()}-${String(clock.getMonth() + 1).padStart(2, '0')}-${String(clock.getDate()).padStart(2, '0')}`;
  return runTransaction(firestore, async tx => {
    const counterRef = ref('sequences', '_ids');
    const counter = await tx.get(counterRef);
    const next = { ...(counter.data()?.next || {}) };
    const id = table => (next[table] = (next[table] || 0) + 1);
    const party = await tx.get(ref('parties', customerId));
    const walkIn = await tx.get(ref('meta', 'walkin_party'));
    const closes = await getDocsFromServer(collection(firestore, 'organizations', org, 'dayCloses'));
    if (closes.docs.some(d => d.data().date >= date)) throw new Error('The books are closed for this date.');
    const ledgers = await getDocsFromServer(collection(firestore, 'organizations', org, 'ledger'));
    if (!party.exists() || !party.data().active || party.data().kind === 'supplier') throw new Error('Choose an active customer.');
    const products = [];
    for (const item of items) {
      const snap = await tx.get(ref('products', item.id));
      if (!snap.exists()) throw new Error('Product no longer exists.');
      const p = snap.data(), qty = Number(item.qty);
      if (!p.active || !Number.isFinite(qty) || qty <= 0 || (p.track_stock && p.stock < qty)) throw new Error('Insufficient stock or invalid quantity.');
      if (p.tax_rate || p.min_price > p.retail_price) throw new Error('This product requires desktop pricing or tax review.');
      if (Number(item.selling_price) !== Number(p.retail_price)) throw new Error('Product price changed. Refresh the cart.');
      const unit = await tx.get(ref('units', p.base_unit_id));
      if (!unit.exists()) throw new Error('Product unit is missing.');
      if (!unit.data().allow_decimals && Math.abs(qty - Math.round(qty)) > 1e-9) throw new Error('This product requires whole units.');
      products.push({ p, qty, unitName: unit.data().abbreviation || '' });
    }
    const accounts = paid > 0 ? await getDocs(collection(firestore, 'organizations', org, 'accounts')) : null;
    const accountId = accounts?.docs.map(d => d.data()).find(a => a.active && a.kind === 'cash')?.id;
    if (paid > 0 && !accountId) throw new Error('Cash account is unavailable.');
    const account = paid > 0 ? await tx.get(ref('accounts', accountId)) : null;
    if (paid > 0 && (!account?.exists() || !account.data().active)) throw new Error('Default cash account is unavailable.');
    const seqRef = ref('sequences', 'sale');
    const seq = await tx.get(seqRef);
    const receiptRef = ref('sequences', 'receipt');
    const receiptSeq = paid > 0 ? (await tx.get(receiptRef)).data() : null;
    if (paid > 0 && !receiptSeq) throw new Error('Receipt sequence is missing.');
    const s = seq.data();
  if (!s) throw new Error('Invoice sequence is missing.');
    const walkInId = JSON.parse(walkIn.data()?.value || 'null');
    const limit = Number(party.data().credit_limit || 0);
    const owed = round(ledgers.docs.map(d => d.data()).filter(l => l.party_id === customerId && l.side === 'receivable').reduce((sum, l) => sum + l.debit - l.credit, 0));
    const { total, due } = validateSaleTotals(products, paid, customerId, walkInId, limit, owed);
    const docId = id('documents'), number = `${s.prefix}-${String(s.next).padStart(s.pad, '0')}`;
    const put = (col, key, value) => tx.set(ref(col, key), { ...value, id: key });
    tx.set(seqRef, { ...s, next: s.next + 1 });
    put('documents', docId, { type: 'sale', number, date, due_date: due > 0 ? addLocalDays(date, Number(party.data().credit_days || 0)) : null, party_id: customerId, status: 'posted', subtotal: total, line_discount: 0, bill_discount: 0, tax_total: 0, charges: 0, rounding: 0, total, paid, ref_number: '', ref_doc_id: null, notes: '', terms: '', reason: '', refund_mode: '', void_reason: '', voided_at: null, created_by: null, created_at: now });
    products.forEach(({ p, qty, unitName }, index) => {
      const lineId = id('document_lines');
      put('documentLines', lineId, { document_id: docId, line_no: index + 1, product_id: p.id, description: p.name, unit_id: p.base_unit_id, unit_name: unitName, factor: 1, qty, base_qty: qty, price: p.retail_price, discount: 0, tax_rate: 0, tax_amount: 0, line_total: round(qty * p.retail_price), unit_cost: p.cost, returned_qty: 0, ref_line_id: null });
      if (p.track_stock) {
        const balance = Math.round((p.stock - qty) * 10000) / 10000;
        tx.set(ref('products', p.id), { ...p, stock: balance, updated_at: now });
        const movement = id('stock_movements');
        put('stockMovements', movement, { date, product_id: p.id, qty: -qty, unit_cost: p.cost, kind: 'sale', doc_id: docId, line_id: lineId, reason: '', note: '', balance, created_by: null, created_at: now });
      }
    });
    const ledger = id('ledger');
    put('ledger', ledger, { party_id: customerId, side: 'receivable', date, kind: 'sale', doc_id: docId, payment_id: null, debit: total, credit: 0, note: number, created_by: null, created_at: now });
    if (paid > 0) {
      const payment = id('payments');
      const receiptNumber = `${receiptSeq.prefix}-${String(receiptSeq.next).padStart(receiptSeq.pad, '0')}`;
      tx.set(receiptRef, { ...receiptSeq, next: receiptSeq.next + 1 });
      put('payments', payment, { kind: 'receipt', number: receiptNumber, date, party_id: customerId, account_id: accountId, method: 'cash', amount: paid, reference: '', cheque_no: '', cheque_date: null, cheque_status: '', doc_id: docId, is_refund: 0, notes: `Paid on ${number}`, voided: 0, void_reason: '', created_by: null, created_at: now });
      const credit = id('ledger');
      put('ledger', credit, { party_id: customerId, side: 'receivable', date, kind: 'receipt', doc_id: docId, payment_id: payment, debit: 0, credit: paid, note: number, created_by: null, created_at: now });
      const settlement = id('settlements');
      put('settlements', settlement, { payment_id: payment, source_doc_id: null, target_doc_id: docId, amount: paid, date });
      const accountTxn = id('account_txns');
      put('accountTxns', accountTxn, { account_id: accountId, date, amount: paid, kind: 'receipt', ref_type: 'payment', ref_id: payment, group_id: null, note: number, voided: 0, created_by: null, created_at: now });
    }
    tx.set(counterRef, { next, updatedAt: now });
    return { order_id: docId, Order: { invoice_no: number } };
  });
}

export async function cloudList(endpoint) {
  const stored = await import('@react-native-async-storage/async-storage');
  const session = JSON.parse(await stored.default.getItem('cloud-session') || 'null');
  if (!session) throw new Error('Sign in to Firebase first.');
  const collections = {
    products: ['products'], customers: ['parties', 'ledger', 'meta'], suppliers: ['parties'],
    orders: ['documents', 'documentLines', 'parties'], employees: ['employees']
  }[endpoint];
  if (!collections) return [];
  const data = await cloudRecords(session.organizationId, collections);
  if (endpoint === 'products') return (data.products || []).filter(p => p.active).map(p => ({ ...p, product_name: p.name, product_store: p.stock, selling_price: p.retail_price, product_image: p.image, buying_price: p.cost, product_code: p.sku }));
  if (endpoint === 'employees') {
    return (data.employees || [])
      .filter(employee => employee.active !== 0 && employee.active !== false)
      .sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
  }
  if (endpoint === 'customers') {
    const walkInEntry = (data.meta || []).find(m => m.key === 'walkin_party');
    let walkInId = null;
    try { walkInId = walkInEntry ? JSON.parse(walkInEntry.value || 'null') : null; } catch { walkInId = null; }
    const balances = {};
    for (const l of (data.ledger || [])) {
      if (l.side === 'receivable') {
        balances[l.party_id] = roundMoney((balances[l.party_id] || 0) + Number(l.debit || 0) - Number(l.credit || 0));
      }
    }
    return (data.parties || [])
      .filter(p => p.active && p.kind !== 'supplier' && p.id !== walkInId)
      .map(p => ({ ...p, balance: balances[p.id] || 0, isWalkIn: false }));
  }
  if (endpoint === 'suppliers') return (data.parties || []).filter(p => p.active && p.kind !== 'customer');
  if (endpoint === 'orders') return (data.documents || []).filter(d => d.type === 'sale').map(d => ({
    ...d, invoice_no: d.number, order_date: d.date, pay: d.paid, due: d.total - d.paid,
    payment_status: d.paid >= d.total ? 'complete' : 'pending', discount: d.bill_discount,
    tax: d.tax_total, customer: (data.parties || []).find(p => p.id === d.party_id),
    order_details: (data.document_lines || []).filter(l => l.document_id === d.id).map(l => ({ ...l, name: l.description }))
  }));
  return [];
}
