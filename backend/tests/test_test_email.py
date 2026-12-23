"""Send a signature test to your own inbox, to check it in real Outlook. Microsoft is replaced by a fake."""
import httpx

from app import mailer
from conftest import ADMIN, SARA


def _fake(monkeypatch):
    calls = []
    monkeypatch.setattr(mailer, "status", lambda: {"configured": True, "missing": [], "permission": "Mail.Send", "help": ""})
    monkeypatch.setattr(mailer, "get_token", lambda: "fake-token")
    monkeypatch.setattr(mailer, "transport", lambda url, token, payload: (calls.append(payload), httpx.Response(202))[1])
    return calls


def test_sends_the_signature_to_your_own_inbox_only(client, monkeypatch):
    calls = _fake(monkeypatch)
    tid = client.get("/api/templates", headers=ADMIN).json()[0]["id"]
    r = client.post(f"/api/templates/{tid}/test-email", headers=ADMIN)
    assert r.status_code == 200, r.text
    (payload,) = calls
    m = payload["message"]
    me = r.json()["to"]
    assert m["toRecipients"] == [{"emailAddress": {"address": me}}] and m["subject"].startswith("SignGuard test:")
    assert "<table" in m["body"]["content"]


def test_refuses_clearly_when_sending_is_not_set_up(client):
    tid = client.get("/api/templates", headers=ADMIN).json()[0]["id"]
    assert client.post(f"/api/templates/{tid}/test-email", headers=ADMIN).status_code == 409


def test_employees_cannot_send_tests(client, monkeypatch):
    _fake(monkeypatch)
    tid = client.get("/api/templates", headers=ADMIN).json()[0]["id"]
    assert client.post(f"/api/templates/{tid}/test-email", headers=SARA).status_code == 403
