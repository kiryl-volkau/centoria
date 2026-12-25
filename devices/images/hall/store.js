// Everything the hall keeps, and the ordered log of facts that the host reads.
import { DatabaseSync } from 'node:sqlite';

export function openStore(file) {
  const db = new DatabaseSync(file);
  db.exec(`PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS posts (n INTEGER PRIMARY KEY AUTOINCREMENT, by TEXT NOT NULL, text TEXT NOT NULL, reply INTEGER REFERENCES posts(n));
    CREATE TABLE IF NOT EXISTS mail (n INTEGER PRIMARY KEY AUTOINCREMENT, by TEXT NOT NULL, subject TEXT NOT NULL, text TEXT NOT NULL, answers INTEGER);
    CREATE TABLE IF NOT EXISTS mail_to (mail INTEGER NOT NULL REFERENCES mail(n), person TEXT NOT NULL, seen INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (mail, person));
    CREATE TABLE IF NOT EXISTS documents (n INTEGER PRIMARY KEY AUTOINCREMENT, by TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS revisions (document INTEGER NOT NULL REFERENCES documents(n), rev INTEGER NOT NULL, by TEXT NOT NULL, title TEXT NOT NULL, text TEXT NOT NULL, based INTEGER, PRIMARY KEY (document, rev));
    CREATE TABLE IF NOT EXISTS seen (person TEXT NOT NULL, item TEXT NOT NULL, PRIMARY KEY (person, item)) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS receipts (seq INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, by TEXT, op TEXT, event TEXT UNIQUE, body TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS receipts_op ON receipts (op) WHERE op IS NOT NULL;
    CREATE TABLE IF NOT EXISTS repositories (name TEXT PRIMARY KEY, stamp TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS commits (sha TEXT NOT NULL, repository TEXT NOT NULL, by TEXT, message TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (sha, repository));`);
  const q = (sql) => db.prepare(sql);
  const addReceipt = q('INSERT INTO receipts (at, by, op, event, body) VALUES (?, ?, ?, ?, ?) ON CONFLICT (event) DO NOTHING');
  const shape = (r) => ({ seq: r.seq, atWall: r.at, by: r.by, ...(r.op ? { op: r.op } : {}), ...JSON.parse(r.body) });
  const listeners = [];

  function receipt(kind, by, op, body, event = null, at = Date.now()) {
    const r = addReceipt.run(at, by, op ?? null, event, JSON.stringify({ kind, ...body }));
    if (r.changes) pending.push(Number(r.lastInsertRowid));
  }
  let pending = [];
  /** Changes and their receipts commit together or not at all. */
  function change(work) {
    if (db.isTransaction) return work();
    db.exec('BEGIN IMMEDIATE');
    let value;
    try { value = work(); db.exec('COMMIT'); } catch (e) { pending = []; db.exec('ROLLBACK'); throw e; }
    const out = pending;
    pending = [];
    for (const seq of out) { const r = shape(q('SELECT * FROM receipts WHERE seq = ?').get(seq)); for (const l of listeners) l(r); }
    return value;
  }
  const first = (person, item) => q('INSERT INTO seen VALUES (?, ?) ON CONFLICT DO NOTHING').run(person, item).changes > 0;

  return {
    db, q, receipt, change,
    onReceipt(l) { listeners.push(l); },
    lastSeq: () => q('SELECT COALESCE(MAX(seq), 0) AS n FROM receipts').get().n,
    after: (seq, limit) => q('SELECT * FROM receipts WHERE seq > ? ORDER BY seq LIMIT ?').all(seq, limit).map(shape),
    ofOp: (op) => q('SELECT * FROM receipts WHERE op = ? ORDER BY seq').all(op).map(shape),

    post(me, text, reply) {
      return change(() => {
        if (reply && !q('SELECT 1 FROM posts WHERE n = ?').get(reply)) return null;
        const n = Number(q('INSERT INTO posts (by, text, reply) VALUES (?, ?, ?)').run(me.p, text, reply ?? null).lastInsertRowid);
        receipt('post', me.p, me.op, { post: 'p' + n, text, ...(reply ? { replyTo: 'p' + reply } : {}) });
        return n;
      });
    },
    /** A post on the shown page counts as read once per person. */
    postsShown(me, posts) {
      change(() => { for (const p of posts) if (p.by !== me.p && first(me.p, 'p' + p.n)) receipt('post_read', me.p, me.op, { post: 'p' + p.n, author: p.by }); });
    },
    send(me, to, subject, text, answers) {
      return change(() => {
        const n = Number(q('INSERT INTO mail (by, subject, text, answers) VALUES (?, ?, ?, ?)').run(me.p, subject, text, answers ?? null).lastInsertRowid);
        for (const p of to) q('INSERT INTO mail_to (mail, person) VALUES (?, ?)').run(n, p);
        receipt('mail_sent', me.p, me.op, { mail: 'm' + n, to, subject, text });
        return n;
      });
    },
    mailShown(me, m) {
      change(() => { if (q('UPDATE mail_to SET seen = 1 WHERE mail = ? AND person = ? AND seen = 0').run(m.n, me.p).changes) receipt('mail_read', me.p, me.op, { mail: 'm' + m.n, from: m.by }); });
    },
    saveDocument(me, document, based, title, text) {
      return change(() => {
        const n = document ?? Number(q('INSERT INTO documents (by) VALUES (?)').run(me.p).lastInsertRowid);
        if (document && !q('SELECT 1 FROM revisions WHERE document = ? AND rev = ?').get(document, based)) return null;
        const rev = q('SELECT COALESCE(MAX(rev), 0) + 1 AS r FROM revisions WHERE document = ?').get(n).r;
        q('INSERT INTO revisions VALUES (?, ?, ?, ?, ?, ?)').run(n, rev, me.p, title, text, document ? based : null);
        receipt('document_saved', me.p, me.op, { document: 'd' + n, revision: rev, title, text, ...(document ? { basedOn: based } : {}) });
        return { n, rev };
      });
    },
    documentShown(me, r) {
      change(() => { if (r.by !== me.p && first(me.p, `d${r.document}.${r.rev}`)) receipt('document_read', me.p, me.op, { document: 'd' + r.document, revision: r.rev, author: r.by }); });
    },
  };
}
