#!/usr/bin/env python3
"""
Backend API Test Suite for Road Book Moto App - EXTENDED
Tests all endpoints including new features: stats, public share, comments, multi-admin, GPX, photo reorder
"""

import requests
import json
import sys
from typing import Dict, Any, List

# Base URL from review request
BASE_URL = "https://7f41a6f9-f54b-4acb-b29e-94edb88af344.preview.emergentagent.com/api"

# Credentials
GROUP_PASSWORD = "moto2025"
ADMIN_PASSWORD = "admin2025"

# Preserve existing ride
PRESERVE_RIDE_ID = "e4393238-01a1-450b-b7b2-acfa346c2702"

# Test state
test_results = []
created_ride_id = None
created_photo_id = None
created_photo_id_2 = None
upload_key = None
existing_ride_id = None
created_comment_id = None
created_admin_user_id = None
created_admin_email = "test@example.com"
created_admin_password = "abc123"


def log_test(test_num: str, description: str, passed: bool, details: str = ""):
    """Log test result"""
    status = "✅ PASS" if passed else "❌ FAIL"
    result = f"Test {test_num}: {status} - {description}"
    if details:
        result += f"\n  Details: {details}"
    print(result)
    test_results.append({"test": test_num, "description": description, "passed": passed, "details": details})
    return passed


# ============ REGRESSION TESTS (Existing Endpoints) ============

def test_R1_auth_me_no_auth(session: requests.Session):
    """Test R1: GET /api/auth/me without auth"""
    try:
        resp = session.get(f"{BASE_URL}/auth/me")
        data = resp.json()
        
        passed = (
            resp.status_code == 200 and
            data.get("authenticated") == False and
            data.get("role") is None
        )
        
        details = f"Status: {resp.status_code}, Authenticated: {data.get('authenticated')}"
        return log_test("R1", "GET /api/auth/me (no auth)", passed, details)
    except Exception as e:
        return log_test("R1", "GET /api/auth/me (no auth)", False, f"Exception: {str(e)}")


def test_R2_group_login_wrong_password(session: requests.Session):
    """Test R2: POST /api/auth/group-login with wrong password"""
    try:
        resp = session.post(f"{BASE_URL}/auth/group-login", json={"password": "wrong"})
        
        passed = resp.status_code == 401
        details = f"Status: {resp.status_code}"
        return log_test("R2", "POST /api/auth/group-login (wrong password)", passed, details)
    except Exception as e:
        return log_test("R2", "POST /api/auth/group-login (wrong password)", False, f"Exception: {str(e)}")


def test_R3_group_login_correct(session: requests.Session):
    """Test R3: POST /api/auth/group-login with correct password"""
    try:
        resp = session.post(f"{BASE_URL}/auth/group-login", json={"password": GROUP_PASSWORD})
        
        if resp.status_code != 200:
            return log_test("R3", "POST /api/auth/group-login (correct)", False, f"Status: {resp.status_code}")
        
        # Verify with /auth/me
        me_resp = session.get(f"{BASE_URL}/auth/me")
        me_data = me_resp.json()
        
        passed = (
            resp.status_code == 200 and
            me_resp.status_code == 200 and
            me_data.get("authenticated") == True and
            me_data.get("role") == "group"
        )
        
        details = f"Login status: {resp.status_code}, Role: {me_data.get('role')}"
        return log_test("R3", "POST /api/auth/group-login (correct)", passed, details)
    except Exception as e:
        return log_test("R3", "POST /api/auth/group-login (correct)", False, f"Exception: {str(e)}")


def test_R4_get_rides_with_group_cookie(session: requests.Session):
    """Test R4: GET /api/rides with group cookie"""
    global existing_ride_id
    try:
        resp = session.get(f"{BASE_URL}/rides")
        data = resp.json()
        
        passed = (
            resp.status_code == 200 and
            "rides" in data and
            isinstance(data["rides"], list) and
            len(data["rides"]) >= 1
        )
        
        if passed and len(data["rides"]) > 0:
            # Find a ride that's not the preserved one
            for ride in data["rides"]:
                if ride["id"] != PRESERVE_RIDE_ID:
                    existing_ride_id = ride["id"]
                    break
            if not existing_ride_id:
                existing_ride_id = data["rides"][0]["id"]
        
        details = f"Status: {resp.status_code}, Rides count: {len(data.get('rides', []))}"
        return log_test("R4", "GET /api/rides (with group cookie)", passed, details)
    except Exception as e:
        return log_test("R4", "GET /api/rides (with group cookie)", False, f"Exception: {str(e)}")


def test_R5_get_rides_without_cookie():
    """Test R5: GET /api/rides without cookie"""
    try:
        new_session = requests.Session()
        resp = new_session.get(f"{BASE_URL}/rides")
        
        passed = resp.status_code == 401
        details = f"Status: {resp.status_code}"
        return log_test("R5", "GET /api/rides (no cookie)", passed, details)
    except Exception as e:
        return log_test("R5", "GET /api/rides (no cookie)", False, f"Exception: {str(e)}")


def test_R6_get_ride_by_id(session: requests.Session):
    """Test R6: GET /api/rides/{id} with group cookie"""
    global existing_ride_id
    try:
        if not existing_ride_id:
            return log_test("R6", "GET /api/rides/{id}", False, "No existing ride ID found")
        
        resp = session.get(f"{BASE_URL}/rides/{existing_ride_id}")
        data = resp.json()
        
        passed = (
            resp.status_code == 200 and
            "ride" in data and
            "photos" in data["ride"] and
            isinstance(data["ride"]["photos"], list) and
            "comments" in data["ride"] and
            isinstance(data["ride"]["comments"], list)
        )
        
        details = f"Status: {resp.status_code}, Photos: {len(data['ride'].get('photos', []))}, Comments: {len(data['ride'].get('comments', []))}"
        return log_test("R6", "GET /api/rides/{id} (with photos & comments)", passed, details)
    except Exception as e:
        return log_test("R6", "GET /api/rides/{id} (with photos & comments)", False, f"Exception: {str(e)}")


