// js/app.js

/**
 * Main application coordinator handling view switching, 
 * session state management, and initialization.
 */

const AppState = {
    currentUser: null,
    currentRole: null,
    currentSite: null
};

document.addEventListener('DOMContentLoaded', () => {
    initializeApp();
});

function initializeApp() {
    setupEventListeners();
    checkExistingSession();
}

function setupEventListeners() {
    const loginForm = document.getElementById('login-form');
    const logoutBtn = document.getElementById('logout-btn');

    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }

    if (logoutBtn) {
        logoutBtn.addEventListener('click', handleLogout);
    }
}

function handleLogin(e) {
    e.preventDefault();
    const usernameInput = document.getElementById('username').value.trim().toLowerCase();
    const passwordInput = document.getElementById('password').value.trim();

    // Simple role dispatcher based on credentials
    let role = '';
    let displayName = '';

    if (usernameInput === 'boss' && passwordInput === 'admin123') {
        role = 'Boss';
        displayName = 'Managing Director / Boss';
    } else if (usernameInput.startsWith('foreman') && passwordInput === 'site123') {
        role = 'Foreman';
        displayName = `Site Foreman (${usernameInput})`
    } else if (usernameInput.startsWith('she') && passwordInput === 'site123') {
        role = 'SHE';
        displayName = `SHE Officer (${usernameInput})`;
    } else if (usernameInput.startsWith('storeman') && passwordInput === 'site123') {
        role = 'Storeman';
        displayName = `Storeman (${usernameInput})`;
    } else {
        alert('Invalid username or password. Please check demo logins.');
        return;
    }

    AppState.currentUser = usernameInput;
    AppState.currentRole = role;

    // Save session in localStorage
    localStorage.setItem('ot_session', JSON.stringify({
        user: usernameInput,
        role: role
    }));

    transitionView(role);
}

function checkExistingSession() {
    const savedSession = localStorage.getItem('ot_session');
    if (savedSession) {
        try {
            const session = JSON.parse(savedSession);
            AppState.currentUser = session.user;
            AppState.currentRole = session.role;
            transitionView(session.role);
        } catch (err) {
            console.error('Error parsing session data', err);
            localStorage.removeItem('ot_session');
        }
    }
}

function transitionView(role) {
    const loginView = document.getElementById('login-view');
    const staffView = document.getElementById('staff-view');
    const bossView = document.getElementById('boss-view');
    const appHeader = document.getElementById('app-header');
    const userDisplayRole = document.getElementById('user-display-role');

    // Hide all views first
    loginView.classList.add('hidden');
    staffView.classList.add('hidden');
    bossView.classList.add('hidden');

    // Show header info
    appHeader.classList.remove('hidden');
    userDisplayRole.textContent = role;

    if (role === 'Boss') {
        bossView.classList.remove('hidden');
        if (typeof initBossDashboard === 'function') {
            initBossDashboard();
        }
    } else {
        staffView.classList.remove('hidden');
        if (typeof initStaffForm === 'function') {
            initStaffForm(role);
        }
    }
}

function handleLogout() {
    localStorage.removeItem('ot_session');
    AppState.currentUser = null;
    AppState.currentRole = null;

    const loginView = document.getElementById('login-view');
    const staffView = document.getElementById('staff-view');
    const bossView = document.getElementById('boss-view');
    const appHeader = document.getElementById('app-header');
    const loginForm = document.getElementById('login-form');

    if (loginForm) loginForm.reset();

    staffView.classList.add('hidden');
    bossView.classList.add('hidden');
    appHeader.classList.add('hidden');
    loginView.classList.remove('hidden');
}