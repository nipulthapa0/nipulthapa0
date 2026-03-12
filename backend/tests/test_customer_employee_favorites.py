"""Customer auth + employee signup + favorites + authenticated request linkage flows."""

import uuid


def _customer_payload(tag: str) -> dict:
    return {
        "name": f"TEST_Customer_{tag}",
        "email": f"test_customer_{tag}@example.com",
        "phone": f"900{tag[:7]}",
        "password": "TestPass@123",
    }


def _employee_payload(tag: str) -> dict:
    return {
        "full_name": f"TEST_Employee_{tag}",
        "email": f"test_employee_{tag}@example.com",
        "password": "EmpPass@123",
        "phone": f"911{tag[:7]}",
        "category": "carpenter",
        "city": "Bengaluru",
        "experience_years": 6,
        "id_proof_number": f"TEST-ID-{tag}",
        "profile_photo_base64": "data:image/png;base64,VEVTVA==",
        "skills": ["wardrobe", "furniture repair"],
        "hourly_rate": 700,
        "service_area": "Whitefield",
    }


def test_customer_register_and_me(api_client, base_url):
    tag = uuid.uuid4().hex[:10]
    payload = _customer_payload(tag)

    register = api_client.post(f"{base_url}/api/auth/customer/register", json=payload)
    assert register.status_code == 200
    session = register.json()
    assert session["customer"]["email"] == payload["email"]

    me = api_client.get(
        f"{base_url}/api/auth/customer/me",
        headers={"Authorization": f"Bearer {session['token']}"},
    )
    assert me.status_code == 200
    profile = me.json()
    assert profile["phone"] == payload["phone"]


def test_customer_password_login(api_client, base_url):
    tag = uuid.uuid4().hex[:10]
    payload = _customer_payload(tag)
    register = api_client.post(f"{base_url}/api/auth/customer/register", json=payload)
    assert register.status_code == 200

    login = api_client.post(
        f"{base_url}/api/auth/customer/login/password",
        json={"identifier": payload["email"], "password": payload["password"]},
    )
    assert login.status_code == 200
    session = login.json()
    assert session["customer"]["id"] == register.json()["customer"]["id"]


def test_customer_otp_request_and_verify(api_client, base_url):
    tag = uuid.uuid4().hex[:10]
    payload = _customer_payload(tag)
    register = api_client.post(f"{base_url}/api/auth/customer/register", json=payload)
    assert register.status_code == 200

    otp_request = api_client.post(
        f"{base_url}/api/auth/customer/request-otp",
        json={"phone": payload["phone"]},
    )
    assert otp_request.status_code == 200
    otp_data = otp_request.json()
    assert len(otp_data["otp_preview"]) == 6

    verify = api_client.post(
        f"{base_url}/api/auth/customer/verify-otp",
        json={"phone": payload["phone"], "otp": otp_data["otp_preview"]},
    )
    assert verify.status_code == 200
    verify_data = verify.json()
    assert verify_data["customer"]["phone"] == payload["phone"]


def test_employee_signup_returns_pending_unverified(api_client, base_url):
    tag = uuid.uuid4().hex[:10]
    payload = _employee_payload(tag)

    signup = api_client.post(f"{base_url}/api/employee-signup", json=payload)
    assert signup.status_code == 200
    employee = signup.json()
    assert employee["status"] == "pending_approval"
    assert employee["verification_badge"] == "unverified"


def test_favorites_add_get_remove(api_client, base_url):
    tag = uuid.uuid4().hex[:10]
    customer = _customer_payload(tag)
    register = api_client.post(f"{base_url}/api/auth/customer/register", json=customer)
    assert register.status_code == 200
    token = register.json()["token"]
    headers = {"Authorization": f"Bearer {token}"}

    add = api_client.post(f"{base_url}/api/favorites/w-carp-1", headers=headers)
    assert add.status_code == 200

    favorites = api_client.get(f"{base_url}/api/favorites", headers=headers)
    assert favorites.status_code == 200
    fav_list = favorites.json()
    assert any(item["id"] == "w-carp-1" for item in fav_list)

    remove = api_client.delete(f"{base_url}/api/favorites/w-carp-1", headers=headers)
    assert remove.status_code == 200

    favorites_after = api_client.get(f"{base_url}/api/favorites", headers=headers)
    assert favorites_after.status_code == 200
    assert all(item["id"] != "w-carp-1" for item in favorites_after.json())


def test_job_request_associates_customer_id_and_fetches_own_requests(api_client, base_url):
    tag = uuid.uuid4().hex[:10]
    customer = _customer_payload(tag)
    register = api_client.post(f"{base_url}/api/auth/customer/register", json=customer)
    assert register.status_code == 200
    session = register.json()
    customer_id = session["customer"]["id"]
    headers = {"Authorization": f"Bearer {session['token']}"}

    create = api_client.post(
        f"{base_url}/api/job-requests",
        headers=headers,
        json={
            "worker_id": "w-elec-1",
            "customer_name": customer["name"],
            "phone": customer["phone"],
            "city": "Bengaluru",
            "address": "TEST_Address_42",
            "job_details": "TEST_ceiling fan installation",
            "preferred_date": "2026-01-25",
            "budget": "₹2000",
        },
    )
    assert create.status_code == 200
    created = create.json()
    assert created["customer_id"] == customer_id

    own_requests = api_client.get(f"{base_url}/api/job-requests", headers=headers)
    assert own_requests.status_code == 200
    request_list = own_requests.json()
    assert any(item["id"] == created["id"] and item["customer_id"] == customer_id for item in request_list)
