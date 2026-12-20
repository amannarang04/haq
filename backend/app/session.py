from dataclasses import dataclass, field
from datetime import datetime, timezone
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
    def __init__(self):
        self.sessions: dict[str, Session] = {}

    def create(self) -> Session:
        session_id = f's_{uuid4().hex[:12]}'
        member_id = 'm1'
        session = Session(session_id, datetime.now(timezone.utc).isoformat(), {member_id: Member(member_id)}, member_id)
        self.sessions[session_id] = session
        return session

    def get(self, session_id: str) -> Session:
        if session_id not in self.sessions:
            raise KeyError(session_id)
        return self.sessions[session_id]

    def reset(self, session_id: str) -> None:
        self.sessions.pop(session_id, None)

store = SessionStore()
