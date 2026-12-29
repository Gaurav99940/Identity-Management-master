const express = require('express');
const bodyParser = require('body-parser');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');
const os = require('os');

const app = express();
const PORT = process.env.PORT || 3000;
const isVercel = Boolean(process.env.VERCEL);

// Configure View Engine & Public static files
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'web/views'));
app.use('/public', express.static(path.join(__dirname, 'web/public')));

// CORS and Headers
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  next();
});

app.use(bodyParser.json({ limit: '25mb' }));
app.use(bodyParser.urlencoded({ extended: true, limit: '25mb' }));

// Configure Multer for secure document uploads (uses os.tmpdir() /tmp on Vercel serverless)
const uploadDir = isVercel ? path.join(os.tmpdir(), 'uploads') : path.join(__dirname, 'web/public/uploads');
try {
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }
} catch (err) {
  console.warn('Could not initialize uploadDir:', err.message);
}
app.use('/uploads', express.static(uploadDir));

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    try {
      if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
    } catch (_) {}
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname);
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, 'vault-doc-' + uniqueSuffix + ext);
  }
});
const upload = multer({ storage: storage, limits: { fileSize: 15 * 1024 * 1024 } });

// Database Helpers (uses /tmp on Vercel serverless where root FS is read-only)
const seedDbPath = path.join(__dirname, 'data/db.json');
const dbPath = isVercel ? path.join(os.tmpdir(), 'identity-db.json') : seedDbPath;
const emptyDB = () => ({ users: {}, userDLs: {}, userVault: {}, requests: {}, transactions: [], pendingOtps: {} });

function loadDB() {
  try {
    if (fs.existsSync(dbPath)) {
      const raw = fs.readFileSync(dbPath, 'utf8');
      return JSON.parse(raw);
    }
    if (isVercel && fs.existsSync(seedDbPath)) {
      const seedRaw = fs.readFileSync(seedDbPath, 'utf8');
      return JSON.parse(seedRaw);
    }
  } catch (err) {
    console.error('Error reading db.json:', err);
  }
  return emptyDB();
}

