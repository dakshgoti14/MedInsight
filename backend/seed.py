"""
Seed the database with sample patients grouped by clinical specialty/category.
Run: ./venv/bin/python seed.py
"""
import asyncio
from datetime import datetime, timezone, date as dt_date
from app.core.database import init_db, SessionLocal
from app.core.security import get_password_hash
from app.models.user import User, RoleEnum
from app.models.patient import Patient
from app.models.encounter import Encounter, EncounterTypeEnum, EncounterStatusEnum
from app.models.clinical_note import ClinicalNote, NoteTypeEnum
from app.models.alert import Alert, AlertSeverityEnum, AlertTypeEnum

import app.models  # noqa — register all ORM classes


SAMPLE_PATIENTS = [
    # ── Cardiology ──────────────────────────────────────────────────────────────
    {
        "first_name": "Robert", "last_name": "Hartley",
        "date_of_birth": "1955-03-12", "gender": "male",
        "email": "r.hartley@example.com", "blood_type": "O+",
        "phone_number": "+1-555-0101",
        "chronic_conditions": "Coronary Artery Disease, Hypertension",
        "allergies": "Aspirin",
        "primary_physician": "Dr. Sarah Chen",
        "risk_level": "high", "risk_score": 0.78,
        "category": "Cardiology",
        "note": "Patient presents with chest tightness on exertion. Echo shows EF 45%. Optimising beta-blocker dosage.",
        "diagnosis": "Stable Angina, Reduced EF",
    },
    {
        "first_name": "Margaret", "last_name": "Voss",
        "date_of_birth": "1962-07-28", "gender": "female",
        "email": "m.voss@example.com", "blood_type": "A-",
        "phone_number": "+1-555-0102",
        "chronic_conditions": "Atrial Fibrillation, Heart Failure (HFpEF)",
        "allergies": "Warfarin",
        "primary_physician": "Dr. Sarah Chen",
        "risk_level": "critical", "risk_score": 0.91,
        "category": "Cardiology",
        "note": "Admitted with decompensated heart failure. BNP 1850. Started IV diuresis. Echo ordered.",
        "diagnosis": "Acute Decompensated HF",
    },
    {
        "first_name": "David", "last_name": "Nguyen",
        "date_of_birth": "1971-11-04", "gender": "male",
        "email": "d.nguyen@example.com", "blood_type": "B+",
        "phone_number": "+1-555-0103",
        "chronic_conditions": "Hypertension, Hyperlipidemia",
        "allergies": "None",
        "primary_physician": "Dr. Sarah Chen",
        "risk_level": "medium", "risk_score": 0.42,
        "category": "Cardiology",
        "note": "Routine cardiology follow-up. BP well-controlled on lisinopril 10mg. LDL 98 mg/dL on statin.",
        "diagnosis": "Controlled HTN & Dyslipidemia",
    },

    # ── Neurology ────────────────────────────────────────────────────────────────
    {
        "first_name": "Clara", "last_name": "Mendez",
        "date_of_birth": "1948-05-19", "gender": "female",
        "email": "c.mendez@example.com", "blood_type": "AB+",
        "phone_number": "+1-555-0201",
        "chronic_conditions": "Parkinson's Disease, Mild Cognitive Impairment",
        "allergies": "Haloperidol",
        "primary_physician": "Dr. James Park",
        "risk_level": "high", "risk_score": 0.74,
        "category": "Neurology",
        "note": "Tremor worsening. Bradykinesia score 3/4. Carbidopa-levodopa dose increased. Physio referral placed.",
        "diagnosis": "Parkinson's Disease — Moderate Stage",
    },
    {
        "first_name": "Thomas", "last_name": "Okafor",
        "date_of_birth": "1985-09-30", "gender": "male",
        "email": "t.okafor@example.com", "blood_type": "O-",
        "phone_number": "+1-555-0202",
        "chronic_conditions": "Epilepsy (JME), Migraine with Aura",
        "allergies": "Carbamazepine",
        "primary_physician": "Dr. James Park",
        "risk_level": "medium", "risk_score": 0.48,
        "category": "Neurology",
        "note": "Last seizure 6 weeks ago. Valproate levels therapeutic at 85 mcg/mL. Headache frequency reduced.",
        "diagnosis": "Juvenile Myoclonic Epilepsy — Controlled",
    },
    {
        "first_name": "Priya", "last_name": "Sharma",
        "date_of_birth": "1940-02-14", "gender": "female",
        "email": "p.sharma@example.com", "blood_type": "A+",
        "phone_number": "+1-555-0203",
        "chronic_conditions": "Vascular Dementia, Hypertension",
        "allergies": "None",
        "primary_physician": "Dr. James Park",
        "risk_level": "critical", "risk_score": 0.88,
        "category": "Neurology",
        "note": "Significant cognitive decline over past 3 months. MMSE 14/30. Family counselled on care planning.",
        "diagnosis": "Moderate Vascular Dementia",
    },

    # ── Endocrinology ────────────────────────────────────────────────────────────
    {
        "first_name": "James", "last_name": "Collins",
        "date_of_birth": "1978-12-01", "gender": "male",
        "email": "j.collins@example.com", "blood_type": "B-",
        "phone_number": "+1-555-0301",
        "chronic_conditions": "Type 2 Diabetes, Obesity (BMI 34)",
        "allergies": "Sulfonylureas",
        "primary_physician": "Dr. Anika Rowe",
        "risk_level": "medium", "risk_score": 0.55,
        "category": "Endocrinology",
        "note": "HbA1c 8.2%. Switching from metformin monotherapy to metformin + semaglutide. Weight 98kg.",
        "diagnosis": "T2DM — Suboptimal Control",
    },
    {
        "first_name": "Fatima", "last_name": "Al-Hassan",
        "date_of_birth": "1990-04-22", "gender": "female",
        "email": "f.alhassan@example.com", "blood_type": "O+",
        "phone_number": "+1-555-0302",
        "chronic_conditions": "Type 1 Diabetes, Hashimoto's Thyroiditis",
        "allergies": "None",
        "primary_physician": "Dr. Anika Rowe",
        "risk_level": "high", "risk_score": 0.69,
        "category": "Endocrinology",
        "note": "Frequent hypoglycaemic episodes. CGM shows TIR 52%. Basal insulin adjusted. TSH 4.8 mU/L.",
        "diagnosis": "T1DM — Labile Glycaemic Control",
    },
    {
        "first_name": "George", "last_name": "Petrov",
        "date_of_birth": "1966-08-15", "gender": "male",
        "email": "g.petrov@example.com", "blood_type": "A+",
        "phone_number": "+1-555-0303",
        "chronic_conditions": "Hypothyroidism, Hypercalcaemia",
        "allergies": "Iodine contrast",
        "primary_physician": "Dr. Anika Rowe",
        "risk_level": "low", "risk_score": 0.22,
        "category": "Endocrinology",
        "note": "Stable on levothyroxine 100mcg. TSH 1.9. Calcium trending down. Next review in 3 months.",
        "diagnosis": "Controlled Hypothyroidism",
    },

    # ── Pulmonology ──────────────────────────────────────────────────────────────
    {
        "first_name": "Susan", "last_name": "Fletcher",
        "date_of_birth": "1952-06-09", "gender": "female",
        "email": "s.fletcher@example.com", "blood_type": "AB-",
        "phone_number": "+1-555-0401",
        "chronic_conditions": "COPD (GOLD III), Pulmonary Hypertension",
        "allergies": "Theophylline",
        "primary_physician": "Dr. Marcus Webb",
        "risk_level": "high", "risk_score": 0.81,
        "category": "Pulmonology",
        "note": "FEV1 42% predicted. SpO2 91% on room air. Commenced long-term oxygen therapy. Pulm rehab enrolled.",
        "diagnosis": "COPD GOLD III with PH",
    },
    {
        "first_name": "Kevin", "last_name": "Yamamoto",
        "date_of_birth": "1995-01-27", "gender": "male",
        "email": "k.yamamoto@example.com", "blood_type": "B+",
        "phone_number": "+1-555-0402",
        "chronic_conditions": "Asthma (Moderate Persistent), Allergic Rhinitis",
        "allergies": "NSAIDs, Cat dander",
        "primary_physician": "Dr. Marcus Webb",
        "risk_level": "low", "risk_score": 0.28,
        "category": "Pulmonology",
        "note": "Well-controlled on ICS/LABA. ACT score 22. No exacerbations in 4 months. Allergen immunotherapy started.",
        "diagnosis": "Moderate Persistent Asthma — Controlled",
    },

    # ── Oncology ─────────────────────────────────────────────────────────────────
    {
        "first_name": "Linda", "last_name": "Morrison",
        "date_of_birth": "1959-10-03", "gender": "female",
        "email": "l.morrison@example.com", "blood_type": "O+",
        "phone_number": "+1-555-0501",
        "chronic_conditions": "Breast Cancer (Stage IIB), Lymphedema",
        "allergies": "Taxane",
        "primary_physician": "Dr. Elena Bauer",
        "risk_level": "critical", "risk_score": 0.93,
        "category": "Oncology",
        "note": "Cycle 4 of AC chemotherapy. CBC: WBC 2.1 (neutropenia). G-CSF administered. Next imaging in 2 weeks.",
        "diagnosis": "Breast Carcinoma Stage IIB — Active Chemo",
    },
    {
        "first_name": "Harold", "last_name": "Sinclair",
        "date_of_birth": "1957-03-25", "gender": "male",
        "email": "h.sinclair@example.com", "blood_type": "A-",
        "phone_number": "+1-555-0502",
        "chronic_conditions": "Prostate Cancer (localised), BPH",
        "allergies": "None",
        "primary_physician": "Dr. Elena Bauer",
        "risk_level": "medium", "risk_score": 0.51,
        "category": "Oncology",
        "note": "Post-radical prostatectomy. PSA undetectable at 6-month follow-up. IPSS score 8. Urinary control improving.",
        "diagnosis": "Prostate Cancer — Post-Surgical Remission",
    },
]


