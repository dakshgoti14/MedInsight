import pytest
from fastapi.testclient import TestClient
from main import app

client = TestClient(app)

def test_health_check():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"
    assert response.json()["service"] == "MedInsight API"

def test_register_patient_unauthorized():
    response = client.post("/api/v1/patients/", json={
        "first_name": "John",
        "last_name": "Doe",
        "date_of_birth": "1990-01-01",
        "gender": "male"
    })
    # Should be 401 because no token was provided
    assert response.status_code == 401