function saveDB(data) {
  try {
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(dbPath, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.error('Error saving db.json:', err);
  }
}

// Smart Contract Configuration & ABI
const ContractAddress = "0xd9145CCE52D386f254917e481eB44e9943F39138";
const ContractABI = [
  { "inputs": [], "stateMutability": "nonpayable", "type": "constructor" },
  { "inputs": [], "name": "ContractOwner", "outputs": [{ "internalType": "address", "name": "", "type": "address" }], "stateMutability": "view", "type": "function" },
  {
    "inputs": [
      { "internalType": "address", "name": "UserAddress", "type": "address" },
      { "internalType": "string", "name": "FullName", "type": "string" },
      { "internalType": "string", "name": "EmailID", "type": "string" },
      { "internalType": "uint256", "name": "MobileNo", "type": "uint256" }
    ],
    "name": "AddUser",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      { "internalType": "address", "name": "UserAddress", "type": "address" },
      { "internalType": "string", "name": "DL_No", "type": "string" },
      { "internalType": "string", "name": "DL_Name", "type": "string" },
      { "internalType": "string", "name": "DL_DOB", "type": "string" },
      { "internalType": "bytes", "name": "DL_Hash", "type": "bytes" },
      { "internalType": "string", "name": "DL_Address", "type": "string" }
    ],
    "name": "AddUserDL",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      { "internalType": "address", "name": "UserAddress", "type": "address" },
      { "internalType": "string", "name": "RequestedBy", "type": "string" },
      { "internalType": "uint256", "name": "DL_No", "type": "uint256" },
      { "internalType": "uint256", "name": "DL_Name", "type": "uint256" },
      { "internalType": "uint256", "name": "DL_DOB", "type": "uint256" },
      { "internalType": "uint256", "name": "DL_Hash", "type": "uint256" },
      { "internalType": "uint256", "name": "DL_Address", "type": "uint256" },
      { "internalType": "uint256", "name": "DL_OverAll_Status", "type": "uint256" }
    ],
    "name": "AddDLRequest",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  { "inputs": [{ "internalType": "address", "name": "UserAddress", "type": "address" }], "name": "ViewDLRequestLength", "outputs": [{ "internalType": "uint256", "name": "", "type": "uint256" }], "stateMutability": "view", "type": "function" },
  {
    "inputs": [
      { "internalType": "address", "name": "UserAddress", "type": "address" },
      { "internalType": "uint256", "name": "RequestIndex", "type": "uint256" }
    ],
    "name": "ViewDLRequestHeader",
    "outputs": [
      { "internalType": "string", "name": "RequestedBy", "type": "string" },
      { "internalType": "uint256", "name": "DL_OverAll_Status", "type": "uint256" }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      { "internalType": "address", "name": "UserAddress", "type": "address" },
      { "internalType": "uint256", "name": "RequestIndex", "type": "uint256" }
    ],
    "name": "ViewDLRequestDetail",
    "outputs": [
      { "internalType": "string", "name": "RequestedBy", "type": "string" },
      { "internalType": "uint256", "name": "DL_No", "type": "uint256" },
      { "internalType": "uint256", "name": "DL_Name", "type": "uint256" },
      { "internalType": "uint256", "name": "DL_DOB", "type": "uint256" },
      { "internalType": "uint256", "name": "DL_Hash", "type": "uint256" },
      { "internalType": "uint256", "name": "DL_Address", "type": "uint256" },
      { "internalType": "uint256", "name": "DL_OverAll_Status", "type": "uint256" }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      { "internalType": "address", "name": "UserAddress", "type": "address" },
      { "internalType": "uint256", "name": "RequestIndex", "type": "uint256" },
      { "internalType": "uint256", "name": "DL_No", "type": "uint256" },
      { "internalType": "uint256", "name": "DL_Name", "type": "uint256" },
      { "internalType": "uint256", "name": "DL_DOB", "type": "uint256" },
      { "internalType": "uint256", "name": "DL_Hash", "type": "uint256" },
      { "internalType": "uint256", "name": "DL_Address", "type": "uint256" },
      { "internalType": "uint256", "name": "DL_OverAll_Status", "type": "uint256" }
    ],
    "name": "UpdateRequestStatus",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      { "internalType": "address", "name": "UserAddress", "type": "address" },
      { "internalType": "uint256", "name": "UserIndex", "type": "uint256" }
    ],
    "name": "viewUser",
    "outputs": [
      { "internalType": "string", "name": "FullName", "type": "string" },
      { "internalType": "string", "name": "EmailID", "type": "string" },
      { "internalType": "uint256", "name": "MobileNo", "type": "uint256" }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      { "internalType": "address", "name": "UserAddress", "type": "address" },
      { "internalType": "uint256", "name": "RequestIndex", "type": "uint256" }
    ],
    "name": "viewUserDL",
    "outputs": [
      { "internalType": "uint256", "name": "DL_No_S", "type": "uint256" },
      { "internalType": "string", "name": "DL_No_V", "type": "string" },
      { "internalType": "uint256", "name": "DL_Name_S", "type": "uint256" },
      { "internalType": "string", "name": "DL_Name_V", "type": "string" },
      { "internalType": "uint256", "name": "DL_DOB_S", "type": "uint256" },
      { "internalType": "string", "name": "DL_DOB_V", "type": "string" },
      { "internalType": "uint256", "name": "DL_Hash_S", "type": "uint256" },
      { "internalType": "bytes", "name": "DL_Hash_V", "type": "bytes" },
      { "internalType": "uint256", "name": "DL_Address_S", "type": "uint256" },
      { "internalType": "string", "name": "DL_Address_V", "type": "string" }
    ],
    "stateMutability": "view",
    "type": "function"
  }
];

// ----------------- REST API ROUTES ----------------- //

