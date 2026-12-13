# SecureVote Pakistan (Educational Prototype)

This is a classroom prototype using fictional voter records and **simulated facial verification**. It is not suitable for real elections or official voter authentication. It does not implement face matching, liveness detection, CNIC/NADRA verification, or a secure/anonymized real-election ballot system.

## Stack
- React + Vite frontend
- FastAPI backend
- PostgreSQL + SQLAlchemy

## Run backend
1. Create a PostgreSQL database named `securevote_demo`.
2. Copy `backend/.env.example` to `backend/.env` and set `DATABASE_URL`.
3. From `backend/`: `python -m venv .venv`, activate it, `pip install -r requirements.txt`
4. `uvicorn app.main:app --reload`
5. API docs: http://localhost:8000/docs

The backend creates demo election/candidate data and fictional voter registry entries on first start. For demo accounts, sign up using one of the fictional CNIC values listed in `backend/app/demo_data.py`. These values are intentionally fake.

## Run frontend
1. From `frontend/`: `npm install`
2. `npm run dev`
3. Open the Vite URL. Set `VITE_API_URL` if backend is not at http://localhost:8000.

## Demo flow
- Sign up using a fictional CNIC already present in the demo registry.
- Login (no face check at login).
- View elections/results publicly.
- In voting flow, the backend simulates verification using a demonstration challenge. It does not capture or compare biometrics.

## Important
Use only fictitious data. The face verification endpoint is a placeholder simulation, and the ballot design is only a basic classroom demonstration. Do not deploy it for real voting.