def test_R7_admin_login_wrong_password():
    """Test R7: POST /api/auth/admin-login with wrong password"""
    try:
        admin_session = requests.Session()
        resp = admin_session.post(f"{BASE_URL}/auth/admin-login", json={"password": "wrong"})
        
        passed = resp.status_code == 401
        details = f"Status: {resp.status_code}"
        return log_test("R7", "POST /api/auth/admin-login (wrong password)", passed, details)
    except Exception as e:
        return log_test("R7", "POST /api/auth/admin-login (wrong password)", False, f"Exception: {str(e)}")


def test_R8_admin_login_correct(admin_session: requests.Session):
    """Test R8: POST /api/auth/admin-login with correct master password"""
    try:
        resp = admin_session.post(f"{BASE_URL}/auth/admin-login", json={"password": ADMIN_PASSWORD})
        
        if resp.status_code != 200:
            return log_test("R8", "POST /api/auth/admin-login (master password)", False, f"Status: {resp.status_code}, Response: {resp.text}")
        
        # Verify with /auth/me
        me_resp = admin_session.get(f"{BASE_URL}/auth/me")
        me_data = me_resp.json()
        
        passed = (
            resp.status_code == 200 and
            me_resp.status_code == 200 and
            me_data.get("authenticated") == True and
            me_data.get("role") == "admin"
        )
        
        details = f"Login status: {resp.status_code}, Role: {me_data.get('role')}, Name: {me_data.get('admin_name')}"
        return log_test("R8", "POST /api/auth/admin-login (master password)", passed, details)
    except Exception as e:
        return log_test("R8", "POST /api/auth/admin-login (master password)", False, f"Exception: {str(e)}")


def test_R9_create_ride(admin_session: requests.Session):
    """Test R9: POST /api/admin/rides with admin cookie"""
    global created_ride_id
    try:
        resp = admin_session.post(f"{BASE_URL}/admin/rides", json={
            "title": "Test Ride Alps",
            "date": "2025-06-15",
            "location": "French Alps",
            "distance_km": 320,
            "story": "Beautiful mountain ride through the Alps"
        })
        
        data = resp.json()
        
        passed = (
            resp.status_code == 200 and
            "ride" in data and
            "id" in data["ride"] and
            data["ride"]["title"] == "Test Ride Alps"
        )
        
        if passed:
            created_ride_id = data["ride"]["id"]
        
        details = f"Status: {resp.status_code}, Ride ID: {created_ride_id}"
        return log_test("R9", "POST /api/admin/rides (create)", passed, details)
    except Exception as e:
        return log_test("R9", "POST /api/admin/rides (create)", False, f"Exception: {str(e)}")


def test_R10_update_ride(admin_session: requests.Session):
    """Test R10: PUT /api/admin/rides/{id} with admin cookie"""
    global created_ride_id
    try:
        if not created_ride_id:
            return log_test("R10", "PUT /api/admin/rides/{id}", False, "No created ride ID")
        
        resp = admin_session.put(f"{BASE_URL}/admin/rides/{created_ride_id}", json={
            "title": "Updated Alps Ride",
            "date": "2025-06-16",
            "location": "Swiss Alps",
            "distance_km": 350,
            "story": "Updated story",
            "is_public": False
        })
        
        data = resp.json()
        
        passed = (
            resp.status_code == 200 and
            "ride" in data and
            data["ride"]["title"] == "Updated Alps Ride"
        )
        
        details = f"Status: {resp.status_code}, Updated title: {data.get('ride', {}).get('title')}"
        return log_test("R10", "PUT /api/admin/rides/{id} (update)", passed, details)
    except Exception as e:
        return log_test("R10", "PUT /api/admin/rides/{id} (update)", False, f"Exception: {str(e)}")


def test_R11_upload_url(admin_session: requests.Session):
    """Test R11: POST /api/admin/upload-url with admin cookie"""
    global created_ride_id, upload_key
    try:
        if not created_ride_id:
            return log_test("R11", "POST /api/admin/upload-url", False, "No created ride ID")
        
        resp = admin_session.post(f"{BASE_URL}/admin/upload-url", json={
            "filename": "test-photo.jpg",
            "content_type": "image/jpeg",
            "ride_id": created_ride_id
        })
        
        data = resp.json()
        
        passed = (
            resp.status_code == 200 and
            "url" in data and
            "key" in data and
            "public_url" in data and
            "X-Amz-Signature" in data["url"]
        )
        
        if passed:
            upload_key = data["key"]
        
        details = f"Status: {resp.status_code}, Has presigned URL: {bool(data.get('url'))}"
        return log_test("R11", "POST /api/admin/upload-url (presigned URL)", passed, details)
    except Exception as e:
        return log_test("R11", "POST /api/admin/upload-url (presigned URL)", False, f"Exception: {str(e)}")


def test_R12_logout(admin_session: requests.Session):
    """Test R12: POST /api/auth/logout"""
    try:
        resp = admin_session.post(f"{BASE_URL}/auth/logout")
        
        if resp.status_code != 200:
            return log_test("R12", "POST /api/auth/logout", False, f"Logout status: {resp.status_code}")
        
        # Verify not authenticated
        me_resp = admin_session.get(f"{BASE_URL}/auth/me")
        me_data = me_resp.json()
        
        passed = (
            resp.status_code == 200 and
            me_resp.status_code == 200 and
            me_data.get("authenticated") == False
        )
        
        details = f"Logout status: {resp.status_code}, Authenticated after logout: {me_data.get('authenticated')}"
        return log_test("R12", "POST /api/auth/logout + verify", passed, details)
    except Exception as e:
        return log_test("R12", "POST /api/auth/logout + verify", False, f"Exception: {str(e)}")


# ============ NEW FEATURE TESTS ============