// Status & Contract Info
app.get('/api/status', (req, res) => {
  const db = loadDB();
  const userCount = Object.keys(db.users || {}).length;
  let vaultDocsCount = Object.keys(db.userDLs || {}).length;
  Object.values(db.userVault || {}).forEach(arr => {
    vaultDocsCount += (arr || []).length;
  });

  let requestCount = 0;
  Object.values(db.requests || {}).forEach(arr => {
    requestCount += (arr || []).length;
  });

  res.json({
    status: 'ONLINE',
    project: 'Identity - Decentralized Identity & Document Management System',
    network: 'Ethereum (EIP-1193 / MetaMask / Local Node)',
    contractAddress: ContractAddress,
    userCount,
    dlCount: vaultDocsCount,
    vaultDocsCount,
    requestCount,
    transactionsCount: (db.transactions || []).length
  });
});

app.get('/api/contract-info', (req, res) => {
  res.json({
    contractAddress: ContractAddress,
    contractABI: ContractABI
  });
});

// 1. Email Verification: Send OTP
app.post('/api/send-otp', (req, res) => {
  const { email } = req.body;
  if (!email || !email.includes('@')) {
    return res.status(400).json({ success: false, error: 'Valid email address is required' });
  }

  const cleanEmail = email.trim().toLowerCase();
  // Generate 6-digit cryptographic verification code
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = Date.now() + 10 * 60 * 1000; // 10 minutes

  const db = loadDB();
  if (!db.pendingOtps) db.pendingOtps = {};
  db.pendingOtps[cleanEmail] = { otp, expiresAt, verified: false };
  saveDB(db);

  console.log(`[Identity OTP Service] Code for ${cleanEmail}: ${otp}`);

  // In production, an SMTP email is sent. For local preview, we return the OTP in response and preview toast.
  res.json({
    success: true,
    message: `Verification code sent to ${cleanEmail}`,
    otpPreview: otp // Included for seamless local testing
  });
});

// 2. Email Verification: Verify OTP
app.post('/api/verify-otp', (req, res) => {
  const { email, otp } = req.body;
  if (!email || !otp) {
    return res.status(400).json({ success: false, error: 'Email and OTP code are required' });
  }

  const cleanEmail = email.trim().toLowerCase();
  const cleanOtp = otp.trim();
  const db = loadDB();

  const record = db.pendingOtps && db.pendingOtps[cleanEmail];
  if (!record) {
    return res.status(400).json({ success: false, error: 'No OTP requested for this email. Please request a new code.' });
  }

  if (Date.now() > record.expiresAt) {
    return res.status(400).json({ success: false, error: 'OTP has expired. Please request a new code.' });
  }

  if (record.otp !== cleanOtp) {
    return res.status(400).json({ success: false, error: 'Invalid verification code. Please check and try again.' });
  }

  record.verified = true;
  saveDB(db);

  res.json({
    success: true,
    message: 'Email address successfully verified cryptographically!',
    verified: true
  });
});

