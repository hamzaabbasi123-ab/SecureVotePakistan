from fastapi import FastAPI, Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from sqlalchemy import select, func
from sqlalchemy.exc import IntegrityError
from uuid import UUID
from .database import Base, engine, get_db
from . import models, schemas, security
from .demo_data import DEMO_REGISTRY, DEMO_ELECTION
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="SecureVote Pakistan - Educational Prototype", description="Fictional-data classroom demo. Face verification is simulated.")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
Base.metadata.create_all(bind=engine)
bearer = HTTPBearer(auto_error=False)

def seed(db):
    if not db.scalar(select(models.RegistryVoter).limit(1)):
        for item in DEMO_REGISTRY:
            db.add(models.RegistryVoter(cnic=item["cnic"], full_name=item["full_name"], face_enrolled=item["face_enrolled"]))
    election = db.scalar(select(models.Election).limit(1))
    if not election:
        election = models.Election(title=DEMO_ELECTION["title"], description=DEMO_ELECTION["description"], status="active")
        db.add(election); db.flush()
        for name in DEMO_ELECTION["candidates"]:
            db.add(models.Candidate(election_id=election.id, name=name))
    db.commit()

with next(get_db()) as seed_db:
    seed(seed_db)

def current_user(creds: HTTPAuthorizationCredentials = Depends(bearer), db: Session = Depends(get_db)):
    if not creds:
        raise HTTPException(401, "Missing bearer token")
    try:
        payload = security.decode_token(creds.credentials)
        user = db.get(models.User, UUID(payload["sub"]))
    except Exception:
        user = None
    if not user:
        raise HTTPException(401, "Invalid session")
    return user

def require_admin(user: models.User = Depends(current_user)):
    if user.role != "admin":
        raise HTTPException(
            status_code=403,
            detail="Administrator access required."
        )
    return user

@app.get("/")
def root():
    return {"message": "SecureVote Pakistan demo API", "warning": "Fictional records only; simulated face verification."}

@app.post("/auth/signup")
def signup(data: schemas.SignupRequest, db: Session = Depends(get_db)):
    registry = db.scalar(select(models.RegistryVoter).where(models.RegistryVoter.cnic == data.cnic, models.RegistryVoter.status == "eligible"))
    if not registry:
        raise HTTPException(403, "CNIC is not in the demo pre-enrolled eligible voter registry.")
    if db.scalar(select(models.User).where(models.User.cnic == data.cnic)):
        raise HTTPException(409, "An account is already associated with this CNIC.")
    if db.scalar(select(models.User).where(models.User.email == data.email.lower())):
        raise HTTPException(409, "Email already registered.")
    user = models.User(full_name=data.full_name, email=data.email.lower(), cnic=data.cnic, password_hash=security.hash_password(data.password))
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Registration conflict.")
    return {"message": "Account created. Login to continue; no facial verification occurs at signup."}

@app.post("/auth/login")
def login(data: schemas.LoginRequest, db: Session = Depends(get_db)):
    user = db.scalar(select(models.User).where(models.User.email == data.email.lower()))
    if not user or not security.verify_password(data.password, user.password_hash):
        raise HTTPException(401, "Incorrect email or password")
    return {"access_token": security.create_token(str(user.id)), "token_type": "bearer"}

@app.get("/auth/me")
def me(user: models.User = Depends(current_user)):
    return {
        "id": str(user.id),
        "full_name": user.full_name,
        "email": user.email,
        "role": user.role
    }

@app.get("/elections")
def elections(db: Session = Depends(get_db)):
    return db.scalars(select(models.Election)).all()

@app.get("/elections/{election_id}/candidates")
def candidates(election_id: UUID, db: Session = Depends(get_db)):
    return db.scalars(select(models.Candidate).where(models.Candidate.election_id == election_id)).all()

@app.post("/voting/demo-verify")
def demo_verify(data: schemas.DemoVerifyRequest, user: models.User = Depends(current_user), db: Session = Depends(get_db)):
    # Simulation only: does not capture, process, or compare a face.
    if user.cnic != data.cnic:
        raise HTTPException(403, "The CNIC claim does not match the account's demo CNIC.")
    registry = db.scalar(select(models.RegistryVoter).where(models.RegistryVoter.cnic == data.cnic, models.RegistryVoter.status == "eligible"))
    if not registry or not registry.face_enrolled:
        raise HTTPException(403, "No eligible demo enrollment record.")
    election = db.get(models.Election, data.election_id)
    if not election or election.status != "active":
        raise HTTPException(400, "Election is not active.")
    elig = db.scalar(select(models.Eligibility).where(models.Eligibility.voter_registry_id == registry.id, models.Eligibility.election_id == election.id))
    if not elig:
        elig = models.Eligibility(voter_registry_id=registry.id, election_id=election.id, has_voted=False)
        db.add(elig); db.commit()
    if elig.has_voted:
        raise HTTPException(409, "This voter record has already voted in this election.")
    session = models.VerificationSession(user_id=user.id, election_id=election.id, registry_id=registry.id, verified=True)
    db.add(session); db.commit()
    return {"verified": True, "verification_session_id": str(session.id), "message": "Demo verification simulated. No biometric matching performed."}

