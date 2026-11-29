// Minimal in-memory stand-in for the Admin Firestore API used by handlers.js,
// so transaction logic can be unit-tested without the emulator. It enforces
// Firestore's rule that a transaction does every read before any write.
import { Timestamp } from "firebase-admin/firestore";

const clone = (v) => (v === undefined ? undefined : structuredCloneSafe(v));
function structuredCloneSafe(v) {
  if (v instanceof Timestamp) return v;
  if (Array.isArray(v)) return v.map(structuredCloneSafe);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, structuredCloneSafe(x)]));
  return v;
}
const comparable = (v) => (v instanceof Timestamp ? v.toMillis() : v);

class Snapshot {
  constructor(ref, data) {
    this.ref = ref;
    this.id = ref.id;
    this.exists = data !== undefined;
    this._data = data;
  }
  data() {
    return clone(this._data);
  }
  get(field) {
    return this._data?.[field];
  }
}

class DocRef {
  constructor(db, path) {
    this.db = db;
    this.path = path;
    this.id = path.split("/").pop();
  }
  async get() {
    return new Snapshot(this, clone(this.db.store.get(this.path)));
  }
  async create(data) {
    if (this.db.store.has(this.path)) throw Object.assign(new Error("ALREADY_EXISTS"), { code: 6 });
    this.db.store.set(this.path, clone(data));
  }
}

class Query {
  constructor(db, collection, filters = [], max = Infinity) {
    Object.assign(this, { db, collection, filters, max });
  }
  where(field, op, value) {
    return new Query(this.db, this.collection, [...this.filters, { field, op, value }], this.max);
  }
  limit(n) {
    return new Query(this.db, this.collection, this.filters, n);
  }
  doc(id = `auto_${++this.db.autoId}`) {
    return new DocRef(this.db, `${this.collection}/${id}`);
  }
  async get() {
    const docs = [];
    for (const [path, data] of this.db.store) {
      const parts = path.split("/");
      if (parts.length !== 2 || parts[0] !== this.collection) continue;
      const ok = this.filters.every(({ field, op, value }) => {
        const a = comparable(data[field]);
        const b = comparable(value);
        if (op === "==") return a === b;
        if (op === "<=") return a <= b;
        throw new Error(`fake: unsupported op ${op}`);
      });
      if (ok) docs.push(new Snapshot(new DocRef(this.db, path), clone(data)));
      if (docs.length >= this.max) break;
    }
    return { docs, empty: docs.length === 0, size: docs.length };
  }
}

class Transaction {
  constructor(db) {
    this.db = db;
    this.writes = [];
  }
  async get(refOrQuery) {
    if (this.writes.length) throw new Error("Firestore transactions require all reads before all writes");
    return refOrQuery.get();
  }
  create(ref, data) {
    this.writes.push(() => {
      if (this.db.store.has(ref.path)) throw new Error(`create: ${ref.path} exists`);
      this.db.store.set(ref.path, clone(data));
    });
  }
  set(ref, data, { merge = false } = {}) {
    this.writes.push(() => this.db.store.set(ref.path, merge ? { ...this.db.store.get(ref.path), ...clone(data) } : clone(data)));
  }
  update(ref, data) {
    this.writes.push(() => {
      if (!this.db.store.has(ref.path)) throw new Error(`update: ${ref.path} missing`);
      this.db.store.set(ref.path, { ...this.db.store.get(ref.path), ...clone(data) });
    });
  }
}

export class FakeFirestore {
  constructor(seed = {}) {
    this.store = new Map(Object.entries(seed).map(([k, v]) => [k, clone(v)]));
    this.autoId = 0;
  }
  doc(path) {
    return new DocRef(this, path);
  }
  collection(name) {
    return new Query(this, name);
  }
  async runTransaction(fn) {
    const tx = new Transaction(this);
    const result = await fn(tx); // a throw aborts: no writes applied
    tx.writes.forEach((w) => w());
    return result;
  }
  read(path) {
    return this.store.get(path);
  }
}
