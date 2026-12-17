'use strict';
if (location.origin !== 'http://127.0.0.1:8794') throw new Error('Fixture is restricted to local Booking UAT');

async function fixtureRequest(key, payload) {
  const response = await fetch('/fixture?key=' + encodeURIComponent(key), payload ? {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  } : undefined);
  if (!response.ok) {
    const error = new Error('Fixture write failed');
    if (response.status === 409) error.code = 'SYNC_CONFLICT';
    throw error;
  }
  return response.json();
}

function fixtureDoc(id, data) {
  return { id, exists: data !== null, data: () => structuredClone(data) };
}

const fixtureDatabase = {
  collection(name) {
    const get = async () => {
      const records = await fixtureRequest(name);
      const docs = records.map(row => fixtureDoc(row.id, row.data));
      return { docs, metadata: { fromCache: false, hasPendingWrites: false }, forEach: callback => docs.forEach(callback) };
    };
    return {
      get,
      doc(id) {
        const key = name + '/' + id;
        return { key, get: async () => fixtureDoc(id, await fixtureRequest(key)), set: data => fixtureRequest(key, { data }) };
      },
      onSnapshot(_options, next, error) {
        let prior = '';
        let busy = false;
        const refresh = async () => {
          if (busy) return;
          busy = true;
          try {
            const snapshot = await get();
            const signature = JSON.stringify(snapshot.docs.map(doc => doc.data()));
            if (signature !== prior) { prior = signature; next(snapshot); }
          } catch (err) { error(err); }
          finally { busy = false; }
        };
        refresh();
        const timer = setInterval(refresh, 900);
        return () => clearInterval(timer);
      }
    };
  },
  async runTransaction(callback) {
    let expected;
    let write;
    await callback({
      async get(ref) {
        const snapshot = await ref.get();
        expected = snapshot.data()?.cloudRevision || 0;
        return snapshot;
      },
      set(ref, data) { write = { ref, data }; }
    });
    if (write) await fixtureRequest(write.ref.key, { data: write.data, expected });
  }
};
const fixtureUser = { uid: 'booking-uat-fixture', email: 'fixture@invalid.example' };
window.firebase = {
  firestore: () => fixtureDatabase,
  auth: () => ({
    currentUser: fixtureUser,
    onAuthStateChanged: callback => addEventListener('DOMContentLoaded', () => callback(fixtureUser), { once: true })
  })
};
addEventListener('DOMContentLoaded', () => {
  window.openCustomerWhatsApp = () => alert('UAT: WhatsApp is simulated. No message was sent.');
  window.fetchFiuuLink = async () => null;
});
