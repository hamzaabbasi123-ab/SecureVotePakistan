from pydantic import BaseModel, EmailStr, Field
from uuid import UUID

class SignupRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: str
    cnic: str = Field(pattern=r"^\d{5}-\d{7}-\d$")
    password: str = Field(min_length=8)

class LoginRequest(BaseModel):
    email: str
    password: str

class VoteRequest(BaseModel):
    election_id: UUID
    candidate_id: UUID

class DemoVerifyRequest(BaseModel):
    election_id: UUID
    cnic: str = Field(pattern=r"^\d{5}-\d{7}-\d$")



class AdminVoterCreate(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    cnic: str = Field(pattern=r"^\d{5}-\d{7}-\d$")
    face_enrolled: bool = True


class AdminVoterStatus(BaseModel):
    status: str


class AdminElectionCreate(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    description: str = ""


class AdminCandidateCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)


class AdminElectionStatus(BaseModel):
    status: str
