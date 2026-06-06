"""End-to-end backend tests for iTBS Transport Billing System.

Covers:
- Auth (bearer token, /auth/me, unauthorized cases)
- Company settings update
- Customers CRUD + customer bills list
- Items master CRUD
- Bills CRUD with transport details, default freight_gst=5, total computation
- Payments and status transitions (pending -> partial -> paid)
- Dashboard stats aggregation
- Bill number prefix (always "iTBS-")
"""
import pytest

# ---------------------------------------------------------------------------
# 1. Auth
# ---------------------------------------------------------------------------
class TestAuth:
    def test_unauthorized_no_token(self, anon_client, api_url):
        r = anon_client.get(f"{api_url}/auth/me", headers={})
        assert r.status_code == 401, r.text

    def test_unauthorized_wrong_token(self, anon_client, api_url):
        r = anon_client.get(
            f"{api_url}/auth/me",
            headers={"Authorization": "Bearer not_a_real_token_xxx"},
        )
        assert r.status_code == 401, r.text

    def test_auth_me_returns_seeded_admin(self, client, api_url):
        r = client.get(f"{api_url}/auth/me")
        assert r.status_code == 200, r.text
        u = r.json()["user"]
        assert u["email"] == "test_admin@itbs.local"
        assert u["user_id"] == "user_testadmin0001"
        assert u["role"] == "admin"
        assert u["name"] == "Test Admin"


# ---------------------------------------------------------------------------
# 2. Company settings
# ---------------------------------------------------------------------------
class TestCompanySettings:
    def test_update_company_and_persist(self, client, api_url):
        new_vals = {
            "company_name": "iTBS Test Transport Co.",
            "company_address": "123 Test Road, Test City",
            "company_gstin": "29ABCDE1234F1Z5",
            "company_phone": "+91 9000000000",
        }
        r = client.put(f"{api_url}/auth/company", json=new_vals)
        assert r.status_code == 200, r.text
        u = r.json()["user"]
        for k, v in new_vals.items():
            assert u[k] == v

        # Round-trip via /auth/me
        r2 = client.get(f"{api_url}/auth/me")
        assert r2.status_code == 200
        u2 = r2.json()["user"]
        for k, v in new_vals.items():
            assert u2[k] == v


# ---------------------------------------------------------------------------
# 3. Customers CRUD
# ---------------------------------------------------------------------------
class TestCustomersCRUD:
    def test_full_crud(self, client, api_url):
        # Create
        payload = {
            "name": "TEST_Acme Logistics",
            "phone": "+91 9876543210",
            "email": "acme@test.local",
            "address": "1 Acme St, Mumbai",
            "gstin": "27AAAAA0000A1Z5",
        }
        r = client.post(f"{api_url}/customers", json=payload)
        assert r.status_code == 200, r.text
        cust = r.json()["customer"]
        cid = cust["customer_id"]
        assert cid.startswith("cust_")
        for k, v in payload.items():
            assert cust[k] == v

        # List contains
        r = client.get(f"{api_url}/customers")
        assert r.status_code == 200
        ids = [c["customer_id"] for c in r.json()["customers"]]
        assert cid in ids

        # Update
        upd = {**payload, "name": "TEST_Acme Logistics Pvt Ltd"}
        r = client.put(f"{api_url}/customers/{cid}", json=upd)
        assert r.status_code == 200, r.text
        assert r.json()["customer"]["name"] == "TEST_Acme Logistics Pvt Ltd"

        # Delete
        r = client.delete(f"{api_url}/customers/{cid}")
        assert r.status_code == 200, r.text
        # Verify deletion
        r = client.get(f"{api_url}/customers")
        ids = [c["customer_id"] for c in r.json()["customers"]]
        assert cid not in ids

    def test_update_nonexistent_returns_404(self, client, api_url):
        r = client.put(
            f"{api_url}/customers/cust_doesnotexist",
            json={"name": "x"},
        )
        assert r.status_code == 404


# ---------------------------------------------------------------------------
# 4. Items master CRUD
# ---------------------------------------------------------------------------
class TestItemsCRUD:
    def test_full_crud(self, client, api_url):
        payload = {
            "description": "TEST_Cement bags 50kg",
            "default_rate": 350.0,
            "hsn_code": "2523",
            "gst_percent": 18.0,
            "unit": "Bag",
        }
        r = client.post(f"{api_url}/items", json=payload)
        assert r.status_code == 200, r.text
        item = r.json()["item"]
        iid = item["item_id"]
        assert iid.startswith("item_")
        for k, v in payload.items():
            assert item[k] == v

        # List
        r = client.get(f"{api_url}/items")
        assert r.status_code == 200
        assert iid in [i["item_id"] for i in r.json()["items"]]

        # Update
        upd = {**payload, "default_rate": 400.0}
        r = client.put(f"{api_url}/items/{iid}", json=upd)
        assert r.status_code == 200
        assert r.json()["item"]["default_rate"] == 400.0

        # Delete
        r = client.delete(f"{api_url}/items/{iid}")
        assert r.status_code == 200
        r = client.get(f"{api_url}/items")
        assert iid not in [i["item_id"] for i in r.json()["items"]]

    def test_update_nonexistent_returns_404(self, client, api_url):
        r = client.put(
            f"{api_url}/items/item_doesnotexist",
            json={"description": "x", "default_rate": 1},
        )
        assert r.status_code == 404