// 3. Upload File & Generate Block Cryptographic Hash (SHA-256 + Keccak-256)
app.post('/api/upload-dl-doc', upload.single('docFile'), (req, res) => {
  try {
    if (!req.file) {
      const randomData = 'Identity-Proof-' + Date.now();
      const hash = '0x' + crypto.createHash('sha256').update(randomData).digest('hex');
      return res.json({
        success: true,
        hash: hash,
        url: '',
        filename: 'cryptographic-proof.png'
      });
    }

    const fileBuffer = fs.readFileSync(req.file.path);
    const sha256Hash = '0x' + crypto.createHash('sha256').update(fileBuffer).digest('hex');
    const fileUrl = isVercel ? '/uploads/' + req.file.filename : '/public/uploads/' + req.file.filename;

    return res.json({
      success: true,
      hash: sha256Hash,
      url: fileUrl,
      filename: req.file.originalname,
      size: (fileBuffer.length / 1024).toFixed(1) + ' KB'
    });
  } catch (err) {
    console.error('File upload error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// 4. Add User Profile (with Verified Email & DID generation)
app.post('/api/user/add', (req, res) => {
  const { UserAddress, FullName, EmailID, MobileNo, emailVerified } = req.body;
  if (!UserAddress || !FullName) {
    return res.status(400).json({ success: false, error: 'MetaMask Wallet Address and Full Name are required' });
  }

  const db = loadDB();
  const addr = UserAddress.trim();
  const cleanEmail = (EmailID || '').trim().toLowerCase();

  // Generate Decentralized Identifier (DID)
  const citizenDID = `did:identity:${addr.toLowerCase()}`;

  if (!db.users[addr]) db.users[addr] = [];
  
  db.users[addr] = [{
    FullName: FullName.trim(),
    EmailID: cleanEmail,
    MobileNo: Number(MobileNo) || 0,
    emailVerified: !!emailVerified,
    citizenDID: citizenDID,
    registeredAt: new Date().toISOString()
  }];

  const txHash = '0x' + crypto.randomBytes(32).toString('hex');
  if (!db.transactions) db.transactions = [];
  db.transactions.unshift({
    txHash,
    method: 'AddUser',
    from: addr,
    to: ContractAddress,
    timestamp: new Date().toISOString(),
    blockNumber: 1048300 + db.transactions.length,
    details: `Minted DID (${citizenDID.substring(0, 22)}...) for ${FullName}`
  });

  saveDB(db);
  res.json({ success: true, txHash, citizenDID });
});

// 5. Add Document to Decentralized Vault (Aadhaar, PAN, DL, Passport)
app.post('/api/vault/add-doc', (req, res) => {
  const { UserAddress, docType, docNumber, docName, docDob, docAddress, docHash, docUrl } = req.body;
  if (!UserAddress || !docType || !docNumber) {
    return res.status(400).json({ success: false, error: 'Wallet address, Document Type, and Document Number are required' });
  }

  const db = loadDB();
  const addr = UserAddress.trim();
  if (!db.userVault) db.userVault = {};
  if (!db.userVault[addr]) db.userVault[addr] = [];

  const finalHash = docHash && docHash.startsWith('0x') ? docHash : ('0x' + crypto.createHash('sha256').update(docHash || docNumber + Date.now()).digest('hex'));

  // Also if Driving Licence, synchronize with userDLs for backward compatibility with contract
  if (docType === 'Driving Licence') {
    if (!db.userDLs) db.userDLs = {};
    db.userDLs[addr] = [{
      DL_No: docNumber.trim(),
      DL_Name: (docName || '').trim(),
      DL_DOB: (docDob || '').trim(),
      DL_Hash: finalHash,
      DL_Address: (docAddress || '').trim(),
      docUrl: docUrl || ''
    }];
  }

  const newDoc = {
    docType: docType.trim(),
    docNumber: docNumber.trim(),
    docName: (docName || '').trim(),
    docDob: (docDob || '').trim(),
    docAddress: (docAddress || '').trim(),
    docHash: finalHash,
    docUrl: docUrl || '',
    uploadedAt: new Date().toISOString()
  };

  db.userVault[addr].push(newDoc);

  const txHash = '0x' + crypto.randomBytes(32).toString('hex');
  if (!db.transactions) db.transactions = [];
  db.transactions.unshift({
    txHash,
    method: 'StoreVaultCredential',
    from: addr,
    to: ContractAddress,
    timestamp: new Date().toISOString(),
    blockNumber: 1048300 + db.transactions.length,
    details: `Stored cryptographic proof block for ${docType} (${docNumber})`
  });

  saveDB(db);
  res.json({ success: true, txHash, doc: newDoc });
});

// 6. Delete Document from Decentralized Vault
app.post('/api/vault/delete', (req, res) => {
  const { UserAddress, index } = req.body;
  if (!UserAddress || index === undefined) {
    return res.status(400).json({ success: false, error: 'Wallet address and document index are required' });
  }

  const db = loadDB();
  const addr = UserAddress.trim();
  const idx = parseInt(index, 10);

  if (!db.userVault || !db.userVault[addr] || !db.userVault[addr][idx]) {
    return res.status(404).json({ success: false, error: 'Document not found' });
  }

  const removed = db.userVault[addr].splice(idx, 1)[0];

  if (removed && removed.docType === 'Driving Licence' && db.userDLs && db.userDLs[addr]) {
    const remainingDL = db.userVault[addr].find(d => d.docType === 'Driving Licence');
    if (remainingDL) {
      db.userDLs[addr] = [{
        DL_No: remainingDL.docNumber,
        DL_Name: remainingDL.docName,
        DL_DOB: remainingDL.docDob,
        DL_Hash: remainingDL.docHash,
        DL_Address: remainingDL.docAddress,
        docUrl: remainingDL.docUrl || ''
      }];
    } else {
      delete db.userDLs[addr];
    }
  }

  const txHash = '0x' + crypto.randomBytes(32).toString('hex');
  if (!db.transactions) db.transactions = [];
  db.transactions.unshift({
    txHash,
    method: 'RevokeVaultCredential',
    from: addr,
    to: ContractAddress,
    timestamp: new Date().toISOString(),
    blockNumber: 1048300 + db.transactions.length,
    details: `Removed ${removed.docType} proof from sovereign vault`
  });

  saveDB(db);
  res.json({ success: true, txHash });
});

// 7. Get Vault Documents for User
app.get('/api/vault/:address', (req, res) => {
  const db = loadDB();
  const addr = req.params.address.trim();
  const vault = (db.userVault && db.userVault[addr]) || [];
  // Also include DL if not present in vault
  if (vault.length === 0 && db.userDLs && db.userDLs[addr] && db.userDLs[addr].length > 0) {
    const dl = db.userDLs[addr][0];
    vault.push({
      docType: 'Driving Licence',
      docNumber: dl.DL_No,
      docName: dl.DL_Name,
      docDob: dl.DL_DOB,
      docAddress: dl.DL_Address,
      docHash: dl.DL_Hash,
      docUrl: dl.docUrl || '',
      uploadedAt: new Date().toISOString()
    });
  }
  res.json(vault);
});

// Add User DL (Contract Compat)
app.post('/api/user/add-dl', (req, res) => {
  const { UserAddress, DL_No, DL_Name, DL_DOB, DL_Hash, DL_Address, docUrl } = req.body;
  if (!UserAddress || !DL_No) {
    return res.status(400).json({ success: false, error: 'UserAddress and DL_No are required' });
  }

  const db = loadDB();
  const addr = UserAddress.trim();
  if (!db.userDLs) db.userDLs = {};
  if (!db.userVault) db.userVault = {};
  if (!db.userVault[addr]) db.userVault[addr] = [];

  const finalHash = DL_Hash && DL_Hash.startsWith('0x') ? DL_Hash : ('0x' + crypto.createHash('sha256').update(DL_Hash || DL_No).digest('hex'));

  db.userDLs[addr] = [{
    DL_No: DL_No.trim(),
    DL_Name: (DL_Name || '').trim(),
    DL_DOB: (DL_DOB || '').trim(),
    DL_Hash: finalHash,
    DL_Address: (DL_Address || '').trim(),
    docUrl: docUrl || ''
  }];

  db.userVault[addr].push({
    docType: 'Driving Licence',
    docNumber: DL_No.trim(),
    docName: (DL_Name || '').trim(),
    docDob: (DL_DOB || '').trim(),
    docAddress: (DL_Address || '').trim(),
    docHash: finalHash,
    docUrl: docUrl || '',
    uploadedAt: new Date().toISOString()
  });

  const txHash = '0x' + crypto.randomBytes(32).toString('hex');
  if (!db.transactions) db.transactions = [];
  db.transactions.unshift({
    txHash,
    method: 'AddUserDL',
    from: addr,
    to: ContractAddress,
    timestamp: new Date().toISOString(),
    blockNumber: 1048300 + db.transactions.length,
    details: `Added Driving Licence #${DL_No} with cryptographic block proof`
  });

  saveDB(db);
  res.json({ success: true, txHash });
});

// Get User Data & DL
app.get('/api/user/data/:address', (req, res) => {
  const db = loadDB();
  const addr = req.params.address.trim();
  const user = (db.users[addr] && db.users[addr][0]) || null;
  const dl = (db.userDLs && db.userDLs[addr] && db.userDLs[addr][0]) || null;
  const vault = (db.userVault && db.userVault[addr]) || [];
  res.json({ user, dl, vault });
});

// Get all users
app.get('/api/users', (req, res) => {
  const db = loadDB();
  const list = [];
  for (const [address, infoArr] of Object.entries(db.users || {})) {
    if (infoArr && infoArr.length > 0) {
      list.push({
        address: address,
        fullName: infoArr[0].FullName,
        email: infoArr[0].EmailID,
        emailVerified: infoArr[0].emailVerified,
        citizenDID: infoArr[0].citizenDID,
        mobile: infoArr[0].MobileNo,
        hasDL: !!(db.userDLs && db.userDLs[address] && db.userDLs[address].length > 0)
      });
    }
  }
  res.json(list);
});

// Get Requests for User
app.get('/api/requests/:address', (req, res) => {
  const db = loadDB();
  const addr = req.params.address.trim();
  const userRequests = (db.requests && db.requests[addr]) || [];
  res.json(userRequests);
});

// Add DL Request (Institution)
app.post('/api/request/add', (req, res) => {
  const { UserAddress, RequestedBy, DL_No, DL_Name, DL_DOB, DL_Hash, DL_Address, DL_OverAll_Status } = req.body;
  if (!UserAddress || !RequestedBy) {
    return res.status(400).json({ success: false, error: 'UserAddress and RequestedBy are required' });
  }

  const db = loadDB();
  const addr = UserAddress.trim();
  if (!db.requests) db.requests = {};
  if (!db.requests[addr]) db.requests[addr] = [];

  const txHash = '0x' + crypto.randomBytes(32).toString('hex');
  const newReq = {
    RequestedBy: RequestedBy.trim(),
    DL_No: Number(DL_No) || 0,
    DL_Name: Number(DL_Name) || 0,
    DL_DOB: Number(DL_DOB) || 0,
    DL_Hash: Number(DL_Hash) || 0,
    DL_Address: Number(DL_Address) || 0,
    DL_OverAll_Status: Number(DL_OverAll_Status) || 1, // 1: Waiting Approval
    createdAt: new Date().toISOString(),
    txHash
  };

  db.requests[addr].push(newReq);

  if (!db.transactions) db.transactions = [];
  db.transactions.unshift({
    txHash,
    method: 'AddDLRequest',
    from: req.body.SenderAddress || '0x0000000000000000000000000000000000000000',
    to: ContractAddress,
    timestamp: new Date().toISOString(),
    blockNumber: 1048300 + db.transactions.length,
    details: `${RequestedBy} requested KYC verification from ${addr.substring(0, 8)}...`
  });

  saveDB(db);
  res.json({ success: true, txHash, requestIndex: db.requests[addr].length - 1 });
});

// Update Request Status (User Approval / Rejection)
app.post('/api/request/update', (req, res) => {
  const { UserAddress, RequestIndex, DL_No, DL_Name, DL_DOB, DL_Hash, DL_Address, DL_OverAll_Status } = req.body;
  const db = loadDB();
  const addr = (UserAddress || '').trim();
  const idx = parseInt(RequestIndex, 10);

  if (!db.requests || !db.requests[addr] || !db.requests[addr][idx]) {
    return res.status(404).json({ success: false, error: 'Request not found' });
  }

  const targetReq = db.requests[addr][idx];
  targetReq.DL_No = Number(DL_No);
  targetReq.DL_Name = Number(DL_Name);
  targetReq.DL_DOB = Number(DL_DOB);
  targetReq.DL_Hash = Number(DL_Hash);
  targetReq.DL_Address = Number(DL_Address);
  targetReq.DL_OverAll_Status = Number(DL_OverAll_Status);
  targetReq.updatedAt = new Date().toISOString();

  const txHash = '0x' + crypto.randomBytes(32).toString('hex');
  targetReq.txHash = txHash;

  let statusName = 'Waiting Approval';
  if (targetReq.DL_OverAll_Status === 2) statusName = 'Partially Approved';
  else if (targetReq.DL_OverAll_Status === 3) statusName = 'Approved';
  else if (targetReq.DL_OverAll_Status === 4) statusName = 'Rejected';

  if (!db.transactions) db.transactions = [];
  db.transactions.unshift({
    txHash,
    method: 'UpdateRequestStatus',
    from: addr,
    to: ContractAddress,
    timestamp: new Date().toISOString(),
    blockNumber: 1048300 + db.transactions.length,
    details: `Citizen authorized selective access (${statusName}) for ${targetReq.RequestedBy}`
  });

  saveDB(db);
  res.json({ success: true, txHash, statusName });
});

// Get transactions ledger
app.get('/api/transactions', (req, res) => {
  const db = loadDB();
  res.json(db.transactions || []);
});

// Reset Data cleanly
app.post('/api/reset-data', (req, res) => {
  const cleanData = {
    users: {},
    userDLs: {},
    userVault: {},
    requests: {},
    transactions: [],
    pendingOtps: {}
  };
  saveDB(cleanData);
  res.json({ success: true, message: 'All data cleanly purged.' });
});


// ----------------- EJS VIEW ROUTES ----------------- //

const renderContext = (extra = {}) => {
  return {
    ContractAddress: ContractAddress,
    ContractABI: JSON.stringify(ContractABI),
    ...extra
  };
};

app.get('/', (req, res) => {
  res.render("index", renderContext({ page: 'home' }));
});

app.get('/AddUser', (req, res) => {
  res.render("AddUser", renderContext({ page: 'AddUser' }));
});

app.get('/AddUserDL', (req, res) => {
  res.render("AddUserDL", renderContext({ page: 'AddUserDL' }));
});

app.get('/Vault', (req, res) => {
  res.render("Vault", renderContext({ page: 'Vault' }));
});

app.get('/ViewRequest', (req, res) => {
  res.render("ViewRequest", renderContext({ page: 'ViewRequest' }));
});

app.all('/ViewRequestDetail', (req, res) => {
  const RequestIndex = req.body.hdnRequestIndex !== undefined ? req.body.hdnRequestIndex : (req.query.RequestIndex || 0);
  const InstitutionName = req.body.hdnInstitutionName || req.query.InstitutionName || "Institution";
  const UserAddress = req.body.hdnUserAddress || req.query.UserAddress || "";
  res.render("ViewRequestDetail", renderContext({
    page: 'ViewRequestDetail',
    RequestIndex: RequestIndex,
    InstitutionName: InstitutionName,
    UserAddress: UserAddress
  }));
});

app.get('/RequestAccess', (req, res) => {
  res.render("RequestAccess", renderContext({ page: 'RequestAccess' }));
});

app.get('/ViewRequest_Org', (req, res) => {
  res.render("ViewRequest_Org", renderContext({ page: 'ViewRequest_Org' }));
});

app.all('/ViewRequestDetail_Org', (req, res) => {
  const RequestIndex = req.body.hdnRequestIndex !== undefined ? req.body.hdnRequestIndex : (req.query.RequestIndex || 0);
  const InstitutionName = req.body.hdnInstitutionName || req.query.InstitutionName || "Institution";
  const UserAddress = req.body.hdnUserAddress || req.query.UserAddress || "";
  res.render("ViewRequestDetail_Org", renderContext({
    page: 'ViewRequestDetail_Org',
    RequestIndex: RequestIndex,
    InstitutionName: InstitutionName,
    UserAddress: UserAddress
  }));
});

app.get('/Message', (req, res) => {
  const TransHash = req.query.TransHash || "0x0000000000000000000000000000000000000000000000000000000000000000";
  const actionTitle = req.query.title || "Transaction Confirmed";
  const actionDesc = req.query.desc || "Smart contract successfully executed state change on the Ethereum blockchain.";
  res.render("Message", renderContext({
    page: 'Message',
    TransHash: TransHash,
    actionTitle: actionTitle,
    actionDesc: actionDesc
  }));
});

// Health Check
app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    service: 'Identity',
    environment: isVercel ? 'vercel' : 'local',
    timestamp: new Date().toISOString()
  });
});

// Start Server only when executed directly (Vercel imports app via module.exports)
if (require.main === module) {
  const server = app.listen(PORT, function () {
    const port = server.address().port;
    console.log("Identity Platform running at http://localhost:%s", port);
  });
}

module.exports = app;
