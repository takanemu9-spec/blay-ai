from fastapi import FastAPI, HTTPException, Depends
from pydantic import BaseModel

from app.core.director import (
    create_plan,
    get_plan,
    approve_plan,
    reject_plan,
    approve_research_review,
    reject_research_review,
)
from app.core.executor import execute_plan
from app.core.security import verify_api_key

app = FastAPI(
    title="BLAY AI",
    description="Multi-Agent AI Operating System",
    version="0.3.0"
)


class PlanRequest(BaseModel):
    prompt: str


class ResearchReviewDecision(BaseModel):
    result_hash: str


@app.get("/")
def home():
    return {
        "name": "BLAY AI",
        "version": "0.3.0",
        "status": "online"
    }


@app.post("/plan", dependencies=[Depends(verify_api_key)])
def create_project_plan(request: PlanRequest):
    try:
        return create_plan(request.prompt)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))


@app.get("/plan/{project_id}", dependencies=[Depends(verify_api_key)])
def read_project_plan(project_id: str):
    plan = get_plan(project_id)

    if plan is None:
        raise HTTPException(
            status_code=404,
            detail="Project tidak ditemukan"
        )

    return plan


@app.post("/plan/{project_id}/approve", dependencies=[Depends(verify_api_key)])
def approve_project(project_id: str):
    try:
        return approve_plan(project_id)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))


@app.post("/plan/{project_id}/reject", dependencies=[Depends(verify_api_key)])
def reject_project(project_id: str):
    try:
        return reject_plan(project_id)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))


@app.post(
    "/plan/{project_id}/research-review/approve",
    dependencies=[Depends(verify_api_key)],
)
def approve_project_research_review(
    project_id: str,
    decision: ResearchReviewDecision,
):
    try:
        return approve_research_review(project_id, decision.result_hash)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))


@app.post(
    "/plan/{project_id}/research-review/reject",
    dependencies=[Depends(verify_api_key)],
)
def reject_project_research_review(
    project_id: str,
    decision: ResearchReviewDecision,
):
    try:
        return reject_research_review(project_id, decision.result_hash)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))

@app.post("/plan/{project_id}/execute", dependencies=[Depends(verify_api_key)])
def execute_project(project_id: str):
    plan = get_plan(project_id)

    if plan is None:
        raise HTTPException(
            status_code=404,
            detail="Project tidak ditemukan"
        )

    try:
        return execute_plan(plan)
    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )
