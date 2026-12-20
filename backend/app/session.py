from dataclasses import asdict, dataclass, field
from datetime import datetime, timezone
import json
import os
import sqlite3
import time
from uuid import uuid4

@dataclass
class Member:
    member_id: str
    relation: str = 'self'
    confirmed: dict = field(default_factory=dict)
    pending: dict = field(default_factory=dict)
    asked: list[str] = field(default_factory=list)
    declined: list[str] = field(default_factory=list)
    current_fact: str | None = None

@dataclass
class Session:
    session_id: str
    created_at: str
    members: dict[str, Member] = field(default_factory=dict)
    active_member_id: str = ''
    pending_household: dict | None = None

class SessionStore:
    """In-memory session store by default (privacy-first).
    Set HAQ_SESSION_DB=/path/to/file.sqlite for optional short-lived persistence
    that survives backend restarts and auto-expires after HAQ_SESSION_TTL_SECONDS.
    """
    def __init__(self):
        self.sessions: dict[str, Session] = {}
        self.db_path = os.getenv('HAQ_SESSION_DB', '').strip() or None
        self.ttl_seconds = int(os.getenv('HAQ_SESSION_TTL_SECONDS', '1800'))
        if self.db_path:
            self._init_db()

    def _connect(self) -> sqlite3.Connection:
        return sqlite3.connect(self.db_path)

    def _init_db(self) -> None:
        with self._connect() as conn:
            conn.execute(
                'CREATE TABLE IF NOT EXISTS sessions (session_id TEXT PRIMARY KEY, payload TEXT NOT NULL, expires_at REAL NOT NULL)'
            )
            conn.commit()
        self._prune_expired()

    def _prune_expired(self) -> None:
        if not self.db_path:
            return
        with self._connect() as conn:
            conn.execute('DELETE FROM sessions WHERE expires_at <= ?', (time.time(),))
            conn.commit()

    def persist(self, session: Session) -> None:
        if not self.db_path:
            return
        payload = json.dumps({
            'session_id': session.session_id,
            'created_at': session.created_at,
            'active_member_id': session.active_member_id,
            'pending_household': session.pending_household,
            'members': {mid: asdict(m) for mid, m in session.members.items()},
        }, ensure_ascii=False)
        expires_at = time.time() + self.ttl_seconds
        with self._connect() as conn:
            conn.execute(
                'INSERT OR REPLACE INTO sessions (session_id, payload, expires_at) VALUES (?, ?, ?)',
                (session.session_id, payload, expires_at),
            )
            conn.commit()

    def _load(self, session_id: str) -> Session | None:
        if not self.db_path:
            return None
        self._prune_expired()
        with self._connect() as conn:
            row = conn.execute(
                'SELECT payload FROM sessions WHERE session_id = ? AND expires_at > ?',
                (session_id, time.time()),
            ).fetchone()
        if not row:
            return None
        data = json.loads(row[0])
        members = {mid: Member(**mdata) for mid, mdata in data['members'].items()}
        session = Session(
            session_id=data['session_id'],
            created_at=data['created_at'],
            members=members,
            active_member_id=data['active_member_id'],
            pending_household=data.get('pending_household'),
        )
        self.sessions[session_id] = session
        return session

    def create(self) -> Session:
        session_id = f's_{uuid4().hex[:12]}'
        member_id = 'm1'
        session = Session(session_id, datetime.now(timezone.utc).isoformat(), {member_id: Member(member_id)}, member_id)
        self.sessions[session_id] = session
        self.persist(session)
        return session

    def get(self, session_id: str) -> Session:
        if session_id in self.sessions:
            return self.sessions[session_id]
        loaded = self._load(session_id)
        if loaded is not None:
            return loaded
        raise KeyError(session_id)

    def reset(self, session_id: str) -> None:
        self.sessions.pop(session_id, None)
        if self.db_path:
            with self._connect() as conn:
                conn.execute('DELETE FROM sessions WHERE session_id = ?', (session_id,))
                conn.commit()

store = SessionStore()