def test_N1_stats_without_auth():
    """Test N1: GET /api/stats without auth -> 401"""
    try:
        new_session = requests.Session()
        resp = new_session.get(f"{BASE_URL}/stats")
        
        passed = resp.status_code == 401
        details = f"Status: {resp.status_code}"
        return log_test("N1", "GET /api/stats (no auth) -> 401", passed, details)
    except Exception as e:
        return log_test("N1", "GET /api/stats (no auth) -> 401", False, f"Exception: {str(e)}")


def test_N2_stats_with_group_auth(group_session: requests.Session):
    """Test N2: GET /api/stats with group cookie -> 200 with stats"""
    try:
        resp = group_session.get(f"{BASE_URL}/stats")
        data = resp.json()
        
        passed = (
            resp.status_code == 200 and
            "stats" in data and
            "routes" in data and
            isinstance(data["stats"], dict) and
            isinstance(data["routes"], list) and
            "total_rides" in data["stats"] and
            "total_km" in data["stats"] and
            "total_photos" in data["stats"] and
            "rides_with_route" in data["stats"] and
            isinstance(data["stats"]["total_rides"], int) and
            isinstance(data["stats"]["total_km"], int) and
            isinstance(data["stats"]["total_photos"], int) and
            isinstance(data["stats"]["rides_with_route"], int)
        )
        
        details = f"Status: {resp.status_code}, Stats: {data.get('stats')}, Routes count: {len(data.get('routes', []))}"
        return log_test("N2", "GET /api/stats (group auth) -> 200 with stats", passed, details)
    except Exception as e:
        return log_test("N2", "GET /api/stats (group auth) -> 200 with stats", False, f"Exception: {str(e)}")


def test_N3_make_ride_public(admin_session: requests.Session):
    """Test N3: PUT /api/admin/rides/{id} with is_public: true"""
    global created_ride_id
    try:
        if not created_ride_id:
            return log_test("N3", "Make ride public", False, "No created ride ID")
        
        resp = admin_session.post(f"{BASE_URL}/auth/admin-login", json={"password": ADMIN_PASSWORD})
        if resp.status_code != 200:
            return log_test("N3", "Make ride public", False, f"Admin login failed: {resp.status_code}")
        
        resp = admin_session.put(f"{BASE_URL}/admin/rides/{created_ride_id}", json={
            "title": "Updated Alps Ride",
            "date": "2025-06-16",
            "location": "Swiss Alps",
            "distance_km": 350,
            "story": "Updated story",
            "is_public": True
        })
        
        data = resp.json()
        
        passed = (
            resp.status_code == 200 and
            "ride" in data and
            data["ride"]["is_public"] == True
        )
        
        details = f"Status: {resp.status_code}, is_public: {data.get('ride', {}).get('is_public')}"
        return log_test("N3", "PUT /api/admin/rides/{id} with is_public: true", passed, details)
    except Exception as e:
        return log_test("N3", "PUT /api/admin/rides/{id} with is_public: true", False, f"Exception: {str(e)}")


def test_N4_public_share_valid():
    """Test N4: GET /api/share/{id} for public ride (no auth) -> 200"""
    global created_ride_id
    try:
        if not created_ride_id:
            return log_test("N4", "GET /api/share/{id} (public ride)", False, "No created ride ID")
        
        new_session = requests.Session()
        resp = new_session.get(f"{BASE_URL}/share/{created_ride_id}")
        data = resp.json()
        
        passed = (
            resp.status_code == 200 and
            "ride" in data and
            "photos" in data["ride"] and
            isinstance(data["ride"]["photos"], list)
        )
        
        details = f"Status: {resp.status_code}, Has ride: {'ride' in data}, Photos: {len(data.get('ride', {}).get('photos', []))}"
        return log_test("N4", "GET /api/share/{id} (public ride, no auth) -> 200", passed, details)
    except Exception as e:
        return log_test("N4", "GET /api/share/{id} (public ride, no auth) -> 200", False, f"Exception: {str(e)}")


def test_N5_public_share_non_public(admin_session: requests.Session):
    """Test N5: GET /api/share/{id} for non-public ride -> 404"""
    global created_ride_id
    try:
        if not created_ride_id:
            return log_test("N5", "GET /api/share/{id} (non-public)", False, "No created ride ID")
        
        # First make ride non-public
        resp = admin_session.post(f"{BASE_URL}/auth/admin-login", json={"password": ADMIN_PASSWORD})
        if resp.status_code != 200:
            return log_test("N5", "GET /api/share/{id} (non-public)", False, f"Admin login failed: {resp.status_code}")
        
        admin_session.put(f"{BASE_URL}/admin/rides/{created_ride_id}", json={
            "title": "Updated Alps Ride",
            "date": "2025-06-16",
            "location": "Swiss Alps",
            "distance_km": 350,
            "story": "Updated story",
            "is_public": False
        })
        
        # Try to access via share endpoint
        new_session = requests.Session()
        resp = new_session.get(f"{BASE_URL}/share/{created_ride_id}")
        
        passed = resp.status_code == 404
        details = f"Status: {resp.status_code}"
        return log_test("N5", "GET /api/share/{id} (non-public ride) -> 404", passed, details)
    except Exception as e:
        return log_test("N5", "GET /api/share/{id} (non-public ride) -> 404", False, f"Exception: {str(e)}")


def test_N6_public_share_non_existent():
    """Test N6: GET /api/share/{non-existent-uuid} -> 404"""
    try:
        new_session = requests.Session()
        resp = new_session.get(f"{BASE_URL}/share/00000000-0000-0000-0000-000000000000")
        
        passed = resp.status_code == 404
        details = f"Status: {resp.status_code}"
        return log_test("N6", "GET /api/share/{non-existent-uuid} -> 404", passed, details)
    except Exception as e:
        return log_test("N6", "GET /api/share/{non-existent-uuid} -> 404", False, f"Exception: {str(e)}")


