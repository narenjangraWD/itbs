# Test Credentials

## Auth: Emergent-managed Google Social Login
The Google OAuth flow CANNOT be completed in a headless test environment, so a test admin user + permanent session token has been pre-seeded in MongoDB.

### Backend API testing
- Base URL: `https://itbs-transport.preview.emergentagent.com`
- All API routes are prefixed with `/api`
- Auth header: `Authorization: Bearer itbs_test_token_admin_0001`

Pre-seeded admin user:
- email: `test_admin@itbs.local`
- user_id: `user_testadmin0001`
- role: `admin`
- company_name: `iTBS Test Transport Co.`
- session_token: `itbs_test_token_admin_0001` (expires in 365 days)

Re-seed at any time (idempotent): `python /app/backend/seed_test_user.py`

### Frontend testing (web preview)
The frontend stores the token via `@react-native-async-storage/async-storage` (web shim → `localStorage`) under key `itbs_session_token` and the value is JSON-stringified.

Inject the token into the browser BEFORE navigation:
```js
window.localStorage.setItem('itbs_session_token', '"itbs_test_token_admin_0001"');
```
Then navigate to `https://itbs-transport.preview.emergentagent.com/`. The AuthContext will call `/api/auth/me` with this token and load the admin user, redirecting to the dashboard.

(Note: `secureGet`/`secureSet` on web falls through to AsyncStorage which on web uses `localStorage` by default in the underlying RN AsyncStorage shim.)
