from app.agents.base import BaseAgent


class ResearchAgent(BaseAgent):
    name = "Research Agent"

    def run(self, plan, task, context):
        instruction = (plan or {}).get("instruction", "").strip()
        task_description = (task or {}).get("task", "")

        limitations = []

        if not instruction:
            limitations.append("Instruksi riset belum tersedia.")

        limitations.append(
            "Riset eksternal belum diaktifkan. "
            "Temuan dan sumber belum dapat diverifikasi."
        )

        return {
            "agent": self.name,
            "status": "needs_review",
            "objective": instruction,
            "task": task_description,
            "findings": [],
            "evidence": [],
            "limitations": limitations,
            "passed": False,
        }