def test_N7_comment_without_auth():
    """Test N7: POST /api/rides/{id}/comments without auth -> 401"""
    global created_ride_id
    try:
        if not created_ride_id:
            return log_test("N7", "POST comment (no auth)", False, "No created ride ID")
        
        new_session = requests.Session()
        resp = new_session.post(f"{BASE_URL}/rides/{created_ride_id}/comments", json={
            "author_name": "Jean",
            "content": "Super sortie!"
        })
        
        passed = resp.status_code == 401
        details = f"Status: {resp.status_code}"
        return log_test("N7", "POST /api/rides/{id}/comments (no auth) -> 401", passed, details)
    except Exception as e:
        return log_test("N7", "POST /api/rides/{id}/comments (no auth) -> 401", False, f"Exception: {str(e)}")


def test_N8_comment_empty_author():
    """Test N8: POST /api/rides/{id}/comments with empty author_name -> 400"""
    global created_ride_id
    try:
        if not created_ride_id:
            return log_test("N8", "POST comment (empty author)", False, "No created ride ID")
        
        group_session = requests.Session()
        group_session.post(f"{BASE_URL}/auth/group-login", json={"password": GROUP_PASSWORD})
        
        resp = group_session.post(f"{BASE_URL}/rides/{created_ride_id}/comments", json={
            "author_name": "",
            "content": "Test content"
        })
        
        passed = resp.status_code == 400
        details = f"Status: {resp.status_code}"
        return log_test("N8", "POST comment (empty author_name) -> 400", passed, details)
    except Exception as e:
        return log_test("N8", "POST comment (empty author_name) -> 400", False, f"Exception: {str(e)}")


def test_N9_comment_empty_content():
    """Test N9: POST /api/rides/{id}/comments with empty content -> 400"""
    global created_ride_id
    try:
        if not created_ride_id:
            return log_test("N9", "POST comment (empty content)", False, "No created ride ID")
        
        group_session = requests.Session()
        group_session.post(f"{BASE_URL}/auth/group-login", json={"password": GROUP_PASSWORD})
        
        resp = group_session.post(f"{BASE_URL}/rides/{created_ride_id}/comments", json={
            "author_name": "Jean",
            "content": ""
        })
        
        passed = resp.status_code == 400
        details = f"Status: {resp.status_code}"
        return log_test("N9", "POST comment (empty content) -> 400", passed, details)
    except Exception as e:
        return log_test("N9", "POST comment (empty content) -> 400", False, f"Exception: {str(e)}")


def test_N10_comment_valid(group_session: requests.Session):
    """Test N10: POST /api/rides/{id}/comments with valid data -> 200"""
    global created_ride_id, created_comment_id
    try:
        if not created_ride_id:
            return log_test("N10", "POST comment (valid)", False, "No created ride ID")
        
        resp = group_session.post(f"{BASE_URL}/rides/{created_ride_id}/comments", json={
            "author_name": "Jean Dupont",
            "content": "Super sortie dans les Alpes! Les paysages étaient magnifiques."
        })
        
        data = resp.json()
        
        passed = (
            resp.status_code == 200 and
            "comment" in data and
            "id" in data["comment"] and
            data["comment"]["author_name"] == "Jean Dupont"
        )
        
        if passed:
            created_comment_id = data["comment"]["id"]
        
        details = f"Status: {resp.status_code}, Comment ID: {created_comment_id}"
        return log_test("N10", "POST /api/rides/{id}/comments (valid) -> 200", passed, details)
    except Exception as e:
        return log_test("N10", "POST /api/rides/{id}/comments (valid) -> 200", False, f"Exception: {str(e)}")


def test_N11_get_ride_with_comments(group_session: requests.Session):
    """Test N11: GET /api/rides/{id} includes comments array"""
    global created_ride_id
    try:
        if not created_ride_id:
            return log_test("N11", "GET ride with comments", False, "No created ride ID")
        
        resp = group_session.get(f"{BASE_URL}/rides/{created_ride_id}")
        data = resp.json()
        
        passed = (
            resp.status_code == 200 and
            "ride" in data and
            "comments" in data["ride"] and
            isinstance(data["ride"]["comments"], list) and
            len(data["ride"]["comments"]) >= 1
        )
        
        details = f"Status: {resp.status_code}, Comments count: {len(data.get('ride', {}).get('comments', []))}"
        return log_test("N11", "GET /api/rides/{id} includes comments", passed, details)
    except Exception as e:
        return log_test("N11", "GET /api/rides/{id} includes comments", False, f"Exception: {str(e)}")


def test_N12_delete_comment_group_only():
    """Test N12: DELETE /api/admin/comments/{id} with group-only cookie -> 403"""
    global created_comment_id
    try:
        if not created_comment_id:
            return log_test("N12", "DELETE comment (group-only)", False, "No created comment ID")
        
        group_session = requests.Session()
        group_session.post(f"{BASE_URL}/auth/group-login", json={"password": GROUP_PASSWORD})
        
        resp = group_session.delete(f"{BASE_URL}/admin/comments/{created_comment_id}")
        
        passed = resp.status_code == 403
        details = f"Status: {resp.status_code}"
        return log_test("N12", "DELETE /api/admin/comments/{id} (group-only) -> 403", passed, details)
    except Exception as e:
        return log_test("N12", "DELETE /api/admin/comments/{id} (group-only) -> 403", False, f"Exception: {str(e)}")


def test_N13_delete_comment_admin(admin_session: requests.Session):
    """Test N13: DELETE /api/admin/comments/{id} with admin cookie -> 200"""
    global created_comment_id
    try:
        if not created_comment_id:
            return log_test("N13", "DELETE comment (admin)", False, "No created comment ID")
        
        # Re-login as admin
        resp = admin_session.post(f"{BASE_URL}/auth/admin-login", json={"password": ADMIN_PASSWORD})
        if resp.status_code != 200:
            return log_test("N13", "DELETE comment (admin)", False, f"Admin login failed: {resp.status_code}")
        
        resp = admin_session.delete(f"{BASE_URL}/admin/comments/{created_comment_id}")
        
        passed = resp.status_code == 200
        details = f"Status: {resp.status_code}"
        return log_test("N13", "DELETE /api/admin/comments/{id} (admin) -> 200", passed, details)
    except Exception as e:
        return log_test("N13", "DELETE /api/admin/comments/{id} (admin) -> 200", False, f"Exception: {str(e)}")


