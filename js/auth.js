// js/auth.js

document.addEventListener('DOMContentLoaded', () => {
    const loginForm = document.getElementById('login-form');
    const logoutBtn = document.getElementById('logout-btn');

    const users = {
        'boss': { role: 'Boss', name: 'P. Mdadada (Technical Manager)' },
        'foreman1': { role: 'Foreman', name: 'Site Foreman' },
        'she1': { role: 'SHE Officer', name: 'Safety Officer' },
        'storeman1': { role: 'Storeman', name: 'Store Controller' }
    };

    const activeUser = localStorage.getItem('ot_active_user');
    if (activeUser) {
        showAppView(JSON.parse(activeUser));
    }

    loginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const usernameInput = document.getElementById('username').value.trim();
        const passwordInput = document.getElementById('password').value.trim();

        if (users[usernameInput] && (passwordInput === 'site123' || passwordInput === 'admin123')) {
            const userData = { username: usernameInput, ...users[usernameInput] };
            localStorage.setItem('ot_active_user', JSON.stringify(userData));
            showAppView(userData);
        } else {
            alert('Invalid credentials! Check demo hints below form.');
        }
    });

    logoutBtn.addEventListener('click', () => {
        localStorage.removeItem('ot_active_user');
        location.reload();
    });
});

function showAppView(user) {
    document.getElementById('login-view').classList.add('hidden');
    document.getElementById('app-header').classList.remove('hidden');
    document.getElementById('user-display-role').textContent = `${user.name} (${user.role})`;

    if (user.role === 'Boss') {
        document.getElementById('boss-view').classList.remove('hidden');
        if (typeof initBossDashboard === 'function') initBossDashboard();
    } else {
        document.getElementById('staff-view').classList.remove('hidden');
        if (typeof initStaffForm === 'function') initStaffForm(user.role);
    }
}