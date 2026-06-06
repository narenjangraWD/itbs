#====================================================================================================
# START - Testing Protocol - DO NOT EDIT OR REMOVE THIS SECTION
#====================================================================================================
# (preserved)
#====================================================================================================
# END - Testing Protocol - DO NOT EDIT OR REMOVE THIS SECTION
#====================================================================================================

user_problem_statement: |
  Build a mobile app for a Transport billing system named "iTBS" (Intelligent Transport Billing System).
  - Auth: Emergent-managed Google Social Login (first user becomes admin)
  - Billing & Invoice: Advanced (GST/Tax calculations, payment tracking, customer history, dashboard with revenue stats)
  - Print/Export: PDF generation & share/print via expo-print + expo-sharing
  - Transport-specific bill fields: Vehicle no., LR/Consignment no., from→to, weight, freight charges
  - Bill numbers based on company name (default prefix "iTBS"), PDF uses standard invoice header (Logo + Name)
  - Default currency ₹ (INR), default GST on freight 5%

backend:
  - task: "Auth /api/auth/me with bearer session token"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "Seeded test admin user + permanent session token. Use Authorization: Bearer itbs_test_token_admin_0001"
      - working: true
        agent: "testing"
        comment: "VERIFIED. /api/auth/me returns the seeded admin user (email test_admin@itbs.local, user_id user_testadmin0001, role admin). Missing token => 401, invalid token => 401."

  - task: "Customers CRUD (/api/customers GET POST PUT DELETE)"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "VERIFIED full CRUD: create returns cust_* id, list contains it, update reflects (verified via PUT response and re-list), delete removes. PUT on unknown id => 404. Customer fields use gstin (not gst_number)."

  - task: "Items master CRUD (/api/items)"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "VERIFIED full CRUD. Note: schema uses description/default_rate/gst_percent/unit (not name/default_price/tax_rate). Owner-scoped via owner_id."

  - task: "Bills create/list/get/update/delete with transport fields + freight GST 5%"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "Verify bill_number auto-generates with iTBS- prefix, totals are computed correctly (subtotal + line GST + freight + freight_gst), default freight_gst_percent=5"
      - working: true
        agent: "testing"
        comment: "VERIFIED. bill_number prefix is always 'iTBS-' (hardcoded in _next_bill_number, not derived from company_name). Default freight_gst_percent=5 when omitted. Compute formula confirmed: subtotal = sum(qty*rate) (items only), gst_total = items_gst + freight*freight_gst%, grand_total = subtotal + gst_total + freight_charges. Example: items {10*200@18%, 5*100@12%} + freight 1000@5% => subtotal=2500, gst_total=470, grand_total=3970. Update recomputes totals. Unknown customer => 404. Detail includes customer_snapshot."

  - task: "Bill payments (/api/bills/{id}/payments) update paid_amount and status"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "medium"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "VERIFIED. Partial payment sets status=partial, final payment to reach grand_total sets status=paid and paid_amount accumulates correctly. Payment on unknown bill => 404."

  - task: "Dashboard stats (/api/dashboard/stats)"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "VERIFIED. Returns total_revenue, total_billed, pending_amount, this_month_revenue, total_bills, paid_count, pending_count, customer_count, recent_bills (list, last 5)."

  - task: "Customer history (/api/customers/{id}/bills)"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "medium"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "VERIFIED. Returns only bills owned by the requesting user for the given customer_id."

  - task: "Company settings (PUT /api/auth/company)"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "medium"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "VERIFIED. company_name/address/gstin/phone update and persist (round-tripped via /auth/me). NOTE: bill_number prefix is NOT derived from company_name — it is always 'iTBS-'."

frontend:
  - task: "Login screen + post-login dashboard redirect (404 fix)"
    implemented: true
    working: "NA"
    file: "/app/frontend/app/_layout.tsx"
    stuck_count: 1
    priority: "high"
    needs_retesting: true
    status_history:
      - working: "NA"
        agent: "main"
        comment: "Previously 404 after login. Need to validate via testing_agent — inject token into localStorage as itbs_session_token and navigate to /."

  - task: "Bill creation flow with transport fields"
    implemented: true
    working: "NA"
    file: "/app/frontend/app/bills/new.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
      - working: true
        agent: "testing"
        comment: "Bill creation flow works end-to-end (iteration_2): Vehicle MH12AB1234 / LR-555 / Mumbai→Pune / 5 tons / freight ₹2000 @5% + 1×₹1000 @12% = Grand Total ₹3,220 ✓, bill_number iTBS-00001 ✓. BUG: Item & Customer TS types used OLD schema (name/default_price/tax_rate/gst_number) → catalog picker did not list newly created items and selected customer GSTIN didn't render."
      - working: "NA"
        agent: "main"
        comment: "FIXED (post iteration_2): Updated Item type to {description, default_rate, gst_percent, unit}, Customer type uses gstin. Updated applyItem(), customer picker GSTIN render, and item picker labels. Awaiting retest of catalog picker."

  - task: "PDF generation via Print only (expo-print)"
    implemented: true
    working: "NA"
    file: "/app/frontend/app/bills/[id].tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
      - working: "NA"
        agent: "main"
        comment: "Per user: only PRINT option, share removed. Bill detail screen now shows a single 'Print PDF' button which invokes Print.printAsync({html}) using buildBillHtml template (logo placeholder + company name in header)."

metadata:
  created_by: "main_agent"
  version: "1.0"
  test_sequence: 0
  run_ui: false

test_plan:
  current_focus:
    - "Auth /api/auth/me with bearer session token"
    - "Customers CRUD"
    - "Items master CRUD"
    - "Bills create/list/get/update/delete with transport fields + freight GST 5%"
    - "Bill payments"
    - "Dashboard stats"
  stuck_tasks: []
  test_all: false
  test_priority: "high_first"

agent_communication:
  - agent: "main"
    message: |
      Backend is complete with iTBS bill prefix, default freight_gst_percent=5, and all CRUD + payments + dashboard endpoints. Pre-seeded a test admin user with session token "itbs_test_token_admin_0001" so the backend can be fully tested without Google OAuth. Please run backend tests first using this token against https://itbs-transport.preview.emergentagent.com/api/*.