def test_N14_create_admin_user(admin_session: requests.Session):
    """Test N14: POST /api/admin/users with admin cookie -> 200"""
    global created_admin_user_id, created_admin_email, created_admin_password
    try:
        resp = admin_session.post(f"{BASE_URL}/auth/admin-login", json={"password": ADMIN_PASSWORD})
        if resp.status_code != 200:
            return log_test("N14", "POST /api/admin/users", False, f"Admin login failed: {resp.status_code}")
        
        resp = admin_session.post(f"{BASE_URL}/admin/users", json={
            "email": created_admin_email,
            "password": created_admin_password,
            "name": "Test Admin User"
        })
        
        data = resp.json()
        
        passed = (
            resp.status_code == 200 and
            "user" in data and
            "id" in data["user"] and
            data["user"]["email"] == created_admin_email and
            data["user"]["name"] == "Test Admin User" and
            "password_hash" not in data["user"]
        )
        
        if passed:
            created_admin_user_id = data["user"]["id"]
        
        details = f"Status: {resp.status_code}, User ID: {created_admin_user_id}, Email: {data.get('user', {}).get('email')}"
        return log_test("N14", "POST /api/admin/users (create) -> 200", passed, details)
    except Exception as e:
        return log_test("N14", "POST /api/admin/users (create) -> 200", False, f"Exception: {str(e)}")


def test_N15_create_admin_user_duplicate():
    """Test N15: POST /api/admin/users with duplicate email -> 409"""
    global created_admin_email
    try:
        admin_session = requests.Session()
        admin_session.post(f"{BASE_URL}/auth/admin-login", json={"password": ADMIN_PASSWORD})
        
        resp = admin_session.post(f"{BASE_URL}/admin/users", json={
            "email": created_admin_email,
            "password": "another_password",
            "name": "Duplicate"
        })
        
        passed = resp.status_code == 409
        details = f"Status: {resp.status_code}"
        return log_test("N15", "POST /api/admin/users (duplicate email) -> 409", passed, details)
    except Exception as e:
        return log_test("N15", "POST /api/admin/users (duplicate email) -> 409", False, f"Exception: {str(e)}")


def test_N16_get_admin_users(admin_session: requests.Session):
    """Test N16: GET /api/admin/users with admin cookie -> 200"""
    try:
        resp = admin_session.post(f"{BASE_URL}/auth/admin-login", json={"password": ADMIN_PASSWORD})
        if resp.status_code != 200:
            return log_test("N16", "GET /api/admin/users", False, f"Admin login failed: {resp.status_code}")
        
        resp = admin_session.get(f"{BASE_URL}/admin/users")
        data = resp.json()
        
        passed = (
            resp.status_code == 200 and
            "users" in data and
            isinstance(data["users"], list) and
            len(data["users"]) >= 1 and
            all("password_hash" not in u for u in data["users"])
        )
        
        details = f"Status: {resp.status_code}, Users count: {len(data.get('users', []))}, No password_hash exposed: {all('password_hash' not in u for u in data.get('users', []))}"
        return log_test("N16", "GET /api/admin/users -> 200 (no password_hash)", passed, details)
    except Exception as e:
        return log_test("N16", "GET /api/admin/users -> 200 (no password_hash)", False, f"Exception: {str(e)}")


def test_N17_login_with_new_admin_user():
    """Test N17: POST /api/auth/admin-login with new admin user credentials"""
    global created_admin_email, created_admin_password
    try:
        new_admin_session = requests.Session()
        resp = new_admin_session.post(f"{BASE_URL}/auth/admin-login", json={
            "email": created_admin_email,
            "password": created_admin_password
        })
        
        data = resp.json()
        
        passed = (
            resp.status_code == 200 and
            data.get("ok") == True and
            data.get("role") == "admin" and
            data.get("name") == "Test Admin User"
        )
        
        details = f"Status: {resp.status_code}, Role: {data.get('role')}, Name: {data.get('name')}"
        return log_test("N17", "POST /api/auth/admin-login (new admin user) -> 200", passed, details)
    except Exception as e:
        return log_test("N17", "POST /api/auth/admin-login (new admin user) -> 200", False, f"Exception: {str(e)}")


def test_N18_login_with_wrong_password_for_new_user():
    """Test N18: POST /api/auth/admin-login with wrong password for new user -> 401"""
    global created_admin_email
    try:
        new_admin_session = requests.Session()
        resp = new_admin_session.post(f"{BASE_URL}/auth/admin-login", json={
            "email": created_admin_email,
            "password": "wrong_password"
        })
        
        passed = resp.status_code == 401
        details = f"Status: {resp.status_code}"
        return log_test("N18", "POST /api/auth/admin-login (wrong password) -> 401", passed, details)
    except Exception as e:
        return log_test("N18", "POST /api/auth/admin-login (wrong password) -> 401", False, f"Exception: {str(e)}")


def test_N19_delete_admin_user(admin_session: requests.Session):
    """Test N19: DELETE /api/admin/users/{id} with master admin -> 200"""
    global created_admin_user_id
    try:
        if not created_admin_user_id:
            return log_test("N19", "DELETE /api/admin/users/{id}", False, "No created admin user ID")
        
        resp = admin_session.post(f"{BASE_URL}/auth/admin-login", json={"password": ADMIN_PASSWORD})
        if resp.status_code != 200:
            return log_test("N19", "DELETE /api/admin/users/{id}", False, f"Admin login failed: {resp.status_code}")
        
        resp = admin_session.delete(f"{BASE_URL}/admin/users/{created_admin_user_id}")
        
        passed = resp.status_code == 200
        details = f"Status: {resp.status_code}"
        return log_test("N19", "DELETE /api/admin/users/{id} -> 200", passed, details)
    except Exception as e:
        return log_test("N19", "DELETE /api/admin/users/{id} -> 200", False, f"Exception: {str(e)}")


