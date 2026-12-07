from app.agents.base import BaseAgent


class TechAgent(BaseAgent):
    name = "Tech Agent"

    def run(self, plan, task, context):
        research = (context or {}).get("Research Agent") or {}

        research_is_ready = (
            research.get("status") == "completed"
            and research.get("passed") is True
        )

        if not research_is_ready:
            return {
                "agent": self.name,
                "status": "needs_review",
                "task": (task or {}).get("task"),
                "based_on": research.get("findings", []),
                "implementation_steps": [],
                "limitations": research.get(
                    "limitations",
                    ["Hasil riset belum siap untuk ditindaklanjuti."]
                ),
                "passed": False,
            }

        return {
            "agent": self.name,
            "status": "completed",
            "task": (task or {}).get("task"),
            "based_on": research.get("findings", []),
            "implementation_steps": [
                "Analisis kebutuhan proyek.",
                "Susun solusi teknis.",
                "Tentukan urutan implementasi.",
                "Siapkan kriteria pemeriksaan."
            ],
            "limitations": [],
            "passed": True,
        }
