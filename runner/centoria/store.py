"""The world's one database: state, the log, what minds were shown, and the services' content."""
import json
import sqlite3

SCHEMA = """
create table if not exists state (k text primary key, v text not null);
create table if not exists events (
  id integer primary key, day int, hour int, kind text, actor text, place text, text text, data text);
create index if not exists events_actor on events(actor, id);
create table if not exists turns (
  id integer primary key, day int, hour int, actor text, model text, messages text,
  ms int, tokens_in int, tokens_out int);
create index if not exists turns_actor on turns(actor, id);
create table if not exists posts (
  id integer primary key, day int, hour int, author text, text text, reply_to int);
create table if not exists mail (
  id integer primary key, day int, hour int, sender text, recipient text, text text, unread int default 1);
create table if not exists docs (
  id integer primary key, day int, hour int, author text, title text, text text, edition int default 1);
create table if not exists days (day int primary key, stats text);
create table if not exists firsts (
  kind text primary key, title text, day int, hour int, actor text, text text, event int);
create table if not exists memories (person text, day int, before text, after text, primary key (person, day));
"""


class Store:
    on_event = None  # chronicle.py reads each event as it is written

    def __init__(self, path):
        self.db = sqlite3.connect(path, isolation_level=None, check_same_thread=False)
        self.db.row_factory = sqlite3.Row
        self.db.executescript(SCHEMA)

    def rows(self, sql, *args):
        return [dict(r) for r in self.db.execute(sql, args).fetchall()]

    def run(self, sql, *args):
        return self.db.execute(sql, args).lastrowid

    # state: one JSON document per key
    def load(self, key, default=None):
        row = self.db.execute("select v from state where k=?", (key,)).fetchone()
        return json.loads(row["v"]) if row else default

    def save(self, key, value):
        self.run("insert into state(k, v) values(?, ?) on conflict(k) do update set v=excluded.v",
                 key, json.dumps(value))

    # the log
    def event(self, day, hour, kind, actor, text, place=None, data=None):
        id = self.run("insert into events(day, hour, kind, actor, place, text, data) values(?,?,?,?,?,?,?)",
                      day, hour, kind, actor, place, text, json.dumps(data) if data is not None else None)
        if self.on_event:
            self.on_event(id, day, hour, kind, actor, text, place, data)
        return id

    def events(self, after=0, actor=None, kinds=None, limit=200):
        sql, args = "select * from events where id > ?", [after]
        if actor:
            sql += " and actor = ?"
            args.append(actor)
        if kinds:
            sql += " and kind in (%s)" % ",".join("?" * len(kinds))
            args += list(kinds)
        rows = self.rows(sql + " order by id desc limit ?", *args, limit)
        return rows[::-1]

    def turn(self, day, hour, actor, model, messages, ms, tokens_in, tokens_out):
        return self.run("insert into turns(day, hour, actor, model, messages, ms, tokens_in, tokens_out)"
                        " values(?,?,?,?,?,?,?,?)", day, hour, actor, model, json.dumps(messages), ms,
                        tokens_in, tokens_out)