def test_N20_verify_deleted_user_cannot_login():
    """Test N20: Verify deleted user can no longer login"""
    global created_admin_email, created_admin_password
    try:
        new_admin_session = requests.Session()
        resp = new_admin_session.post(f"{BASE_URL}/auth/admin-login", json={
            "email": created_admin_email,
            "password": created_admin_password
        })
        
        passed = resp.status_code == 401
        details = f"Status: {resp.status_code}"
        return log_test("N20", "Deleted user cannot login -> 401", passed, details)
    except Exception as e:
        return log_test("N20", "Deleted user cannot login -> 401", False, f"Exception: {str(e)}")


def test_N21_gpx_import_valid(admin_session: requests.Session):
    """Test N21: POST /api/admin/rides/{id}/gpx with valid GPX -> 200"""
    global created_ride_id
    try:
        if not created_ride_id:
            return log_test("N21", "POST GPX import (valid)", False, "No created ride ID")
        
        resp = admin_session.post(f"{BASE_URL}/auth/admin-login", json={"password": ADMIN_PASSWORD})
        if resp.status_code != 200:
            return log_test("N21", "POST GPX import (valid)", False, f"Admin login failed: {resp.status_code}")
        
        gpx_data = """<?xml version="1.0"?><gpx><trk><trkseg><trkpt lat="44.5" lon="1.2"/><trkpt lat="44.6" lon="1.3"/><trkpt lat="44.7" lon="1.4"/></trkseg></trk></gpx>"""
        
        resp = admin_session.post(
            f"{BASE_URL}/admin/rides/{created_ride_id}/gpx",
            data=gpx_data,
            headers={"Content-Type": "text/plain"}
        )
        
        data = resp.json()
        
        passed = (
            resp.status_code == 200 and
            "ride" in data and
            "computed_km" in data and
            "points" in data and
            data["points"] == 3 and
            data["ride"]["route_geojson"] is not None and
            data["ride"]["route_geojson"]["type"] == "LineString" and
            len(data["ride"]["route_geojson"]["coordinates"]) == 3
        )
        
        details = f"Status: {resp.status_code}, Points: {data.get('points')}, Computed KM: {data.get('computed_km')}, Coordinates: {data.get('ride', {}).get('route_geojson', {}).get('coordinates')}"
        return log_test("N21", "POST /api/admin/rides/{id}/gpx (valid) -> 200", passed, details)
    except Exception as e:
        return log_test("N21", "POST /api/admin/rides/{id}/gpx (valid) -> 200", False, f"Exception: {str(e)}")


def test_N22_gpx_import_invalid():
    """Test N22: POST /api/admin/rides/{id}/gpx with invalid GPX -> 400"""
    global created_ride_id
    try:
        if not created_ride_id:
            return log_test("N22", "POST GPX import (invalid)", False, "No created ride ID")
        
        admin_session = requests.Session()
        admin_session.post(f"{BASE_URL}/auth/admin-login", json={"password": ADMIN_PASSWORD})
        
        gpx_data = """<?xml version="1.0"?><gpx><trk><trkseg></trkseg></trk></gpx>"""
        
        resp = admin_session.post(
            f"{BASE_URL}/admin/rides/{created_ride_id}/gpx",
            data=gpx_data,
            headers={"Content-Type": "text/plain"}
        )
        
        passed = resp.status_code == 400
        details = f"Status: {resp.status_code}"
        return log_test("N22", "POST /api/admin/rides/{id}/gpx (invalid) -> 400", passed, details)
    except Exception as e:
        return log_test("N22", "POST /api/admin/rides/{id}/gpx (invalid) -> 400", False, f"Exception: {str(e)}")


def test_N23_gpx_import_rtept_fallback():
    """Test N23: POST /api/admin/rides/{id}/gpx with rtept (fallback parser)"""
    global created_ride_id
    try:
        if not created_ride_id:
            return log_test("N23", "POST GPX import (rtept)", False, "No created ride ID")
        
        admin_session = requests.Session()
        admin_session.post(f"{BASE_URL}/auth/admin-login", json={"password": ADMIN_PASSWORD})
        
        gpx_data = """<?xml version="1.0"?><gpx><rte><rtept lat="45.5" lon="2.2"/><rtept lat="45.6" lon="2.3"/></rte></gpx>"""
        
        resp = admin_session.post(
            f"{BASE_URL}/admin/rides/{created_ride_id}/gpx",
            data=gpx_data,
            headers={"Content-Type": "text/plain"}
        )
        
        data = resp.json()
        
        passed = (
            resp.status_code == 200 and
            "ride" in data and
            "points" in data and
            data["points"] == 2
        )
        
        details = f"Status: {resp.status_code}, Points: {data.get('points')}"
        return log_test("N23", "POST /api/admin/rides/{id}/gpx (rtept fallback) -> 200", passed, details)
    except Exception as e:
        return log_test("N23", "POST /api/admin/rides/{id}/gpx (rtept fallback) -> 200", False, f"Exception: {str(e)}")


