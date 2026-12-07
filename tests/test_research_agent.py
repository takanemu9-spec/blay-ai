from app.agents.research_agent import ResearchAgent


def test_research_agent_does_not_fake_completed_research():
    agent = ResearchAgent()

    result = agent.run(
        plan={"instruction": "Riset kebutuhan proyek BLAY"},
        task={"task": "Analisis kebutuhan"},
        context={},
    )

    assert result["status"] == "needs_review"
    assert result["passed"] is False
    assert result["findings"] == []
    assert result["evidence"] == []
    assert result["limitations"]


def test_research_agent_rejects_empty_instruction():
    agent = ResearchAgent()

    result = agent.run(
        plan={"instruction": ""},
        task={"task": "Analisis kebutuhan"},
        context={},
    )

    assert result["status"] == "needs_review"
    assert result["passed"] is False
