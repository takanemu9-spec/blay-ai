from app.agents.base import BaseAgent


class QAAgent(BaseAgent):
    name = "QA Agent"

    def run(self, plan, task, context):
        plan = plan or {}
        task = task or {}
        context = context or {}

        research = context.get("Research Agent") or {}
        technical = context.get("Tech Agent") or {}

        checks = {
            "instruction_available": bool(plan.get("instruction")),
            "research_available": (
                research.get("status") == "completed"
                and research.get("passed") is True
            ),
            "technical_available": (
                technical.get("status") == "completed"
                and technical.get("passed") is True
            ),
        }

        passed = all(checks.values())

        return {
            "agent": self.name,
            "status": "completed" if passed else "needs_review",
            "task": task.get("task"),
            "checks": checks,
            "passed": passed,
        }