async def seed():
    await init_db()

    async with SessionLocal() as db:
        from sqlalchemy.future import select

        # Check if already seeded
        result = await db.execute(select(Patient).limit(1))
        if result.scalars().first():
            print("  Database already has patients — skipping seed.")
            return

        print(f"  Seeding {len(SAMPLE_PATIENTS)} patients across 5 specialties…")

        for raw in SAMPLE_PATIENTS:
            data = dict(raw)  # copy so original list is not mutated
            # Extract extra fields not in Patient model
            note_content = data.pop("note", "")
            diagnosis = data.pop("diagnosis", "")
            category = data.pop("category", "")

            # SQLite requires a real date object, not a string
            dob_str = data.pop("date_of_birth")
            dob = dt_date.fromisoformat(dob_str)

            p = Patient(**data, date_of_birth=dob)
            db.add(p)
            await db.flush()  # get p.id

            # Create one encounter per patient
            enc = Encounter(
                patient_id=p.id,
                encounter_type=EncounterTypeEnum.OUTPATIENT,
                status=EncounterStatusEnum.COMPLETED,
                start_time=datetime.now(timezone.utc),
                chief_complaint=f"{category} follow-up",
                diagnosis_codes=diagnosis,
                treatment_plan=f"Continue current {category.lower()} management protocol.",
            )
            db.add(enc)
            await db.flush()

            # Create one clinical note
            if note_content:
                note = ClinicalNote(
                    patient_id=p.id,
                    encounter_id=enc.id,
                    note_type=NoteTypeEnum.PROGRESS,
                    title=f"{category} Progress Note",
                    content=note_content,
                )
                db.add(note)

            # Create alert for critical/high risk patients
            if data.get("risk_level") in ("critical", "high"):
                alert = Alert(
                    patient_id=p.id,
                    alert_type=AlertTypeEnum.HIGH_RISK_SCORE,
                    severity=AlertSeverityEnum.CRITICAL if data.get("risk_level") == "critical" else AlertSeverityEnum.WARNING,
                    title=f"High Risk — {data['first_name']} {data['last_name']}",
                    message=f"{category}: {diagnosis}. Risk score {data.get('risk_score', 0):.0%}.",
                )
                db.add(alert)

            print(f"    + {data['first_name']} {data['last_name']} ({category}, {data.get('risk_level')})")

        await db.commit()
        print(f"\n  Done! {len(SAMPLE_PATIENTS)} patients seeded.")


if __name__ == "__main__":
    asyncio.run(seed())
