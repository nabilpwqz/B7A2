import request from 'supertest';
import { newDb } from 'pg-mem';
import { pool } from '../src/config/database';
import app from '../src/app';

// Setup pg-mem to mock PostgreSQL in-memory
const memDb = newDb();

// Register PostgreSQL built-in functions that pg-mem might need
memDb.public.registerFunction({
  name: 'current_timestamp',
  implementation: () => new Date(),
});

// Setup schema
memDb.public.none(`
  CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'contributor' CHECK (role IN ('contributor', 'maintainer')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS issues (
    id SERIAL PRIMARY KEY,
    title VARCHAR(150) NOT NULL,
    description TEXT NOT NULL,
    type VARCHAR(20) NOT NULL CHECK (type IN ('bug', 'feature_request')),
    status VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved')),
    reporter_id INTEGER NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
  );
`);

// Mock pool.query with pg-mem
const pgMemAdapter = memDb.adapters.createPg();
const originalQuery = pool.query.bind(pool);

(pool as any).query = async (textOrConfig: any, values?: any[]) => {
  let queryText = typeof textOrConfig === 'string' ? textOrConfig : textOrConfig.text;
  let params = values || (typeof textOrConfig === 'object' ? textOrConfig.values : []);

  // pg-mem doesn't natively parse '= ANY($1::int[])', convert to '= ANY($1)' or 'IN (...)'
  if (queryText.includes('= ANY($1::int[])')) {
    if (params && params[0] && Array.isArray(params[0])) {
      const ids = params[0].join(',');
      queryText = queryText.replace('= ANY($1::int[])', `IN (${ids.length > 0 ? ids : 'NULL'})`);
      params = [];
    }
  }

  const client = new pgMemAdapter.Client();
  await client.connect();
  try {
    const res = await client.query(queryText, params);
    return res;
  } finally {
    await client.end();
  }
};

