from app.agents.tech_agent import TechAgent


def test_tech_agent_pauses_when_research_needs_review():
    agent = TechAgent()

    result = agent.run(
        plan={"instruction": "Riset kebutuhan proyek BLAY"},
        task={"task": "Susun solusi teknis"},
        context={
            "Research Agent": {
                "status": "needs_review",
                "findings": [],
                "evidence": [],
                "limitations": ["Riset eksternal belum diaktifkan."],
                "passed": False,
            }
        },
    )

    assert result["status"] == "needs_review"
    assert result["based_on"] == []
    assert result["implementation_steps"] == []
    assert result["limitations"] == ["Riset eksternal belum diaktifkan."]
    assert result["passed"] is False
