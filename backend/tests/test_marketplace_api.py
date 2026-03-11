"""API coverage for worker discovery, trust profile, requests, and chat flows."""

import uuid


def test_categories_list(api_client, base_url):
    response = api_client.get(f"{base_url}/api/categories")
    assert response.status_code == 200
    data = response.json()
    assert any(item["id"] == "plumber" for item in data)


def test_workers_filter_by_city_and_category(api_client, base_url):
    response = api_client.get(
        f"{base_url}/api/workers",
        params={"city": "Bengaluru", "category": "electrician"},
    )
    assert response.status_code == 200
    workers = response.json()
    assert len(workers) >= 1
    assert all(worker["city"].lower() == "bengaluru" for worker in workers)
    assert all(worker["category"] == "electrician" for worker in workers)


def test_workers_verified_only(api_client, base_url):
    response = api_client.get(f"{base_url}/api/workers", params={"verified_only": True})
    assert response.status_code == 200
    workers = response.json()
    assert len(workers) >= 1
    assert all(worker["verified"] is True for worker in workers)


def test_worker_details(api_client, base_url):
    response = api_client.get(f"{base_url}/api/workers/w-carp-1")
    assert response.status_code == 200
    worker = response.json()
    assert worker["id"] == "w-carp-1"
    assert worker["completed_jobs"] > 0


def test_worker_reviews(api_client, base_url):
    response = api_client.get(f"{base_url}/api/workers/w-carp-1/reviews")
    assert response.status_code == 200
    reviews = response.json()
    assert len(reviews) >= 1
    assert all(item["worker_id"] == "w-carp-1" for item in reviews)


def test_job_request_create_and_get(api_client, base_url):
    unique_phone = f"TEST_{uuid.uuid4().hex[:10]}"
    payload = {
        "worker_id": "w-carp-1",
        "customer_name": "TEST_Api Customer",
        "phone": unique_phone,
        "city": "Bengaluru",
        "address": "TEST_42 MG Road",
        "job_details": "TEST_Custom wardrobe setup",
        "preferred_date": "2026-01-30",
        "budget": "₹12000",
    }
    create_response = api_client.post(f"{base_url}/api/job-requests", json=payload)
    assert create_response.status_code == 200
    created = create_response.json()
    assert created["phone"] == unique_phone

    get_response = api_client.get(f"{base_url}/api/job-requests", params={"phone": unique_phone})
    assert get_response.status_code == 200
    fetched = get_response.json()
    assert any(item["id"] == created["id"] and item["job_details"] == payload["job_details"] for item in fetched)


def test_chat_create_and_get(api_client, base_url):
    payload = {
        "sender_name": "TEST_User",
        "sender_type": "customer",
        "message": f"TEST_Hello_{uuid.uuid4().hex[:8]}",
    }
    create_response = api_client.post(f"{base_url}/api/workers/w-carp-1/chat", json=payload)
    assert create_response.status_code == 200
    created = create_response.json()
    assert created["message"] == payload["message"]

    get_response = api_client.get(f"{base_url}/api/workers/w-carp-1/chat")
    assert get_response.status_code == 200
    messages = get_response.json()
    assert any(msg["id"] == created["id"] and msg["sender_name"] == "TEST_User" for msg in messages)


def test_chat_invalid_worker_returns_404(api_client, base_url):
    payload = {"sender_name": "TEST_User", "sender_type": "customer", "message": "Hello"}
    response = api_client.post(f"{base_url}/api/workers/w-missing/chat", json=payload)
    assert response.status_code == 404
