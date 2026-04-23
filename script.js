const API_URL = 'http://localhost:3000/api';
let currentUser = null;

window.onload = function() {
    checkLoginStatus();
    loadWelcomeStats();
};

function checkLoginStatus() {
    const token = localStorage.getItem('token');
    if (token) {
        currentUser = JSON.parse(localStorage.getItem('user') || '{}');
        showDashboard();
    }
}

async function loadWelcomeStats() {
    try {
        const res = await fetch(`${API_URL}/slots`);
        const data = await res.json();
        if (data.summary) {
            const car = data.summary.find(s => s.slot_type === 'car');
            const bike = data.summary.find(s => s.slot_type === 'bike');
            const bicycle = data.summary.find(s => s.slot_type === 'bicycle');
            if (car) document.getElementById('welcomeCarSlots').textContent = car.total;
            if (bike) document.getElementById('welcomeBikeSlots').textContent = bike.total;
            if (bicycle) document.getElementById('welcomeBicycleSlots').textContent = bicycle.total;
        }
    } catch (err) {}
}

function showLoginModal() { document.getElementById('loginModal').style.display = 'block'; }
function closeModal(id) { document.getElementById(id).style.display = 'none'; }
function showRegister() { closeModal('loginModal'); document.getElementById('registerModal').style.display = 'block'; }
function showLogin() { closeModal('registerModal'); document.getElementById('loginModal').style.display = 'block'; }

document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('loginUsername').value;
    const password = document.getElementById('loginPassword').value;
    
    try {
        const res = await fetch(`${API_URL}/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        const data = await res.json();
        if (data.success) {
            localStorage.setItem('token', data.token);
            localStorage.setItem('user', JSON.stringify(data.user));
            currentUser = data.user;
            closeModal('loginModal');
            showDashboard();
            showToast('Login successful!', 'success');
        } else {
            showToast(data.message || 'Invalid credentials', 'error');
        }
    } catch (err) {
        showToast('Login failed', 'error');
    }
});

document.getElementById('registerForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const userData = {
        username: document.getElementById('regUsername').value,
        password: document.getElementById('regPassword').value,
        full_name: document.getElementById('regFullName').value,
        email: document.getElementById('regEmail').value,
        phone: document.getElementById('regPhone').value,
        roll_number: document.getElementById('regRollNumber').value,
        vehicle_number: document.getElementById('regVehicle').value.toUpperCase(),
        vehicle_type: document.getElementById('regVehicleType').value,
        user_type: document.getElementById('regUserType').value,
        department: document.getElementById('regDepartment').value
    };
    
    try {
        const res = await fetch(`${API_URL}/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(userData)
        });
        const data = await res.json();
        if (data.success) {
            showToast('Registration successful!', 'success');
            closeModal('registerModal');
            if (data.qrImage) {
                document.getElementById('qrImageContainer').innerHTML = `<img src="${data.qrImage}" style="max-width:250px;">`;
                document.getElementById('qrCodeText').textContent = data.qrCode;
                document.getElementById('qrModal').style.display = 'block';
            }
            showLoginModal();
        } else {
            showToast(data.error || 'Registration failed', 'error');
        }
    } catch (err) {
        showToast('Registration failed', 'error');
    }
});

function showDashboard() {
    document.getElementById('welcomeSection').style.display = 'none';
    document.getElementById('dashboard').style.display = 'block';
    document.getElementById('bookingsSection').style.display = 'block';
    document.getElementById('loginBtn').style.display = 'none';
    document.getElementById('logoutBtn').style.display = 'inline-flex';
    document.getElementById('showQRBtn').style.display = 'inline-flex';
    document.getElementById('userDisplay').style.display = 'inline';
    document.getElementById('userName').textContent = currentUser.full_name;
    loadSlots();
    loadBookings();
    loadStatsSummary();
}

async function loadStatsSummary() {
    try {
        const res = await fetch(`${API_URL}/slots`);
        const data = await res.json();
        if (data.summary) {
            const html = data.summary.map(s => 
                `<span class="stat-badge">${s.slot_type === 'car' ? '🚗' : s.slot_type === 'bike' ? '🏍️' : '🚲'} ${s.available}/${s.total}</span>`
            ).join('');
            document.getElementById('statsSummary').innerHTML = html;
        }
    } catch (err) {}
}

async function loadSlots() {
    const filter = document.getElementById('vehicleFilter')?.value || '';
    const url = filter ? `${API_URL}/slots/available?type=${filter}` : `${API_URL}/slots/available`;
    
    try {
        const res = await fetch(url);
        const slots = await res.json();
        const container = document.getElementById('slotsContainer');
        if (!slots || slots.length === 0) {
            container.innerHTML = '<p style="text-align:center;">No slots available</p>';
            return;
        }
        container.innerHTML = slots.map(s => `
            <div class="slot-card ${s.status}">
                <div class="slot-icon">${s.slot_type === 'car' ? '🚗' : s.slot_type === 'bike' ? '🏍️' : '🚲'}</div>
                <div class="slot-number">${s.slot_number}</div>
                <div class="slot-location">${s.location}</div>
                <div class="slot-price">FREE</div>
                <button onclick="bookSlot()" ${s.status !== 'available' ? 'disabled' : ''}>Book Now</button>
            </div>
        `).join('');
    } catch (err) {
        showToast('Failed to load slots', 'error');
    }
}

function bookSlot() {
    showToast('Please use QR scanner at entry gate', 'info');
    window.location.href = 'scanner.html';
}

async function loadBookings() {
    if (!currentUser) return;
    try {
        const res = await fetch(`${API_URL}/parking/history/${currentUser.id}`);
        const bookings = await res.json();
        const container = document.getElementById('bookingsList');
        if (!bookings || bookings.length === 0) {
            container.innerHTML = '<p>No parking history</p>';
            return;
        }
        container.innerHTML = bookings.slice(0, 5).map(b => `
            <div class="booking-card">
                <div>
                    <h4>${b.slot_number} - ${b.location}</h4>
                    <p>Vehicle: ${b.vehicle_number}</p>
                    <p>Entry: ${new Date(b.entry_time).toLocaleString()}</p>
                    ${b.exit_time ? `<p>Exit: ${new Date(b.exit_time).toLocaleString()}</p>` : ''}
                    ${b.duration_minutes ? `<p>Duration: ${formatDuration(b.duration_minutes)}</p>` : ''}
                </div>
                <span class="booking-status ${b.status === 'parked' ? 'status-active' : 'status-completed'}">${b.status}</span>
            </div>
        `).join('');
    } catch (err) {}
}

function formatDuration(minutes) {
    if (!minutes) return '0 min';
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours}h ${mins > 0 ? mins + 'm' : ''}`;
}

function showQRCode() {
    if (!currentUser) return;
    fetch(`${API_URL}/generate-qr/${currentUser.id}`)
        .then(res => res.json())
        .then(data => {
            document.getElementById('qrImageContainer').innerHTML = `<img src="${data.qrImage}" style="max-width:250px;">`;
            document.getElementById('qrCodeText').textContent = data.qrCode;
            document.getElementById('qrModal').style.display = 'block';
        });
}

function printQRCode() {
    window.print();
}

function logout() {
    localStorage.clear();
    location.reload();
}

function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `<i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle'}"></i> ${message}`;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}

window.onclick = function(event) {
    if (event.target.classList.contains('modal')) {
        event.target.style.display = 'none';
    }
};