def test_N24_register_photo_with_gps(admin_session: requests.Session):
    """Test N24: POST /api/admin/photos with gps_lat, gps_lng, taken_at"""
    global created_ride_id, created_photo_id, upload_key
    try:
        if not created_ride_id:
            return log_test("N24", "POST photo with GPS", False, "No created ride ID")
        
        resp = admin_session.post(f"{BASE_URL}/auth/admin-login", json={"password": ADMIN_PASSWORD})
        if resp.status_code != 200:
            return log_test("N24", "POST photo with GPS", False, f"Admin login failed: {resp.status_code}")
        
        # Get upload URL first
        upload_resp = admin_session.post(f"{BASE_URL}/admin/upload-url", json={
            "filename": "photo-with-gps.jpg",
            "content_type": "image/jpeg",
            "ride_id": created_ride_id
        })
        
        if upload_resp.status_code != 200:
            return log_test("N24", "POST photo with GPS", False, f"Upload URL failed: {upload_resp.status_code}")
        
        upload_key = upload_resp.json()["key"]
        
        resp = admin_session.post(f"{BASE_URL}/admin/photos", json={
            "ride_id": created_ride_id,
            "r2_key": upload_key,
            "caption": "Photo with GPS",
            "gps_lat": "44.5",
            "gps_lng": "1.2",
            "taken_at": "2025-01-01T10:00:00Z"
        })
        
        data = resp.json()
        
        passed = (
            resp.status_code == 200 and
            "photo" in data and
            "id" in data["photo"] and
            data["photo"]["gps_lat"] is not None and
            data["photo"]["gps_lng"] is not None and
            data["photo"]["taken_at"] is not None
        )
        
        if passed:
            created_photo_id = data["photo"]["id"]
        
        details = f"Status: {resp.status_code}, GPS: ({data.get('photo', {}).get('gps_lat')}, {data.get('photo', {}).get('gps_lng')}), Taken at: {data.get('photo', {}).get('taken_at')}"
        return log_test("N24", "POST /api/admin/photos (with GPS) -> 200", passed, details)
    except Exception as e:
        return log_test("N24", "POST /api/admin/photos (with GPS) -> 200", False, f"Exception: {str(e)}")


def test_N25_verify_photo_gps_in_ride(admin_session: requests.Session):
    """Test N25: GET /api/rides/{id} shows photo with GPS data"""
    global created_ride_id
    try:
        if not created_ride_id:
            return log_test("N25", "Verify photo GPS in ride", False, "No created ride ID")
        
        resp = admin_session.get(f"{BASE_URL}/rides/{created_ride_id}")
        data = resp.json()
        
        # Find photo with GPS
        photos_with_gps = [p for p in data.get("ride", {}).get("photos", []) if p.get("gps_lat") is not None]
        
        passed = (
            resp.status_code == 200 and
            len(photos_with_gps) >= 1
        )
        
        details = f"Status: {resp.status_code}, Photos with GPS: {len(photos_with_gps)}"
        return log_test("N25", "GET /api/rides/{id} shows photo GPS data", passed, details)
    except Exception as e:
        return log_test("N25", "GET /api/rides/{id} shows photo GPS data", False, f"Exception: {str(e)}")


def test_N26_register_second_photo_for_reorder(admin_session: requests.Session):
    """Test N26: Register second photo for reorder test"""
    global created_ride_id, created_photo_id_2
    try:
        if not created_ride_id:
            return log_test("N26", "Register second photo", False, "No created ride ID")
        
        resp = admin_session.post(f"{BASE_URL}/auth/admin-login", json={"password": ADMIN_PASSWORD})
        if resp.status_code != 200:
            return log_test("N26", "Register second photo", False, f"Admin login failed: {resp.status_code}")
        
        # Get upload URL
        upload_resp = admin_session.post(f"{BASE_URL}/admin/upload-url", json={
            "filename": "photo2.jpg",
            "content_type": "image/jpeg",
            "ride_id": created_ride_id
        })
        
        if upload_resp.status_code != 200:
            return log_test("N26", "Register second photo", False, f"Upload URL failed: {upload_resp.status_code}")
        
        key2 = upload_resp.json()["key"]
        
        resp = admin_session.post(f"{BASE_URL}/admin/photos", json={
            "ride_id": created_ride_id,
            "r2_key": key2,
            "caption": "Second photo"
        })
        
        data = resp.json()
        
        passed = (
            resp.status_code == 200 and
            "photo" in data and
            "id" in data["photo"]
        )
        
        if passed:
            created_photo_id_2 = data["photo"]["id"]
        
        details = f"Status: {resp.status_code}, Photo ID: {created_photo_id_2}"
        return log_test("N26", "Register second photo for reorder", passed, details)
    except Exception as e:
        return log_test("N26", "Register second photo for reorder", False, f"Exception: {str(e)}")


def test_N27_photo_reorder(admin_session: requests.Session):
    """Test N27: PUT /api/admin/rides/{id}/photos-order"""
    global created_ride_id, created_photo_id, created_photo_id_2
    try:
        if not created_ride_id or not created_photo_id or not created_photo_id_2:
            return log_test("N27", "Photo reorder", False, "Missing ride or photo IDs")
        
        resp = admin_session.post(f"{BASE_URL}/auth/admin-login", json={"password": ADMIN_PASSWORD})
        if resp.status_code != 200:
            return log_test("N27", "Photo reorder", False, f"Admin login failed: {resp.status_code}")
        
        # Reorder: put photo2 first, then photo1
        resp = admin_session.put(f"{BASE_URL}/admin/rides/{created_ride_id}/photos-order", json={
            "order": [created_photo_id_2, created_photo_id]
        })
        
        if resp.status_code != 200:
            return log_test("N27", "Photo reorder", False, f"Reorder status: {resp.status_code}")
        
        # Verify order
        ride_resp = admin_session.get(f"{BASE_URL}/rides/{created_ride_id}")
        ride_data = ride_resp.json()
        
        photos = ride_data.get("ride", {}).get("photos", [])
        
        passed = (
            resp.status_code == 200 and
            len(photos) >= 2 and
            photos[0]["id"] == created_photo_id_2 and
            photos[1]["id"] == created_photo_id
        )
        
        details = f"Reorder status: {resp.status_code}, Photo order: {[p['id'] for p in photos[:2]]}"
        return log_test("N27", "PUT /api/admin/rides/{id}/photos-order -> 200", passed, details)
    except Exception as e:
        return log_test("N27", "PUT /api/admin/rides/{id}/photos-order -> 200", False, f"Exception: {str(e)}")


