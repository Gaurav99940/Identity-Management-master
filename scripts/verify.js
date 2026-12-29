const ejs = require('ejs');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');

function fail(message) {
  console.error('VERIFY FAILED:', message);
  process.exit(1);
}

// 1. Validate Express app export
const app = require(path.join(root, 'app.js'));
if (typeof app !== 'function') {
  fail('app.js must export an Express application function');
}
const apiEntry = require(path.join(root, 'api/index.js'));
if (apiEntry !== app) {
  fail('api/index.js must export the Express app from app.js');
}
console.log('OK: app.js and api/index.js export Express app');

// 2. Validate data/db.json is valid JSON
const dbPath = path.join(root, 'data/db.json');
try {
  const db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
  if (typeof db !== 'object' || db === null) throw new Error('Root must be an object');
  console.log('OK: data/db.json is valid JSON');
} catch (err) {
  fail(`Invalid data/db.json: ${err.message}`);
}

// 3. Validate vercel.json is valid JSON
const vercelPath = path.join(root, 'vercel.json');
try {
  JSON.parse(fs.readFileSync(vercelPath, 'utf8'));
  console.log('OK: vercel.json is valid JSON');
} catch (err) {
  fail(`Invalid vercel.json: ${err.message}`);
}

// 4. Render every EJS template with mock context
const views = [
  'index.ejs',
  'AddUser.ejs',
  'Vault.ejs',
  'AddUserDL.ejs',
  'RequestAccess.ejs',
  'ViewRequest.ejs',
  'ViewRequestDetail.ejs',
  'ViewRequest_Org.ejs',
  'ViewRequestDetail_Org.ejs',
  'Message.ejs'
];

const mockContext = {
  ContractAddress: '0xd9145CCE52D386f254917e481eB44e9943F39138',
  ContractABI: '[]',
  page: 'home',
  RequestIndex: '0',
  InstitutionName: 'Verifier',
  UserAddress: '0x0000000000000000000000000000000000000000',
  TransHash: '0x0000000000000000000000000000000000000000000000000000000000000000',
  actionTitle: 'Confirmed',
  actionDesc: 'Verification check'
};

for (const view of views) {
  const filePath = path.join(root, 'web/views', view);
  try {
    const template = fs.readFileSync(filePath, 'utf8');
    const html = ejs.render(template, mockContext, { filename: filePath });
    if (!html || html.length < 100) {
      throw new Error('Rendered HTML unexpectedly empty');
    }
    console.log(`OK: rendered ${view} (${html.length} bytes)`);
  } catch (err) {
    fail(`Failed rendering ${view}: ${err.message}`);
  }
}

console.log('All verification checks passed.');
process.exit(0);
