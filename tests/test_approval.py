import hashlib
import json

import pytest
from app.core import director


def sample_plan(status="awaiting_approval"):
    return {
        "project_id": "approval-001",
        "status": status,
        "requires_approval": status == "awaiting_approval",
        "approval": {
            "status": "pending" if status == "awaiting_approval" else status,
            "decided_at": None,
        },
        "tasks": [],
    }


def setup_plan(monkeypatch, plan):
    monkeypatch.setattr(
        director, "get_plan",
        lambda project_id: plan
    )
    monkeypatch.setattr(
        director, "save_plan",
        lambda *args: None
    )


def sample_research_review_plan():
    research_result = {
        "agent": "Research Agent",
        "status": "needs_review",
        "findings": [],
        "evidence": [],
        "limitations": ["Belum diverifikasi"],
        "passed": False,
    }
    serialized_result = json.dumps(
        research_result,
        sort_keys=True,
        ensure_ascii=False,
        separators=(",", ":"),
    )
    result_hash = hashlib.sha256(
        serialized_result.encode("utf-8")
    ).hexdigest()
    return {
        "project_id": "approval-001",
        "status": "needs_review",
        "requires_approval": False,
        "execution": {"status": "needs_review"},
        "tasks": [{
            "agent": "Research Agent",
            "status": "needs_review",
            "result": research_result,
        }],
        "review": {
            "status": "pending",
            "agent": "Research Agent",
            "result_hash": result_hash,
            "result_snapshot": json.loads(serialized_result),
            "requested_at": "2026-12-07T00:00:00+00:00",
        },
    }, result_hash


def test_approval_success(monkeypatch):
    plan = sample_plan()
    setup_plan(monkeypatch, plan)

    result = director.approve_plan("approval-001")

    assert result["status"] == "approved"
    assert result["requires_approval"] is False
    assert result["approval"]["status"] == "approved"
    assert result["approval"]["decided_at"] is not None


def test_rejection_success(monkeypatch):
    plan = sample_plan()
    setup_plan(monkeypatch, plan)

    result = director.reject_plan("approval-001")

    assert result["status"] == "rejected"
    assert result["requires_approval"] is False
    assert result["approval"]["status"] == "rejected"


def test_approval_repeated_rejected(monkeypatch):
    plan = sample_plan("approved")
    setup_plan(monkeypatch, plan)

    with pytest.raises(ValueError):
        director.approve_plan("approval-001")


def test_rejection_repeated_rejected(monkeypatch):
    plan = sample_plan("rejected")
    setup_plan(monkeypatch, plan)

    with pytest.raises(ValueError):
        director.reject_plan("approval-001")


def test_approval_after_rejection_rejected(monkeypatch):
    plan = sample_plan("rejected")
    setup_plan(monkeypatch, plan)

    with pytest.raises(ValueError):
        director.approve_plan("approval-001")


def test_rejection_after_approval_rejected(monkeypatch):
    plan = sample_plan("approved")
    setup_plan(monkeypatch, plan)

    with pytest.raises(ValueError):
        director.reject_plan("approval-001")


def test_approval_missing_project(monkeypatch):
    setup_plan(monkeypatch, None)

    with pytest.raises(ValueError):
        director.approve_plan("missing-project")


def test_rejection_missing_project(monkeypatch):
    setup_plan(monkeypatch, None)

    with pytest.raises(ValueError):
        director.reject_plan("missing-project")


def test_approve_research_review_success(monkeypatch):
    plan, result_hash = sample_research_review_plan()
    saved = []
    monkeypatch.setattr(director, "get_plan", lambda project_id: plan)
    monkeypatch.setattr(
        director, "save_plan",
        lambda *args: saved.append(args),
    )

    result = director.approve_research_review("approval-001", result_hash)

    assert result["review"]["status"] == "approved"
    assert result["review"]["decision"] == "approved"
    assert result["review"]["decided_at"]
    assert result["status"] == "needs_review"
    assert result["execution"]["status"] == "needs_review"
    assert saved[0][1] == "research_review_approved"
    assert saved[0][2]["result_hash"] == result_hash