def test_N28_photo_reorder_without_admin():
    """Test N28: PUT /api/admin/rides/{id}/photos-order without admin -> 403"""
    global created_ride_id, created_photo_id, created_photo_id_2
    try:
        if not created_ride_id:
            return log_test("N28", "Photo reorder (no admin)", False, "No created ride ID")
        
        group_session = requests.Session()
        group_session.post(f"{BASE_URL}/auth/group-login", json={"password": GROUP_PASSWORD})
        
        resp = group_session.put(f"{BASE_URL}/admin/rides/{created_ride_id}/photos-order", json={
            "order": [created_photo_id, created_photo_id_2]
        })
        
        passed = resp.status_code == 403
        details = f"Status: {resp.status_code}"
        return log_test("N28", "PUT photos-order (no admin) -> 403", passed, details)
    except Exception as e:
        return log_test("N28", "PUT photos-order (no admin) -> 403", False, f"Exception: {str(e)}")


# ============ CLEANUP ============

def cleanup_test_data(admin_session: requests.Session):
    """Cleanup: Delete test ride and photos"""
    global created_ride_id
    try:
        if not created_ride_id:
            print("\n⚠️  No test ride to cleanup")
            return
        
        print(f"\n🧹 Cleaning up test ride: {created_ride_id}")
        
        resp = admin_session.post(f"{BASE_URL}/auth/admin-login", json={"password": ADMIN_PASSWORD})
        if resp.status_code != 200:
            print(f"⚠️  Admin login failed during cleanup: {resp.status_code}")
            return
        
        resp = admin_session.delete(f"{BASE_URL}/admin/rides/{created_ride_id}")
        
        if resp.status_code == 200:
            print(f"✅ Test ride deleted successfully")
        else:
            print(f"⚠️  Failed to delete test ride: {resp.status_code}")
    except Exception as e:
        print(f"⚠️  Cleanup error: {str(e)}")


def main():
    """Run all tests"""
    print("=" * 80)
    print("Backend API Test Suite - Road Book Moto App (EXTENDED)")
    print("=" * 80)
    print(f"Base URL: {BASE_URL}")
    print(f"Preserved Ride: {PRESERVE_RIDE_ID}")
    print("=" * 80)
    print()
    
    # Create sessions
    group_session = requests.Session()
    admin_session = requests.Session()
    
    print("=" * 80)
    print("REGRESSION TESTS (Existing Endpoints)")
    print("=" * 80)
    
    # Run regression tests
    test_R1_auth_me_no_auth(group_session)
    test_R2_group_login_wrong_password(group_session)
    test_R3_group_login_correct(group_session)
    test_R4_get_rides_with_group_cookie(group_session)
    test_R5_get_rides_without_cookie()
    test_R6_get_ride_by_id(group_session)
    test_R7_admin_login_wrong_password()
    test_R8_admin_login_correct(admin_session)
    test_R9_create_ride(admin_session)
    test_R10_update_ride(admin_session)
    test_R11_upload_url(admin_session)
    test_R12_logout(admin_session)
    
    print()
    print("=" * 80)
    print("NEW FEATURE TESTS")
    print("=" * 80)
    
    # Run new feature tests
    test_N1_stats_without_auth()
    test_N2_stats_with_group_auth(group_session)
    test_N3_make_ride_public(admin_session)
    test_N4_public_share_valid()
    test_N5_public_share_non_public(admin_session)
    test_N6_public_share_non_existent()
    test_N7_comment_without_auth()
    test_N8_comment_empty_author()
    test_N9_comment_empty_content()
    test_N10_comment_valid(group_session)
    test_N11_get_ride_with_comments(group_session)
    test_N12_delete_comment_group_only()
    test_N13_delete_comment_admin(admin_session)
    test_N14_create_admin_user(admin_session)
    test_N15_create_admin_user_duplicate()
    test_N16_get_admin_users(admin_session)
    test_N17_login_with_new_admin_user()
    test_N18_login_with_wrong_password_for_new_user()
    test_N19_delete_admin_user(admin_session)
    test_N20_verify_deleted_user_cannot_login()
    test_N21_gpx_import_valid(admin_session)
    test_N22_gpx_import_invalid()
    test_N23_gpx_import_rtept_fallback()
    test_N24_register_photo_with_gps(admin_session)
    test_N25_verify_photo_gps_in_ride(admin_session)
    test_N26_register_second_photo_for_reorder(admin_session)
    test_N27_photo_reorder(admin_session)
    test_N28_photo_reorder_without_admin()
    
    # Cleanup
    cleanup_test_data(admin_session)
    
    # Summary
    print()
    print("=" * 80)
    print("TEST SUMMARY")
    print("=" * 80)
    
    regression_tests = [r for r in test_results if r["test"].startswith("R")]
    new_tests = [r for r in test_results if r["test"].startswith("N")]
    
    regression_passed = sum(1 for r in regression_tests if r["passed"])
    regression_failed = sum(1 for r in regression_tests if not r["passed"])
    
    new_passed = sum(1 for r in new_tests if r["passed"])
    new_failed = sum(1 for r in new_tests if not r["passed"])
    
    total_passed = regression_passed + new_passed
    total_failed = regression_failed + new_failed
    
    print(f"REGRESSION TESTS: {regression_passed}/{len(regression_tests)} passed")
    print(f"NEW FEATURE TESTS: {new_passed}/{len(new_tests)} passed")
    print(f"TOTAL: {total_passed}/{len(test_results)} passed")
    print()
    
    if total_failed > 0:
        print("❌ FAILED TESTS:")
        for r in test_results:
            if not r["passed"]:
                print(f"  - Test {r['test']}: {r['description']}")
                if r["details"]:
                    print(f"    {r['details']}")
        print()
        sys.exit(1)
    else:
        print("✅ All tests passed!")
        sys.exit(0)


if __name__ == "__main__":
    main()
