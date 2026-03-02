# MedInsight — AI-Powered Clinical Intelligence Platform

MedInsight is a full-stack healthcare AI platform that helps physicians and clinical teams manage patient records, generate AI-powered summaries, assess risk levels, and upload medical reports for automated analysis — all in real time.

---

## Features

- **Patient Management** — Full CRUD for patients with demographics, chronic conditions, allergies, and blood type
- **Clinical Timeline** — Track encounters, procedures, and diagnoses with ICD-10 codes
- **Clinical Notes** — Create SOAP, progress, lab result, radiology, and discharge notes
- **AI Clinical Summary** — GPT-powered summaries generated from indexed patient records
- **AI Risk Assessment** — Automated risk scoring (Low / Medium / High / Critical) with contributing factors
- **Report Upload** — Upload PDF, DOCX, or TXT medical reports; AI extracts structured clinical insights
- **Medical Document Validation** — Rejects non-clinical files with a clear error message
- **AI Chat Assistant** — Ask natural language questions about any patient's records
- **Real-time Alerts** — WebSocket-powered clinical alerts with acknowledge workflow
- **AI Insights Page** — View and manage active and acknowledged clinical alerts
- **Admin Dashboard** — User management, system stats, and HIPAA-compliant audit logs
- **Role-based Access** — Admin, Doctor, and Analyst roles
- **Mock Mode** — Fully functional without an OpenAI API key (uses intelligent mock responses)

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | Next.js 16, TypeScript, Tailwind CSS, Turbopack |
| **Backend** | FastAPI (Python), Uvicorn, Pydantic v2 |
| **Database** | SQLite (dev) / PostgreSQL (prod) via SQLAlchemy async |
| **Vector Store** | ChromaDB (local, persistent) |
| **AI / LLM** | LangChain, OpenAI GPT-4o-mini, text-embedding-3-small |
| **Auth** | JWT (access + refresh tokens), bcrypt |
| **Real-time** | WebSockets |
| **Migrations** | Alembic |
| **Containerisation** | Docker, Docker Compose |

---

## Project Structure

```
MedInsight/
├── backend/
│   ├── app/
│   │   ├── ai/                  # RAG pipeline, prompts, document analysis
│   │   ├── api/
│   │   │   └── endpoints/       # auth, patients, encounters, notes, ai, admin, ws
│   │   ├── core/                # config, database, security, vector DB
│   │   ├── models/              # SQLAlchemy ORM models
│   │   ├── schemas/             # Pydantic request/response schemas
│   │   └── utils/               # logger
│   ├── alembic/                 # database migrations
│   ├── main.py                  # FastAPI app entry point
│   ├── seed.py                  # seed 17 patients across 5 specialties
│   └── requirements.txt
├── frontend/
│   └── src/
│       ├── app/                 # Next.js App Router pages
│       │   ├── login/
│       │   ├── patients/
│       │   │   └── [id]/        # patient detail with tabs
│       │   ├── insights/        # AI alerts page
│       │   └── admin/
│       ├── components/          # Sidebar, WebSocketProvider
│       ├── hooks/               # useAuth
│       ├── lib/                 # API client
│       └── types/               # TypeScript interfaces
├── docker-compose.yml
└── start.sh
```

---

## Getting Started

### Prerequisites

- Python 3.11+
- Node.js 18+
- `pip` and `npm`

### 1. Clone the repository

```bash
git clone https://github.com/dakshgoti14/MedInsight.git
cd MedInsight
```

### 2. Set up the Backend

```bash
cd backend

# Create and activate virtual environment
python3 -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Configure environment
cp ../.env.example .env
# Edit .env — add OPENAI_API_KEY if you want live AI (optional)

# Seed the database with sample patients
python seed.py

# Start the backend
uvicorn main:app --port 8003 --reload
```

Backend runs at: `http://localhost:8003`
Interactive API docs: `http://localhost:8003/docs`

### 3. Set up the Frontend

```bash
cd frontend

# Install dependencies
npm install

# Configure environment
echo "NEXT_PUBLIC_API_URL=http://localhost:8003/api/v1" > .env.local

# Start the frontend
npm run dev
```

Frontend runs at: `http://localhost:3000`

### 4. Login

| Field | Value |
|---|---|
| Email | `admin@medinsight.ai` |
| Password | `Admin@123` |

---

## Quick Start (Both Services)

```bash
./start.sh
```

---

## AI Configuration

MedInsight works in two modes:

### Mock Mode (default — no API key needed)
All AI features return intelligent mock responses. Perfect for development and demos.

### Live Mode (requires OpenAI API key)
Add your key to `backend/.env`:
```
OPENAI_API_KEY=sk-...
```
Restart the backend — the RAG pipeline will automatically switch to GPT-4o-mini.

---

## Key API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/v1/auth/login` | Get access + refresh tokens |
| `GET` | `/api/v1/patients/` | List all patients |
| `GET` | `/api/v1/patients/{id}` | Get patient details |
| `POST` | `/api/v1/notes/` | Create clinical note (auto-indexed) |
| `POST` | `/api/v1/ai/summary/{id}` | Generate AI clinical summary |
| `POST` | `/api/v1/ai/risk/{id}` | Run AI risk assessment |
| `POST` | `/api/v1/ai/chat` | Chat with patient records |
| `POST` | `/api/v1/ai/upload-report` | Upload PDF/DOCX/TXT report |
| `POST` | `/api/v1/ai/ingest` | Ingest raw text into vector store |
| `GET` | `/api/v1/ai/alerts` | Get clinical alerts |
| `GET` | `/api/v1/admin/stats` | Platform statistics |
| `WS` | `/api/v1/ws/{token}` | Real-time WebSocket connection |

Full interactive docs available at `http://localhost:8003/docs`

---

## Docker Deployment

```bash
docker compose up --build
```

Services:
- Frontend → `http://localhost:3000`
- Backend → `http://localhost:8003`

---

## Seed Data

The seed script creates **17 patients** across 5 specialties:
- Cardiology
- Neurology
- Endocrinology
- Oncology
- General Medicine

To re-seed at any time:
```bash
cd backend && python seed.py
```

---

## User Roles

| Role | Access |
|---|---|
| **Admin** | Full access — users, audit logs, all patients |
| **Doctor** | Patient records, clinical notes, AI features |
| **Analyst** | Read-only access to patient data and reports |

---

## Report Upload Feature

Navigate to any patient → **Upload Report** tab:

1. Drag and drop or browse for a **PDF, DOCX, or TXT** file
2. Enter a report title (auto-filled from filename)
3. Select the report type (Lab Result, Radiology, Discharge, etc.)
4. Click **Upload & Summarize**

The AI will:
- Validate that the file is a genuine medical document
- Extract and index the text into the patient's vector store
- Generate structured clinical insights (findings, abnormal values, recommendations)
- Update the patient's overall AI clinical summary

---

## License

MIT License — see [LICENSE](LICENSE) for details.

---

## Author

**Daksh Goti** — [github.com/dakshgoti14](https://github.com/dakshgoti14)