def test_reject_research_review_success(monkeypatch):
    plan, result_hash = sample_research_review_plan()
    saved = []
    monkeypatch.setattr(director, "get_plan", lambda project_id: plan)
    monkeypatch.setattr(
        director, "save_plan",
        lambda *args: saved.append(args),
    )

    result = director.reject_research_review("approval-001", result_hash)

    assert result["review"]["status"] == "rejected"
    assert result["review"]["decision"] == "rejected"
    assert result["review"]["decided_at"]
    assert result["status"] == "needs_review"
    assert saved[0][1] == "research_review_rejected"


def test_research_review_rejects_mismatched_hash(monkeypatch):
    plan, expected_hash = sample_research_review_plan()
    setup_plan(monkeypatch, plan)
    wrong_hash = "0" * 64
    if wrong_hash == expected_hash:
        wrong_hash = "1" * 64

    with pytest.raises(ValueError, match="Hash hasil Research tidak cocok"):
        director.approve_research_review("approval-001", wrong_hash)

    assert plan["review"]["status"] == "pending"


def test_research_review_rejects_malformed_hash(monkeypatch):
    plan, _ = sample_research_review_plan()
    setup_plan(monkeypatch, plan)

    with pytest.raises(ValueError, match="SHA-256 yang valid"):
        director.approve_research_review("approval-001", "not-a-hash")


@pytest.mark.parametrize(
    ("field", "value", "message"),
    [
        ("status", "approved", "Project tidak sedang menunggu"),
        ("execution_status", "running", "Project tidak sedang menunggu"),
        ("task_status", "completed", "Task Research tidak sedang menunggu"),
    ],
)
def test_research_review_requires_pending_project_and_task_states(
    monkeypatch, field, value, message
):
    plan, result_hash = sample_research_review_plan()
    if field == "status":
        plan["status"] = value
    elif field == "execution_status":
        plan["execution"]["status"] = value
    else:
        plan["tasks"][0]["status"] = value
    setup_plan(monkeypatch, plan)

    with pytest.raises(ValueError, match=message):
        director.approve_research_review("approval-001", result_hash)


def test_research_review_requires_exactly_one_research_task(monkeypatch):
    plan, result_hash = sample_research_review_plan()
    plan["tasks"].append(dict(plan["tasks"][0]))
    setup_plan(monkeypatch, plan)

    with pytest.raises(ValueError, match="tepat satu task Research"):
        director.approve_research_review("approval-001", result_hash)


def test_research_review_rejects_stale_result(monkeypatch):
    plan, result_hash = sample_research_review_plan()
    plan["tasks"][0]["result"]["findings"].append("changed")
    setup_plan(monkeypatch, plan)

    with pytest.raises(ValueError, match="Hasil Research berubah"):
        director.approve_research_review("approval-001", result_hash)


def test_research_review_rejects_tampered_snapshot_hash(monkeypatch):
    plan, result_hash = sample_research_review_plan()
    plan["review"]["result_snapshot"]["limitations"].append("changed")
    setup_plan(monkeypatch, plan)

    with pytest.raises(ValueError, match="Hash snapshot.*tidak valid"):
        director.approve_research_review("approval-001", result_hash)


def test_research_review_decision_cannot_be_repeated(monkeypatch):
    plan, result_hash = sample_research_review_plan()
    plan["review"]["status"] = "approved"
    setup_plan(monkeypatch, plan)

    with pytest.raises(ValueError, match="tidak sedang menunggu"):
        director.reject_research_review("approval-001", result_hash)


@pytest.mark.parametrize(
    ("first_decision", "second_decision"),
    [
        ("approve", "approve"),
        ("approve", "reject"),
        ("reject", "approve"),
        ("reject", "reject"),
    ],
)
def test_research_review_rejects_duplicate_decisions(
    monkeypatch, first_decision, second_decision
):
    plan, result_hash = sample_research_review_plan()
    setup_plan(monkeypatch, plan)

    getattr(director, f"{first_decision}_research_review")(
        "approval-001", result_hash
    )

    with pytest.raises(ValueError, match="tidak sedang menunggu"):
        getattr(director, f"{second_decision}_research_review")(
            "approval-001", result_hash
        )
