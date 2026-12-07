from fastapi.testclient import TestClient
from app.main import app


def test_plan_endpoint_rejects_missing_api_key(monkeypatch):
    monkeypatch.setenv("BLAY_API_KEY", "test-secret-key")

    client = TestClient(app)

    response = client.post(
        "/plan",
        json={"prompt": "Test keamanan BLAY"}
    )

    assert response.status_code == 401


def test_protected_endpoints_reject_missing_api_key(monkeypatch):
    monkeypatch.setenv("BLAY_API_KEY", "test-secret-key")

    client = TestClient(app)

    endpoints = [
        ("GET", "/plan/security-test"),
        ("POST", "/plan/security-test/approve"),
        ("POST", "/plan/security-test/reject"),
        ("POST", "/plan/security-test/research-review/approve"),
        ("POST", "/plan/security-test/research-review/reject"),
        ("POST", "/plan/security-test/execute"),
    ]

    for method, path in endpoints:
        response = client.request(method, path)
        assert response.status_code == 401, f"{method} {path}"
