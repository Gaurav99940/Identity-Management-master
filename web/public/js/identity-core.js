/**
 * Identity — Decentralized Identity Management System
 * Universal Web3, MetaMask & State Core Engine
 */

(function (window) {
  'use strict';

  const IdentityCore = {
    contractAddress: "0xd9145CCE52D386f254917e481eB44e9943F39138",
    contractABI: null,
    currentAddress: localStorage.getItem('identity_active_account') || '',
    currentRole: localStorage.getItem('identity_active_role') || 'user',
    isMetaMaskAvailable: typeof window.ethereum !== 'undefined',
    currentTheme: localStorage.getItem('identity_theme') || 'dark',

    // ──────────────────────────────────────────────
    // INIT
    // ──────────────────────────────────────────────
    init: async function () {
      this.initTheme();

      try {
        const res = await fetch('/api/contract-info');
        const data = await res.json();
        this.contractAddress = data.contractAddress || this.contractAddress;
        this.contractABI = data.contractABI;
      } catch (e) {
        console.warn('[Identity] Contract info unavailable:', e);
      }

      if (this.isMetaMaskAvailable) {
        try {
          const accounts = await window.ethereum.request({ method: 'eth_accounts' });
          if (accounts && accounts.length > 0) {
            this.currentAddress = accounts[0];
            localStorage.setItem('identity_active_account', this.currentAddress);
          }
        } catch (e) {
          console.warn('[Identity] MetaMask read error:', e);
        }
      }

      this.updateNavbarUI();
      this.attachEventListeners();
    },

    // ──────────────────────────────────────────────
    // THEME (Dark & Bright Mode)
    // ──────────────────────────────────────────────
    initTheme: function () {
      document.documentElement.setAttribute('data-theme', this.currentTheme);
      this.updateThemeButton();
    },

    toggleTheme: function () {
      this.currentTheme = this.currentTheme === 'dark' ? 'light' : 'dark';
      localStorage.setItem('identity_theme', this.currentTheme);
      document.documentElement.setAttribute('data-theme', this.currentTheme);
      this.updateThemeButton();
      this.showToast('info', 'Theme Updated', `Switched to ${this.currentTheme === 'dark' ? 'Dark' : 'Light'} mode`);
    },

    updateThemeButton: function () {
      const btn = document.getElementById('btnThemeToggle');
      if (!btn) return;
      if (this.currentTheme === 'dark') {
        btn.innerHTML = '<i class="fa-solid fa-sun text-warning"></i>';
        btn.title = 'Switch to Light Mode';
      } else {
        btn.innerHTML = '<i class="fa-solid fa-moon" style="color:var(--primary);"></i>';
        btn.title = 'Switch to Dark Mode';
      }
    },

    // ──────────────────────────────────────────────
    // METAMASK & ACCOUNT
    // ──────────────────────────────────────────────
    getUserAddress: function () {
      return this.currentAddress;
    },

    setUserAddress: function (address, role) {
      if (!address) return;
      this.currentAddress = address.trim();
      localStorage.setItem('identity_active_account', this.currentAddress);
      if (role) {
        this.currentRole = role;
        localStorage.setItem('identity_active_role', role);
      }
      this.updateNavbarUI();
      window.dispatchEvent(new CustomEvent('identity-account-changed', {
        detail: { address: this.currentAddress, role: this.currentRole }
      }));
    },

    connectMetaMask: async function () {
      if (!this.isMetaMaskAvailable) {
        if (window.Swal) {
          await Swal.fire({
            icon: 'warning',
            title: 'MetaMask Not Found',
            html: `
              <p class="text-muted small mb-2">MetaMask extension is not installed in your browser.</p>
              <p class="small">Install MetaMask to connect with <strong>Identity</strong> — your decentralized key vault.</p>
              <a href="https://metamask.io/download/" target="_blank" rel="noopener" class="btn btn-sm btn-warning mt-2">
                <i class="fa-solid fa-download me-1"></i> Install MetaMask
              </a>
            `,
            showConfirmButton: false,
            showCancelButton: true,
            cancelButtonText: 'Close',
            customClass: { cancelButton: 'btn btn-sm btn-outline-secondary' }
          });
        }
        return false;
      }

      try {
        const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
        if (accounts && accounts.length > 0) {
          this.setUserAddress(accounts[0], 'user');
          this.showToast('success', 'Wallet Connected', `${accounts[0].substring(0, 8)}... connected`);
          setTimeout(() => location.reload(), 650);
          return true;
        }
      } catch (err) {
        if (err && err.code === 4001) {
          this.showToast('warning', 'Rejected', 'MetaMask connection request was rejected.');
        } else {
          this.showToast('error', 'Connection Error', (err && err.message) || 'Could not connect to MetaMask');
        }
        return false;
      }
    },

    disconnectWallet: function () {
      this.currentAddress = '';
      localStorage.removeItem('identity_active_account');
      this.updateNavbarUI();
      this.showToast('info', 'Disconnected', 'Wallet disconnected from Identity.');
      setTimeout(() => location.reload(), 650);
    },

    copyAddress: function () {
      if (!this.currentAddress) {
        this.showToast('warning', 'No Wallet', 'Connect MetaMask first.');
        return;
      }
      navigator.clipboard.writeText(this.currentAddress);
      this.showToast('success', 'Copied!', 'Wallet address copied to clipboard.');
    },

    updateNavbarUI: function () {
      const addrEl = document.getElementById('nav-user-address');
      const badgeEl = document.getElementById('nav-account-badge');
      const fullAddrEl = document.getElementById('dropdown-full-address');
      const connectBtn = document.getElementById('nav-connect-metamask-btn');
      const accountDropdown = document.getElementById('nav-account-dropdown');

      if (!this.currentAddress) {
        if (connectBtn) connectBtn.style.display = 'inline-flex';
        if (accountDropdown) accountDropdown.style.display = 'none';
        return;
      }

      if (connectBtn) connectBtn.style.display = 'none';
      if (accountDropdown) accountDropdown.style.display = 'inline-flex';

      if (addrEl) {
        const short = this.currentAddress.substring(0, 6) + '...' + this.currentAddress.substring(this.currentAddress.length - 4);
        addrEl.innerText = short;
        addrEl.title = this.currentAddress;
      }
      if (fullAddrEl) fullAddrEl.innerText = this.currentAddress;

      if (badgeEl) {
        if (this.currentRole === 'institution') {
          badgeEl.className = 'badge bg-purple-subtle text-purple border border-purple-subtle px-2 py-1';
          badgeEl.innerHTML = '<i class="fa-solid fa-building-columns me-1"></i> Verifier';
        } else {
          badgeEl.className = 'badge bg-primary-subtle text-primary border border-primary-subtle px-2 py-1';
          badgeEl.innerHTML = '<i class="fa-solid fa-user-shield me-1"></i> Citizen';
        }
      }
    },

    attachEventListeners: function () {
      if (this.isMetaMaskAvailable && window.ethereum.on) {
        window.ethereum.on('accountsChanged', (accounts) => {
          if (accounts && accounts.length > 0) {
            this.setUserAddress(accounts[0]);
            location.reload();
          } else {
            this.disconnectWallet();
          }
        });
        window.ethereum.on('chainChanged', () => location.reload());
      }
    },

    // ──────────────────────────────────────────────
    // OTP EMAIL VERIFICATION
    // ──────────────────────────────────────────────
    sendEmailOtp: async function (email) {
      if (!email || !email.includes('@')) throw new Error('Please enter a valid email address.');
      const res = await fetch('/api/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Failed to send OTP.');
      return data;
    },

    verifyEmailOtp: async function (email, otp) {
      if (!email || !otp) throw new Error('Email and OTP are required.');
      const res = await fetch('/api/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, otp })
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'OTP verification failed.');
      return data;
    },

    // ──────────────────────────────────────────────
    // USER PROFILE & VAULT ACTIONS
    // ──────────────────────────────────────────────
    AddUser: async function (fullName, email, mobile, emailVerified = true) {
      if (!this.currentAddress) throw new Error('Please connect your MetaMask wallet first.');
      if (!fullName) throw new Error('Full Legal Name is required.');

      const res = await fetch('/api/user/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          UserAddress: this.currentAddress,
          FullName: fullName,
          EmailID: email,
          MobileNo: mobile,
          emailVerified: !!emailVerified
        })
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Failed to register identity.');
      return data;
    },

    addVaultDocument: async function (docType, docNumber, docName, docDob, docAddress, file) {
      if (!this.currentAddress) throw new Error('Please connect your MetaMask wallet first.');
      if (!docType || !docNumber) throw new Error('Document Type and Number are required.');

      let uploadResult = { hash: '', url: '' };
      if (file) uploadResult = await this.uploadDocumentFile(file);

      const res = await fetch('/api/vault/add-doc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          UserAddress: this.currentAddress,
          docType, docNumber, docName, docDob, docAddress,
          docHash: uploadResult.hash,
          docUrl: uploadResult.url
        })
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Failed to store document proof.');
      return data;
    },

    deleteVaultDocument: async function (index) {
      if (!this.currentAddress) throw new Error('Please connect your MetaMask wallet first.');
      const res = await fetch('/api/vault/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          UserAddress: this.currentAddress,
          index
        })
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Failed to remove document.');
      return data;
    },

    AddUserDL: async function (dlNo, fullName, dob, address, dlHash, docUrl) {
      if (!this.currentAddress) throw new Error('Please connect your MetaMask wallet first.');
      if (!dlNo) throw new Error('Driving Licence number is required.');

      const res = await fetch('/api/user/add-dl', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          UserAddress: this.currentAddress,
          DL_No: dlNo, DL_Name: fullName, DL_DOB: dob,
          DL_Hash: dlHash, DL_Address: address, docUrl: docUrl || ''
        })
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Failed to record Driving Licence.');
      return data.txHash;
    },

    AddDLRequest: async function (targetUserAddress, requestedBy, fields) {
      if (!targetUserAddress || !requestedBy) throw new Error('Target address and Institution name are required.');
      const res = await fetch('/api/request/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          UserAddress: targetUserAddress,
          SenderAddress: this.currentAddress || '0x0000000000000000000000000000000000000000',
          RequestedBy: requestedBy,
          DL_No:      fields.dlNo      ? 1 : 0,
          DL_Name:    fields.dlName    ? 1 : 0,
          DL_DOB:     fields.dlDob     ? 1 : 0,
          DL_Hash:    fields.dlHash    ? 1 : 0,
          DL_Address: fields.dlAddress ? 1 : 0,
          DL_OverAll_Status: 1
        })
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Failed to submit KYC request.');
      return data.txHash;
    },

    UpdateRequestStatus: async function (targetUserAddress, requestIndex, fields, overallStatus) {
      const res = await fetch('/api/request/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          UserAddress: targetUserAddress || this.currentAddress,
          RequestIndex: requestIndex,
          DL_No: fields.dlNo, DL_Name: fields.dlName,
          DL_DOB: fields.dlDob, DL_Hash: fields.dlHash,
          DL_Address: fields.dlAddress, DL_OverAll_Status: overallStatus
        })
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Failed to update access status.');
      return data.txHash;
    },

    uploadDocumentFile: async function (file) {
      if (!file) {
        return { hash: '0x' + Array(64).fill(0).map(() => Math.floor(Math.random() * 16).toString(16)).join(''), url: '' };
      }
      const formData = new FormData();
      formData.append('docFile', file);
      const res = await fetch('/api/upload-dl-doc', { method: 'POST', body: formData });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Failed to upload document.');
      return data;
    },

    computeFileSha256: async function (file) {
      const buffer = await file.arrayBuffer();
      const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return '0x' + hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    },

    getUserData: async function (address) {
      const addr = address || this.currentAddress;
      if (!addr) return { user: null, dl: null, vault: [] };
      const res = await fetch(`/api/user/data/${addr}`);
      return await res.json();
    },

    getVaultDocuments: async function (address) {
      const addr = address || this.currentAddress;
      if (!addr) return [];
      const res = await fetch(`/api/vault/${addr}`);
      return await res.json();
    },

    getUserRequests: async function (address) {
      const addr = address || this.currentAddress;
      if (!addr) return [];
      const res = await fetch(`/api/requests/${addr}`);
      return await res.json();
    },

    getAllUsers: async function () {
      const res = await fetch('/api/users');
      return await res.json();
    },

    resetAllData: async function () {
      const result = await Swal.fire({
        icon: 'warning',
        title: 'Reset All Data?',
        html: '<p class="text-muted small">This will purge all stored identities, documents and transactions from the local ledger. This cannot be undone.</p>',
        showCancelButton: true,
        confirmButtonText: '<i class="fa-solid fa-trash-can me-1"></i> Yes, Reset',
        cancelButtonText: 'Cancel',
        confirmButtonColor: '#dc2626'
      });
      if (!result.isConfirmed) return;
      const res = await fetch('/api/reset-data', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        this.showToast('success', 'Reset Complete', 'Ledger has been purged.');
        setTimeout(() => location.reload(), 650);
      }
    },

    // ──────────────────────────────────────────────
    // UI HELPERS
    // ──────────────────────────────────────────────
    showToast: function (icon, title, message) {
      if (window.Swal) {
        Swal.fire({
          icon: icon,
          title: title,
          text: message,
          toast: true,
          position: 'top-end',
          showConfirmButton: false,
          timer: 3200,
          timerProgressBar: true,
          didOpen: (toast) => {
            toast.addEventListener('mouseenter', Swal.stopTimer);
            toast.addEventListener('mouseleave', Swal.resumeTimer);
          }
        });
      }
    },

    showTxModal: function (txHash, title, desc, redirectUrl) {
      if (window.Swal) {
        Swal.fire({
          icon: 'success',
          title: title || 'Block Validated!',
          html: `
            <div class="text-start mt-3">
              <p class="text-muted small mb-2">${desc || 'Smart contract state change recorded immutably.'}</p>
              <div class="p-3 rounded-3 border font-monospace small text-break" style="background:var(--bg-subtle);color:var(--text-main);">
                <strong style="color:var(--text-muted);font-size:0.72rem;">CRYPTOGRAPHIC TX HASH</strong><br>
                <span style="color:var(--primary);">${txHash}</span>
              </div>
              <div class="mt-2 small" style="color:var(--text-muted);">
                <i class="fa-solid fa-cube text-primary me-1"></i>
                Block #${1048300 + Math.floor(Math.random() * 100)} &bull; State: <span class="text-success fw-bold">Immutable</span>
              </div>
            </div>
          `,
          confirmButtonText: redirectUrl ? '<i class="fa-solid fa-arrow-right me-1"></i> Continue' : 'Close',
          confirmButtonColor: '#2655d4',
          customClass: { popup: 'rounded-4' }
        }).then(() => {
          if (redirectUrl) location.href = redirectUrl;
        });
      } else if (redirectUrl) {
        location.href = redirectUrl;
      }
    }
  };

  window.IdentityCore = IdentityCore;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => IdentityCore.init());
  } else {
    IdentityCore.init();
  }
})(window);
