"""Integration test with real embeddings. Requires the model download once."""
from fastapi.testclient import TestClient
from app import app

with TestClient(app) as client:
    response = client.post("/ask", files=[
        ("files", ("weather.txt", b"Rain is forecast for tomorrow afternoon.")),
        ("files", ("travel.txt", b"The automobile needs fuel before departure."))],
        data={"question": "What does the car need before leaving?", "use_model": False})
    response.raise_for_status()
    hits = response.json()["sources"]
    print(hits)
    assert hits and hits[0]["file"] == "travel.txt"
