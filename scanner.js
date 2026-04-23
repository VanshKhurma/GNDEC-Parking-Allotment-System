const API_URL = 'http://localhost:3000/api';
let html5QrCode;
let currentScanType = 'entry';

window.onload = function() {
    initScanner();
    loadParkingStats();
    
    document.getElementById('scanType').addEventListener('change', (e) => {
        currentScanType = e.target.value;
        document.getElementById('scanTitle').innerHTML = `<i class="fas fa-camera"></i> Scan QR for ${currentScanType === 'entry' ? 'Entry' : 'Exit'}`;
    });
    
    setInterval(loadParkingStats, 10000);
};

function initScanner() {
    html5QrCode = new Html5Qrcode("qr-reader");
    html5QrCode.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 250, height: 250 } },
        (decodedText) => {
            html5QrCode.stop();
            processQR(decodedText);
            setTimeout(initScanner, 5000);
        },
        () => {}
    ).catch(err => console.log('Camera error:', err));
}

function restartScanner() {
    if (html5QrCode) {
        html5QrCode.stop().then(() => initScanner());
    }
}

async function processQR(qrData) {
    const endpoint = currentScanType === 'entry' ? '/verify-qr-entry' : '/verify-qr-exit';
    try {
        const res = await fetch(`${API_URL}${endpoint}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ qrData })
        });
        const result = await res.json();
        displayResult(result);
        loadParkingStats();
    } catch (err) {
        displayResult({ success: false, message: 'System error' });
    }
}

function displayResult(result) {
    const section = document.getElementById('resultSection');
    const card = document.getElementById('resultCard');
    const icon = document.getElementById('resultIcon');
    const title = document.getElementById('resultTitle');
    const details = document.getElementById('resultDetails');

    section.style.display = 'block';
    
    if (result.success) {
        card.className = 'result-card success';
        icon.innerHTML = '<i class="fas fa-check-circle"></i>';
        title.textContent = currentScanType === 'entry' ? 'Entry Approved!' : 'Exit Approved!';
        let html = `<p><strong>${result.user.name}</strong></p>
                   <p>${result.user.vehicle_number} (${result.user.vehicle_type})</p>`;
        if (currentScanType === 'entry' && result.slot) {
            html += `<p style="margin-top:15px;padding:10px;background:rgba(17,153,142,0.1);border-radius:10px;">
                        <strong>Slot: ${result.slot.number}</strong><br>${result.slot.location}</p>`;
        } else if (result.parking_details) {
            html += `<p style="margin-top:15px;"><strong>Duration:</strong> ${result.parking_details.duration_display}</p>`;
        }
        details.innerHTML = html;
    } else {
        card.className = 'result-card error';
        icon.innerHTML = '<i class="fas fa-times-circle"></i>';
        title.textContent = 'Access Denied';
        details.innerHTML = `<p>${result.message}</p>`;
    }
    
    setTimeout(() => section.style.display = 'none', 8000);
}

async function loadParkingStats() {
    try {
        const res = await fetch(`${API_URL}/slots`);
        const data = await res.json();
        const statsHtml = data.summary.map(s => 
            `<div class="stat-badge">${s.slot_type === 'car' ? '🚗' : s.slot_type === 'bike' ? '🏍️' : '🚲'} ${s.available}/${s.total}</div>`
        ).join('');
        document.getElementById('parkingStats').innerHTML = statsHtml;
        
        const parkedRes = await fetch(`${API_URL}/parking/current`);
        const parked = await parkedRes.json();
        const container = document.getElementById('currentParked');
        if (parked.length === 0) {
            container.innerHTML = '<p style="text-align:center;">No vehicles parked</p>';
            return;
        }
        container.innerHTML = parked.slice(0, 5).map(p => `
            <div class="parked-item">
                <div><strong>${p.vehicle_number}</strong> - ${p.full_name}<br><small>${p.slot_number} • ${p.minutes_parked || 0} min</small></div>
                <span>${p.vehicle_type === 'car' ? '🚗' : p.vehicle_type === 'bike' ? '🏍️' : '🚲'}</span>
            </div>
        `).join('');
    } catch (err) {}
}

function verifyManual() {
    const qrData = document.getElementById('manualQR').value;
    if (qrData) processQR(qrData);
}