@app.post("/votes/cast")
def cast_vote(data: schemas.VoteRequest, user: models.User = Depends(current_user), db: Session = Depends(get_db)):
    election = db.get(models.Election, data.election_id)
    if not election or election.status != "active":
        raise HTTPException(400, "Election is not active.")
    registry = db.scalar(select(models.RegistryVoter).where(models.RegistryVoter.cnic == user.cnic, models.RegistryVoter.status == "eligible"))
    if not registry:
        raise HTTPException(403, "Not eligible.")
    verified_session = db.scalar(select(models.VerificationSession).where(models.VerificationSession.user_id == user.id, models.VerificationSession.election_id == election.id, models.VerificationSession.verified == True).order_by(models.VerificationSession.created_at.desc()))
    if not verified_session:
        raise HTTPException(403, "Complete demo verification first.")
    candidate = db.scalar(select(models.Candidate).where(models.Candidate.id == data.candidate_id, models.Candidate.election_id == election.id))
    if not candidate:
        raise HTTPException(400, "Candidate does not belong to this election.")
    elig = db.scalar(select(models.Eligibility).where(models.Eligibility.voter_registry_id == registry.id, models.Eligibility.election_id == election.id))
    if not elig:
        elig = models.Eligibility(voter_registry_id=registry.id, election_id=election.id, has_voted=False)
        db.add(elig); db.flush()
    if elig.has_voted:
        raise HTTPException(409, "Already voted.")
    # Prototype only; real voting requires a stronger, independently reviewed secret-ballot design.
    db.add(models.Ballot(election_id=election.id, candidate_id=candidate.id))
    elig.has_voted = True
    verified_session.verified = False
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Vote submission conflict.")
    return {"message": "Demo vote submitted. Ballot choices are not displayed in this response."}

@app.get("/results")
def results(db: Session = Depends(get_db)):
    elections = db.scalars(select(models.Election)).all()
    output=[]
    for e in elections:
        candidates=db.scalars(select(models.Candidate).where(models.Candidate.election_id == e.id)).all()
        rows=[]
        for c in candidates:
            count=db.scalar(select(func.count(models.Ballot.id)).where(models.Ballot.election_id == e.id, models.Ballot.candidate_id == c.id))
            rows.append({"candidate_id": str(c.id), "candidate_name": c.name, "votes": count})
        output.append({"election_id": str(e.id), "title": e.title, "status": e.status, "results": rows})
    return output

@app.get("/votes/status/{election_id}")
def vote_status(election_id: UUID, user: models.User = Depends(current_user), db: Session = Depends(get_db)):
    registry=db.scalar(select(models.RegistryVoter).where(models.RegistryVoter.cnic == user.cnic))
    if not registry:
        return {"has_voted": False, "eligible": False}
    elig=db.scalar(select(models.Eligibility).where(models.Eligibility.voter_registry_id == registry.id, models.Eligibility.election_id == election_id))
    return {"has_voted": bool(elig and elig.has_voted), "eligible": registry.status == "eligible"}


# ---------------- ADMIN API ----------------

def write_audit(db, admin, action, target_type, target_id, details=""):
    log = models.AuditLog(
        actor_id=admin.id,
        action=action,
        target_type=target_type,
        target_id=str(target_id),
        details=details
    )
    db.add(log)