async function runTests() {
  console.log('--- Starting Comprehensive API Verification Suite ---\n');
  let passed = 0;
  let total = 0;

  function assert(condition: boolean, testName: string, detail?: string) {
    total++;
    if (condition) {
      console.log(`✅ PASS: ${testName}`);
      passed++;
    } else {
      console.error(`❌ FAIL: ${testName}${detail ? ` (${detail})` : ''}`);
    }
  }

  try {
    // ----------------------------------------------------
    // TEST 1: POST /api/auth/signup
    // ----------------------------------------------------
    console.log('\n[1] Testing User Registration (POST /api/auth/signup)...');

    // 1.1 Contributor Signup
    const resSignup1 = await request(app)
      .post('/api/auth/signup')
      .send({
        name: 'John Doe',
        email: 'john.doe@devpulse.com',
        password: 'securePassword123',
        role: 'contributor',
      });

    assert(resSignup1.status === 201, 'Signup returns 201 Created');
    assert(resSignup1.body.success === true, 'Signup returns success: true');
    assert(resSignup1.body.message === 'User registered successfully', 'Signup returns exact success message');
    assert(resSignup1.body.data.id === 1, 'Signup returns user ID');
    assert(resSignup1.body.data.email === 'john.doe@devpulse.com', 'Signup returns correct email');
    assert(resSignup1.body.data.role === 'contributor', 'Signup returns correct role');
    assert(!resSignup1.body.data.password, 'Signup never exposes password in response');

    // 1.2 Maintainer Signup
    const resSignup2 = await request(app)
      .post('/api/auth/signup')
      .send({
        name: 'Alice Maintainer',
        email: 'alice@devpulse.com',
        password: 'securePassword123',
        role: 'maintainer',
      });
    assert(resSignup2.status === 201, 'Maintainer signup returns 201');
    assert(resSignup2.body.data.role === 'maintainer', 'Maintainer role is correctly set');

    // 1.3 Duplicate Email Signup
    const resSignupDup = await request(app)
      .post('/api/auth/signup')
      .send({
        name: 'John Duplicate',
        email: 'john.doe@devpulse.com',
        password: 'anotherPassword123',
      });
    assert(resSignupDup.status === 400, 'Duplicate signup returns 400 Bad Request');
    assert(resSignupDup.body.success === false, 'Duplicate error has success: false');
    assert(typeof resSignupDup.body.errors === 'string', 'Error response has errors string');

    // 1.4 Invalid Validation
    const resSignupInvalid = await request(app)
      .post('/api/auth/signup')
      .send({
        name: '',
        email: 'not-an-email',
        password: '123',
      });
    assert(resSignupInvalid.status === 400, 'Invalid signup fields return 400 Bad Request');
    assert(resSignupInvalid.body.success === false, 'Validation failure has success: false');

    // ----------------------------------------------------
    // TEST 2: POST /api/auth/login
    // ----------------------------------------------------
    console.log('\n[2] Testing User Login (POST /api/auth/login)...');

    // 2.1 Successful Contributor Login
    const resLogin1 = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'john.doe@devpulse.com',
        password: 'securePassword123',
      });
    assert(resLogin1.status === 200, 'Login returns 200 OK');
    assert(resLogin1.body.success === true, 'Login has success: true');
    assert(resLogin1.body.message === 'Login successful', 'Login returns exact success message');
    assert(typeof resLogin1.body.data.token === 'string', 'Login returns JWT token');
    assert(resLogin1.body.data.user.role === 'contributor', 'Login returns user data with role');
    const contributorToken = resLogin1.body.data.token;

    // 2.2 Successful Maintainer Login
    const resLogin2 = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'alice@devpulse.com',
        password: 'securePassword123',
      });
    assert(resLogin2.status === 200, 'Maintainer login returns 200 OK');
    const maintainerToken = resLogin2.body.data.token;

    // 2.3 Invalid Password Login
    const resLoginBadPass = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'john.doe@devpulse.com',
        password: 'wrongPassword',
      });
    assert(resLoginBadPass.status === 401, 'Invalid password returns 401 Unauthorized');
    assert(resLoginBadPass.body.success === false, 'Invalid credentials error has success: false');

    // ----------------------------------------------------
    // TEST 3: POST /api/issues
    // ----------------------------------------------------
    console.log('\n[3] Testing Create Issue (POST /api/issues)...');

    // 3.1 Unauthorized without token
    const resCreateNoToken = await request(app)
      .post('/api/issues')
      .send({
        title: 'Unauthorized issue',
        description: 'This is a long description with 20+ chars',
        type: 'bug',
      });
    assert(resCreateNoToken.status === 401, 'Create issue without token returns 401');

    // 3.2 Valid creation by contributor
    const resCreateIssue1 = await request(app)
      .post('/api/issues')
      .set('Authorization', contributorToken)
      .send({
        title: 'Database connection timeout under load',
        description: 'Pool exhausts after 50+ concurrent queries, causing 500 errors',
        type: 'bug',
      });
    assert(resCreateIssue1.status === 201, 'Create issue returns 201 Created');
    assert(resCreateIssue1.body.success === true, 'Create issue has success: true');
    assert(resCreateIssue1.body.message === 'Issue created successfully', 'Exact message: Issue created successfully');
    assert(resCreateIssue1.body.data.status === 'open', 'Issue status defaults to open');
    assert(resCreateIssue1.body.data.reporter_id === 1, 'Issue reporter_id matches token user id');
    const issue1Id = resCreateIssue1.body.data.id;

    // 3.3 Create a feature request by maintainer
    const resCreateIssue2 = await request(app)
      .post('/api/issues')
      .set('Authorization', `Bearer ${maintainerToken}`)
      .send({
        title: 'Add dark mode toggle for dashboard',
        description: 'Users have requested a high contrast dark mode theme option',
        type: 'feature_request',
      });
    assert(resCreateIssue2.status === 201, 'Maintainer creates feature request with 201');
    assert(resCreateIssue2.body.data.type === 'feature_request', 'Type is feature_request');
    const issue2Id = resCreateIssue2.body.data.id;

    // 3.4 Invalid input (description < 20 chars)
    const resCreateShortDesc = await request(app)
      .post('/api/issues')
      .set('Authorization', contributorToken)
      .send({
        title: 'Short',
        description: 'Too short',
        type: 'bug',
      });
    assert(resCreateShortDesc.status === 400, 'Description < 20 chars returns 400 Bad Request');

    // ----------------------------------------------------
    // TEST 4: GET /api/issues (The Challenge 🚀)
    // ----------------------------------------------------
    console.log('\n[4] Testing Get All Issues (GET /api/issues) (The Challenge 🚀)...');

    // 4.1 Public access & message check
    const resGetAll = await request(app).get('/api/issues?sort=newest');
    assert(resGetAll.status === 200, 'Get all issues returns 200 OK without auth');
    assert(resGetAll.body.success === true, 'Get all issues has success: true');
    assert(resGetAll.body.message === 'Issues retrived successfully', 'Exact message matches specification: Issues retrived successfully');
    assert(Array.isArray(resGetAll.body.data), 'Data is an array');
    assert(resGetAll.body.data.length === 2, 'Returns 2 issues');
    assert(resGetAll.body.data[0].reporter !== undefined, 'Issues have nested reporter object');
    assert(resGetAll.body.data[0].reporter.name !== undefined, 'Reporter object includes name');
    assert(resGetAll.body.data[0].reporter.role !== undefined, 'Reporter object includes role');
    assert(resGetAll.body.data[0].reporter_id === undefined, 'Issues in list do not expose raw reporter_id');

    // 4.2 Filtering by type
    const resFilterType = await request(app).get('/api/issues?type=bug');
    assert(resFilterType.status === 200, 'Filter by type returns 200');
    assert(resFilterType.body.data.length === 1 && resFilterType.body.data[0].type === 'bug', 'Correctly filtered type=bug');

    // 4.3 Sorting by oldest
    const resSortOldest = await request(app).get('/api/issues?sort=oldest');
    assert(resSortOldest.status === 200, 'Sort oldest returns 200');
    assert(resSortOldest.body.data[0].id === issue1Id, 'First issue is oldest');

    // ----------------------------------------------------
    // TEST 5: GET /api/issues/:id
    // ----------------------------------------------------
    console.log('\n[5] Testing Get Single Issue (GET /api/issues/:id)...');

    // 5.1 Public access single issue
    const resGetSingle = await request(app).get(`/api/issues/${issue1Id}`);
    assert(resGetSingle.status === 200, 'Get single issue returns 200 OK');
    assert(resGetSingle.body.success === true, 'Get single issue has success: true');
    assert(resGetSingle.body.message === 'Issue retrived successfully', 'Exact message: Issue retrived successfully');
    assert(resGetSingle.body.data.reporter.name === 'John Doe', 'Nested reporter matches creator');

    // 5.2 Non-existent issue
    const resGetNotFound = await request(app).get('/api/issues/9999');
    assert(resGetNotFound.status === 404, 'Non-existent issue returns 404 Not Found');
    assert(resGetNotFound.body.success === false, '404 has success: false');

    // ----------------------------------------------------
    // TEST 6: PATCH /api/issues/:id
    // ----------------------------------------------------
    console.log('\n[6] Testing Update Issue (PATCH /api/issues/:id)...');

    // 6.1 Contributor updating own open issue
    const resUpdateOwn = await request(app)
      .patch(`/api/issues/${issue1Id}`)
      .set('Authorization', contributorToken)
      .send({
        title: 'Updated: Database connection pool exhaustion fix',
      });
    assert(resUpdateOwn.status === 200, 'Contributor updates own open issue with 200 OK');
    assert(resUpdateOwn.body.success === true, 'Update response has success: true');
    assert(resUpdateOwn.body.message === 'Issue updated successfully', 'Exact message: Issue updated successfully');
    assert(resUpdateOwn.body.data.title === 'Updated: Database connection pool exhaustion fix', 'Title updated in response');
    assert(resUpdateOwn.body.data.reporter_id === 1, 'Update response contains reporter_id');

    // 6.2 Contributor updating another user's issue -> 403 Forbidden
    const resUpdateOther = await request(app)
      .patch(`/api/issues/${issue2Id}`)
      .set('Authorization', contributorToken)
      .send({
        title: 'Hacking title',
      });
    assert(resUpdateOther.status === 403, 'Contributor updating other issue returns 403 Forbidden');

    // 6.3 Maintainer updating status to in_progress
    const resMaintainerUpdate = await request(app)
      .patch(`/api/issues/${issue1Id}`)
      .set('Authorization', maintainerToken)
      .send({
        status: 'in_progress',
      });
    assert(resMaintainerUpdate.status === 200, 'Maintainer updates status with 200 OK');
    assert(resMaintainerUpdate.body.data.status === 'in_progress', 'Status updated to in_progress');

    // 6.4 Contributor trying to update now that status is in_progress -> 409 Conflict
    const resUpdateConflict = await request(app)
      .patch(`/api/issues/${issue1Id}`)
      .set('Authorization', contributorToken)
      .send({
        title: 'Attempting edit on in_progress issue',
      });
    assert(resUpdateConflict.status === 409, 'Contributor editing non-open issue returns 409 Conflict');

    // ----------------------------------------------------
    // TEST 7: DELETE /api/issues/:id
    // ----------------------------------------------------
    console.log('\n[7] Testing Delete Issue (DELETE /api/issues/:id)...');

    // 7.1 Contributor trying to delete -> 403 Forbidden
    const resDeleteForbidden = await request(app)
      .delete(`/api/issues/${issue2Id}`)
      .set('Authorization', contributorToken);
    assert(resDeleteForbidden.status === 403, 'Contributor deleting returns 403 Forbidden');

    // 7.2 Maintainer deleting non-existent issue -> 404 Not Found
    const resDeleteNotFound = await request(app)
      .delete('/api/issues/9999')
      .set('Authorization', maintainerToken);
    assert(resDeleteNotFound.status === 404, 'Deleting non-existent issue returns 404');

    // 7.3 Maintainer successfully deleting issue
    const resDeleteSuccess = await request(app)
      .delete(`/api/issues/${issue2Id}`)
      .set('Authorization', maintainerToken);
    assert(resDeleteSuccess.status === 200, 'Maintainer deleting returns 200 OK');
    assert(resDeleteSuccess.body.success === true, 'Delete has success: true');
    assert(resDeleteSuccess.body.message === 'Issue deleted successfully', 'Exact message: Issue deleted successfully');
    assert(resDeleteSuccess.body.data === undefined, 'Delete response body contains no data property');

    // Verify it is gone
    const resVerifyDeleted = await request(app).get(`/api/issues/${issue2Id}`);
    assert(resVerifyDeleted.status === 404, 'Deleted issue is verified gone (404)');

    // ----------------------------------------------------
    // Summary
    // ----------------------------------------------------
    console.log(`\n===============================================`);
    console.log(`  Tests Passed: ${passed} / ${total}`);
    console.log(`===============================================`);

    if (passed === total) {
      console.log('🎉 ALL 7 API ENDPOINTS AND EDGE CASES VERIFIED SUCCESSFULLY!');
      process.exit(0);
    } else {
      console.error('❌ Some tests failed.');
      process.exit(1);
    }
  } catch (err) {
    console.error('Test suite exception:', err);
    process.exit(1);
  }
}

runTests();

