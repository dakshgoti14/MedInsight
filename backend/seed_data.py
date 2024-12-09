"""
Seed patients + RAG medical records via the live API.
Run: ./venv/bin/python seed_data.py
The backend must already be running on :8000.
"""
import asyncio
import httpx

API_URL = "http://localhost:8000/api/v1"

ADMIN_EMAIL    = "admin@medinsight.ai"
ADMIN_PASSWORD = "Admin@123"

patients = [
    {
        "first_name": "Eleanor",
        "last_name":  "Rigby",
        "date_of_birth": "1962-12-04",
        "gender": "female",
        "chronic_conditions": "Type 2 Diabetes Mellitus, Hypertension",
        "blood_type": "A+",
    },
    {
        "first_name": "Jude",
        "last_name":  "Lawson",
        "date_of_birth": "1992-05-18",
        "gender": "male",
        "chronic_conditions": "Syncope (under investigation), Hypokalaemia",
        "blood_type": "O+",
    },
    {
        "first_name": "Maxwell",
        "last_name":  "Edison",
        "date_of_birth": "1981-08-09",
        "gender": "male",
        "chronic_conditions": "Hyperlipidaemia",
        "blood_type": "B+",
    },
    {
        "first_name": "Penny",
        "last_name":  "Lane",
        "date_of_birth": "1997-03-22",
        "gender": "female",
        "chronic_conditions": "Splenic Laceration (Grade II), Trauma",
        "blood_type": "AB-",
    },
]

# Map patient list-index → clinical notes to ingest into the RAG pipeline
medical_records: dict[int, list[str]] = {
    0: [
        "Patient presents with a 5-year history of Type 2 Diabetes Mellitus and essential hypertension. Currently managed on Metformin 1000 mg BID and Lisinopril 10 mg daily.",
        "Post-operative recovery from laparoscopic cholecystectomy (3 days ago) proceeding normally. Minor incisional pain managed with mild analgesics.",
        "Vitals stable. Blood glucose 112 mg/dL (within target). Creatinine slightly elevated at 1.1 mg/dL — monitor renal function at next visit.",
    ],
    1: [
        "Patient admitted for evaluation of syncope. EKG shows normal sinus rhythm. No acute ischaemic changes.",
        "Lab: Potassium 3.1 mEq/L (low), Magnesium 1.8 mg/dL. Ordered potassium supplementation. Cardiac monitoring in progress.",
        "Patient reports fatigue over 3 weeks. Denies chest pain or shortness of breath. Holter monitor arranged.",
    ],
    2: [
        "Routine annual checkup. No significant past medical history.",
        "Vitals: BP 120/80, HR 72, Temp 98.6 °F, RR 16, SpO₂ 99% on room air. BMI 24.1.",
        "Cholesterol panel: LDL 145 mg/dL (elevated). Dietary modifications and exercise discussed. Recheck in 6 months.",
    ],
    3: [
        "Patient brought to ER following motor vehicle collision. Severe abdominal pain reported.",
        "CT abdomen/pelvis: Grade II splenic laceration. Admitted to ICU for close observation and serial abdominal exams.",
        "Vitals: BP 90/60, HR 110. Lactate 3.2 mmol/L. Hypotension noted — 2 L NS bolus administered. Sepsis protocol initiated.",
    ],
}


async def seed():
    async with httpx.AsyncClient(base_url=API_URL, timeout=15) as client:
        # ── Login ────────────────────────────────────────────────────────────────
        print("Logging in…")
        r = await client.post(
            "/auth/login",
            json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD},
            headers={"Content-Type": "application/json"},
        )
        if r.status_code != 200:
            print(f"  Login failed ({r.status_code}): {r.text}")
            return
        token = r.json()["access_token"]
        auth = {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}
        print("  Login OK\n")

        # ── Create patients ───────────────────────────────────────────────────────
        print("--- Seeding Patients ---")
        created_ids: list[int | None] = []
        for p in patients:
            res = await client.post("/patients/", json=p, headers=auth)
            if res.status_code in (200, 201):
                pid = res.json().get("id")
                created_ids.append(pid)
                print(f"  ✓ {p['first_name']} {p['last_name']} → ID {pid}")
            else:
                print(f"  ✗ {p['first_name']}: {res.status_code} {res.text[:120]}")
                created_ids.append(None)  # keep index alignment

        # ── Ingest medical records ────────────────────────────────────────────────
        print("\n--- Seeding Medical Records into RAG Pipeline ---")
        for idx, notes in medical_records.items():
            pid = created_ids[idx] if idx < len(created_ids) else None
            if pid is None:
                print(f"  Skipping records for index {idx} (patient not created)")
                continue
            for i, note_text in enumerate(notes, 1):
                payload = {
                    "text": note_text,
                    "patient_id": pid,
                    "doc_type": "clinical_note",
                    "title": f"Note {i} — {patients[idx]['first_name']} {patients[idx]['last_name']}",
                }
                res = await client.post("/ai/ingest", json=payload, headers=auth)
                if res.status_code in (200, 201):
                    print(f"  ✓ Patient {pid} — note {i} ingested")
                else:
                    print(f"  ✗ Patient {pid} — note {i}: {res.status_code} {res.text[:120]}")

        print("\nDone!")


if __name__ == "__main__":
    asyncio.run(seed())
