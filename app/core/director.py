import hashlib
import json
import re
from uuid import uuid4
from datetime import datetime, timezone

from app.core.memory import save_plan, get_plan as memory_get_plan


def create_plan(prompt: str):
    if not prompt or not prompt.strip():
        raise ValueError("Instruksi tidak boleh kosong")

    project_id = str(uuid4())

    plan = {
        "project_id": project_id,
        "director": "BLAY Director",
        "instruction": prompt.strip(),
        "status": "awaiting_approval",
        "requires_approval": True,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "approval": {
            "status": "pending",
            "decided_at": None
        },
        "tasks": [
            {
                "agent": "Research Agent",
                "task": "Menganalisis kebutuhan dan mengumpulkan informasi proyek",
                "status": "pending",
                "result": None
            },
            {
                "agent": "Tech Agent",
                "task": "Menyusun solusi dan rancangan teknis berdasarkan hasil riset",
                "status": "pending",
                "result": None
            },
            {
                "agent": "QA Agent",
                "task": "Memeriksa kualitas dan kelengkapan hasil pekerjaan",
                "status": "pending",
                "result": None
            }
        ]
    }

    save_plan(plan, "project_created")
    return plan


def get_plan(project_id: str):
    return memory_get_plan(project_id)


def approve_plan(project_id: str):
    plan = get_plan(project_id)

    if plan is None:
        raise ValueError("Project tidak ditemukan")

    if plan["status"] != "awaiting_approval":
        raise ValueError("Project tidak sedang menunggu persetujuan")

    now = datetime.now(timezone.utc).isoformat()

    plan["status"] = "approved"
    plan["requires_approval"] = False
    plan["approval"] = {
        "status": "approved",
        "decided_at": now
    }

    save_plan(plan, "project_approved")
    return plan


def reject_plan(project_id: str):
    plan = get_plan(project_id)

    if plan is None:
        raise ValueError("Project tidak ditemukan")

    if plan["status"] != "awaiting_approval":
        raise ValueError("Project tidak sedang menunggu persetujuan")

    now = datetime.now(timezone.utc).isoformat()

    plan["status"] = "rejected"
    plan["requires_approval"] = False
    plan["approval"] = {
        "status": "rejected",
        "decided_at": now
    }

    save_plan(plan, "project_rejected")
    return plan


def _research_result_hash(result: dict) -> str:
    serialized_result = json.dumps(
        result,
        sort_keys=True,
        ensure_ascii=False,
        separators=(",", ":"),
    )
    return hashlib.sha256(serialized_result.encode("utf-8")).hexdigest()


def _decide_research_review(project_id: str, result_hash: str, decision: str):
    if not isinstance(result_hash, str) or not re.fullmatch(
        r"[0-9a-f]{64}", result_hash
    ):
        raise ValueError("Hash hasil Research harus berupa SHA-256 yang valid")

    plan = get_plan(project_id)

    if plan is None:
        raise ValueError("Project tidak ditemukan")

    execution = plan.get("execution")
    if (
        plan.get("status") != "needs_review"
        or not isinstance(execution, dict)
        or execution.get("status") != "needs_review"
    ):
        raise ValueError("Project tidak sedang menunggu review Research")

    review = plan.get("review")
    if not isinstance(review, dict):
        raise ValueError("Review Research tidak tersedia")
    if review.get("status") != "pending":
        raise ValueError("Review Research tidak sedang menunggu keputusan")

    if review.get("agent") != "Research Agent":
        raise ValueError("Review bukan untuk Research Agent")

    snapshot = review.get("result_snapshot")
    if not isinstance(snapshot, dict):
        raise ValueError("Snapshot hasil Research tidak tersedia")

    stored_hash = review.get("result_hash")
    calculated_hash = _research_result_hash(snapshot)
    if not stored_hash or calculated_hash != stored_hash:
        raise ValueError("Hash snapshot hasil Research tidak valid")

    tasks = plan.get("tasks")
    if not isinstance(tasks, list):
        raise ValueError("Daftar task project tidak valid")

    research_tasks = [
        task for task in tasks
        if isinstance(task, dict)
        and task.get("agent") == "Research Agent"
    ]
    if len(research_tasks) != 1:
        raise ValueError("Project harus memiliki tepat satu task Research")

    research_task = research_tasks[0]
    if research_task.get("status") != "needs_review":
        raise ValueError("Task Research tidak sedang menunggu review")

    if research_task.get("result") != snapshot:
        raise ValueError("Hasil Research berubah sejak review diajukan")

    if result_hash != stored_hash:
        raise ValueError("Hash hasil Research tidak cocok")

    decided_at = datetime.now(timezone.utc).isoformat()
    review["status"] = decision
    review["decided_at"] = decided_at
    review["decision"] = decision

    save_plan(
        plan,
        f"research_review_{decision}",
        {"agent": "Research Agent", "result_hash": stored_hash},
    )
    return plan


def approve_research_review(project_id: str, result_hash: str):
    return _decide_research_review(project_id, result_hash, "approved")


def reject_research_review(project_id: str, result_hash: str):
    return _decide_research_review(project_id, result_hash, "rejected")