@app.get("/admin/overview")
def admin_overview(
    admin: models.User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    return {
        "total_users": db.scalar(
            select(func.count()).select_from(models.User)
        ),
        "total_voters": db.scalar(
            select(func.count()).select_from(models.RegistryVoter)
        ),
        "total_elections": db.scalar(
            select(func.count()).select_from(models.Election)
        ),
        "total_candidates": db.scalar(
            select(func.count()).select_from(models.Candidate)
        ),
        "total_votes": db.scalar(
            select(func.count()).select_from(models.Ballot)
        )
    }


@app.get("/admin/voters")
def admin_voters(
    admin: models.User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    voters = db.scalars(
        select(models.RegistryVoter).order_by(
            models.RegistryVoter.full_name
        )
    ).all()

    return [
        {
            "id": str(v.id),
            "full_name": v.full_name,
            "cnic": v.cnic,
            "face_enrolled": v.face_enrolled,
            "status": v.status
        }
        for v in voters
    ]


@app.post("/admin/voters")
def admin_add_voter(
    data: schemas.AdminVoterCreate,
    admin: models.User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    existing = db.scalar(
        select(models.RegistryVoter).where(
            models.RegistryVoter.cnic == data.cnic
        )
    )

    if existing:
        raise HTTPException(409, "This demo CNIC already exists.")

    voter = models.RegistryVoter(
        full_name=data.full_name,
        cnic=data.cnic,
        face_enrolled=data.face_enrolled,
        status="eligible"
    )

    db.add(voter)
    db.flush()

    write_audit(
        db, admin, "ADD_VOTER",
        "RegistryVoter", voter.id,
        "Added fictional demo voter."
    )

    db.commit()

    return {"message": "Demo voter added successfully."}


@app.patch("/admin/voters/{voter_id}/status")
def admin_update_voter_status(
    voter_id: UUID,
    data: schemas.AdminVoterStatus,
    admin: models.User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    if data.status not in ["eligible", "suspended"]:
        raise HTTPException(
            400,
            "Status must be eligible or suspended."
        )

    voter = db.get(models.RegistryVoter, voter_id)

    if not voter:
        raise HTTPException(404, "Voter not found.")

    voter.status = data.status

    write_audit(
        db, admin, "UPDATE_VOTER_STATUS",
        "RegistryVoter", voter.id,
        f"New status: {data.status}"
    )

    db.commit()

    return {"message": "Voter status updated."}


@app.post("/admin/elections")
def admin_create_election(
    data: schemas.AdminElectionCreate,
    admin: models.User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    election = models.Election(
        title=data.title,
        description=data.description,
        status="draft"
    )

    db.add(election)
    db.flush()

    write_audit(
        db, admin, "CREATE_ELECTION",
        "Election", election.id,
        election.title
    )

    db.commit()

    return {
        "message": "Election created as draft.",
        "election_id": str(election.id)
    }


@app.post("/admin/elections/{election_id}/candidates")
def admin_add_candidate(
    election_id: UUID,
    data: schemas.AdminCandidateCreate,
    admin: models.User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    election = db.get(models.Election, election_id)

    if not election:
        raise HTTPException(404, "Election not found.")

    if election.status != "draft":
        raise HTTPException(
            400,
            "Candidates can only be added while an election is a draft."
        )

    candidate = models.Candidate(
        election_id=election.id,
        name=data.name
    )

    db.add(candidate)
    db.flush()

    write_audit(
        db, admin, "ADD_CANDIDATE",
        "Candidate", candidate.id,
        f"Candidate added to election {election.id}"
    )

    db.commit()

    return {"message": "Candidate added successfully."}


@app.patch("/admin/elections/{election_id}/status")
def admin_update_election_status(
    election_id: UUID,
    data: schemas.AdminElectionStatus,
    admin: models.User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    if data.status not in ["draft", "active", "closed"]:
        raise HTTPException(
            400,
            "Status must be draft, active, or closed."
        )

    election = db.get(models.Election, election_id)

    if not election:
        raise HTTPException(404, "Election not found.")

    if data.status == "active":
        candidate_count = db.scalar(
            select(func.count()).select_from(models.Candidate).where(
                models.Candidate.election_id == election.id
            )
        )

        if candidate_count < 2:
            raise HTTPException(
                400,
                "Add at least two candidates before activating."
            )

    election.status = data.status

    write_audit(
        db, admin, "UPDATE_ELECTION_STATUS",
        "Election", election.id,
        f"New status: {data.status}"
    )

    db.commit()

    return {"message": f"Election status changed to {data.status}."}


@app.get("/admin/audit-logs")
def admin_audit_logs(
    admin: models.User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    logs = db.scalars(
        select(models.AuditLog)
        .order_by(models.AuditLog.created_at.desc())
        .limit(100)
    ).all()

    return [
        {
            "id": str(log.id),
            "actor_id": str(log.actor_id),
            "action": log.action,
            "target_type": log.target_type,
            "target_id": log.target_id,
            "details": log.details,
            "created_at": log.created_at.isoformat()
        }
        for log in logs
    ]