# ---------------------------------------------------------------------------
# 5. Bills CRUD + payments + dashboard
# Uses a class fixture to share a customer + bill across tests
# ---------------------------------------------------------------------------
@pytest.fixture(scope="class")
def shared_customer(client, api_url):
    r = client.post(
        f"{api_url}/customers",
        json={"name": "TEST_Bill Customer", "phone": "+919999900000"},
    )
    assert r.status_code == 200, r.text
    cid = r.json()["customer"]["customer_id"]
    yield cid
    # Cleanup: delete the customer and all bills for it
    bills = client.get(f"{api_url}/customers/{cid}/bills").json().get("bills", [])
    for b in bills:
        client.delete(f"{api_url}/bills/{b['bill_id']}")
    client.delete(f"{api_url}/customers/{cid}")


class TestBillsAndPayments:
    def test_create_bill_default_freight_gst_5(self, client, api_url, shared_customer):
        """Verify default freight_gst_percent=5 when omitted, and total calcs."""
        payload = {
            "customer_id": shared_customer,
            "transport": {
                "vehicle_no": "MH-12-AB-1234",
                "lr_no": "LR-001",
                "from_location": "Mumbai",
                "to_location": "Pune",
                "weight": "5 ton",
                "freight_charges": 1000.0,
                # freight_gst_percent intentionally omitted -> should default to 5
            },
            "items": [
                {"description": "Steel rods", "quantity": 10, "rate": 200, "gst_percent": 18},
                {"description": "Bolts", "quantity": 5, "rate": 100, "gst_percent": 12},
            ],
        }
        r = client.post(f"{api_url}/bills", json=payload)
        assert r.status_code == 200, r.text
        bill = r.json()["bill"]

        # Default freight GST
        assert bill["transport"]["freight_gst_percent"] == 5.0

        # Calc per server.py:
        # subtotal (items only) = 10*200 + 5*100 = 2500
        # items gst = 10*200*0.18 + 5*100*0.12 = 360 + 60 = 420
        # freight gst = 1000*0.05 = 50
        # gst_total = 470
        # grand_total = subtotal + gst_total + freight = 2500 + 470 + 1000 = 3970
        assert bill["subtotal"] == 2500.0
        assert bill["gst_total"] == 470.0
        assert bill["freight_charges"] == 1000.0
        assert bill["grand_total"] == 3970.0

        # Bill number prefix
        assert bill["bill_number"].startswith("iTBS-"), bill["bill_number"]
        assert bill["status"] == "pending"
        assert bill["paid_amount"] == 0.0
        assert bill["customer_snapshot"]["name"] == "TEST_Bill Customer"

        pytest.shared_bill_id = bill["bill_id"]
        pytest.shared_bill_number = bill["bill_number"]
        pytest.shared_bill_total = bill["grand_total"]

    def test_create_bill_explicit_freight_gst(self, client, api_url, shared_customer):
        payload = {
            "customer_id": shared_customer,
            "transport": {
                "vehicle_no": "MH-12-AB-5678",
                "freight_charges": 500.0,
                "freight_gst_percent": 12.0,
            },
            "items": [
                {"description": "Sand", "quantity": 2, "rate": 1500, "gst_percent": 5},
            ],
        }
        r = client.post(f"{api_url}/bills", json=payload)
        assert r.status_code == 200, r.text
        b = r.json()["bill"]
        # subtotal = 3000; items gst = 150; freight gst = 60; grand = 3000+210+500 = 3710
        assert b["subtotal"] == 3000.0
        assert b["gst_total"] == 210.0
        assert b["grand_total"] == 3710.0
        # cleanup later by shared_customer fixture

    def test_create_bill_no_items_no_freight(self, client, api_url, shared_customer):
        r = client.post(
            f"{api_url}/bills",
            json={"customer_id": shared_customer, "transport": {}, "items": []},
        )
        assert r.status_code == 200, r.text
        b = r.json()["bill"]
        assert b["subtotal"] == 0.0
        assert b["gst_total"] == 0.0
        assert b["grand_total"] == 0.0

    def test_create_bill_unknown_customer_404(self, client, api_url):
        r = client.post(
            f"{api_url}/bills",
            json={"customer_id": "cust_nope", "transport": {}, "items": []},
        )
        assert r.status_code == 404

    def test_list_and_get_bill(self, client, api_url):
        r = client.get(f"{api_url}/bills")
        assert r.status_code == 200
        ids = [b["bill_id"] for b in r.json()["bills"]]
        assert pytest.shared_bill_id in ids

        r = client.get(f"{api_url}/bills/{pytest.shared_bill_id}")
        assert r.status_code == 200, r.text
        b = r.json()["bill"]
        assert b["bill_id"] == pytest.shared_bill_id
        # customer snapshot should be present in detail
        assert "customer_snapshot" in b
        assert b["customer_snapshot"]["name"] == "TEST_Bill Customer"

    def test_update_bill_recomputes_totals(self, client, api_url, shared_customer):
        upd = {
            "customer_id": shared_customer,
            "transport": {
                "vehicle_no": "MH-12-AB-1234",
                "freight_charges": 2000.0,
                "freight_gst_percent": 5.0,
            },
            "items": [
                {"description": "Steel rods", "quantity": 10, "rate": 200, "gst_percent": 18},
            ],
        }
        r = client.put(f"{api_url}/bills/{pytest.shared_bill_id}", json=upd)
        assert r.status_code == 200, r.text
        b = r.json()["bill"]
        # subtotal = 2000; items gst = 360; freight gst = 100; grand = 2000+460+2000 = 4460
        assert b["subtotal"] == 2000.0
        assert b["gst_total"] == 460.0
        assert b["grand_total"] == 4460.0
        pytest.shared_bill_total = b["grand_total"]

    def test_partial_then_full_payment(self, client, api_url):
        # Partial
        r = client.post(
            f"{api_url}/bills/{pytest.shared_bill_id}/payments",
            json={"amount": 1000, "method": "upi", "note": "advance"},
        )
        assert r.status_code == 200, r.text
        b = r.json()["bill"]
        assert b["paid_amount"] == 1000.0
        assert b["status"] == "partial"

        # Final payment to make it paid
        remaining = pytest.shared_bill_total - 1000.0
        r = client.post(
            f"{api_url}/bills/{pytest.shared_bill_id}/payments",
            json={"amount": remaining, "method": "cash"},
        )
        assert r.status_code == 200, r.text
        b = r.json()["bill"]
        assert b["paid_amount"] == pytest.shared_bill_total
        assert b["status"] == "paid"

    def test_payment_on_unknown_bill_404(self, client, api_url):
        r = client.post(
            f"{api_url}/bills/bill_doesnotexist/payments",
            json={"amount": 100},
        )
        assert r.status_code == 404

    def test_customer_bills_list(self, client, api_url, shared_customer):
        r = client.get(f"{api_url}/customers/{shared_customer}/bills")
        assert r.status_code == 200, r.text
        bills = r.json()["bills"]
        assert any(b["bill_id"] == pytest.shared_bill_id for b in bills)
        # All bills belong to that customer
        assert all(b["customer_id"] == shared_customer for b in bills)

    def test_dashboard_stats(self, client, api_url):
        r = client.get(f"{api_url}/dashboard/stats")
        assert r.status_code == 200, r.text
        s = r.json()
        for key in (
            "total_revenue",
            "total_billed",
            "pending_amount",
            "this_month_revenue",
            "total_bills",
            "paid_count",
            "pending_count",
            "customer_count",
            "recent_bills",
        ):
            assert key in s, f"missing key {key}"
        assert s["total_bills"] >= 1
        assert s["paid_count"] >= 1
        assert s["total_revenue"] >= pytest.shared_bill_total
        assert isinstance(s["recent_bills"], list)
        # paid bill should have status paid; confirm shape
        for b in s["recent_bills"]:
            assert "bill_id" in b and "grand_total" in b

    def test_delete_bill(self, client, api_url):
        r = client.delete(f"{api_url}/bills/{pytest.shared_bill_id}")
        assert r.status_code == 200, r.text
        # verify deletion
        r = client.get(f"{api_url}/bills/{pytest.shared_bill_id}")
        assert r.status_code == 404


# ---------------------------------------------------------------------------
# 6. Bill number prefix sanity
# ---------------------------------------------------------------------------
class TestBillNumberPrefix:
    def test_prefix_unchanged_after_company_name_change(self, client, api_url):
        """Per server.py, bill prefix is always 'iTBS-' regardless of company_name."""
        # Change company name
        client.put(f"{api_url}/auth/company", json={"company_name": "Acme Transport"})
        # Create a customer + bill
        r = client.post(f"{api_url}/customers", json={"name": "TEST_PrefixCust"})
        cid = r.json()["customer"]["customer_id"]
        r = client.post(
            f"{api_url}/bills",
            json={"customer_id": cid, "transport": {}, "items": []},
        )
        assert r.status_code == 200
        bn = r.json()["bill"]["bill_number"]
        bid = r.json()["bill"]["bill_id"]
        assert bn.startswith("iTBS-"), f"expected 'iTBS-' prefix, got {bn}"

        # Cleanup
        client.delete(f"{api_url}/bills/{bid}")
        client.delete(f"{api_url}/customers/{cid}")
        # restore company name
        client.put(f"{api_url}/auth/company", json={"company_name": "iTBS Test Transport Co."})
