const API_URL = 'http://localhost:3000/api';

window.onload = function() {
    loadAll();
    setInterval(loadAll, 10000);
};

async function loadAll() {
    try {
        const statsRes = await fetch(API_URL + '/admin/stats');
        const stats = await statsRes.json();
        document.getElementById('totalSlots').textContent = stats.slots?.total || 45;
        document.getElementById('availableSlots').textContent = stats.slots?.available || 0;
        document.getElementById('occupiedSlots').textContent = stats.slots?.occupied || 0;
        document.getElementById('parkedNow').textContent = stats.currently_parked || 0;
        
        const parkedRes = await fetch(API_URL + '/parking/current');
        const parked = await parkedRes.json();
        const parkedBody = document.getElementById('parkedBody');
        if (parked.length === 0) {
            parkedBody.innerHTML = '<tr><td colspan="6" style="text-align:center;">No vehicles parked</td></tr>';
        } else {
            parkedBody.innerHTML = parked.map(p => `
                <tr>
                    <td>${p.full_name}</td>
                    <td>${p.vehicle_number}</td>
                    <td>${p.vehicle_type === 'car' ? '🚗' : p.vehicle_type === 'bike' ? '🏍️' : '🚲'} ${p.vehicle_type}</td>
                    <td><strong>${p.slot_number}</strong></td>
                    <td>${new Date(p.entry_time).toLocaleString()}</td>
                    <td>${p.minutes_parked || 0} min</td>
                </tr>
            `).join('');
        }
        
        const slotsRes = await fetch(API_URL + '/slots');
        const slotsData = await slotsRes.json();
        const slotsBody = document.getElementById('slotsBody');
        slotsBody.innerHTML = slotsData.slots.map(s => `
            <tr>
                <td><strong>${s.slot_number}</strong></td>
                <td>${s.location}</td>
                <td>${s.slot_type === 'car' ? '🚗' : s.slot_type === 'bike' ? '🏍️' : '🚲'} ${s.slot_type}</td>
                <td style="color:${s.status === 'available' ? '#11998e' : '#f5576c'};font-weight:bold;">${s.status.toUpperCase()}</td>
            </tr>
        `).join('');
        
        const recordsRes = await fetch(API_URL + '/admin/records');
        const records = await recordsRes.json();
        const recordsBody = document.getElementById('recordsBody');
        recordsBody.innerHTML = records.slice(0, 10).map(r => `
            <tr>
                <td>${r.full_name}</td>
                <td>${r.vehicle_number}</td>
                <td>${r.slot_number}</td>
                <td>${r.entry_time ? new Date(r.entry_time).toLocaleString() : '-'}</td>
                <td>${r.exit_time ? new Date(r.exit_time).toLocaleString() : '-'}</td>
                <td>${r.duration_minutes ? (r.duration_minutes + ' min') : '-'}</td>
            </tr>
        `).join('');
    } catch (err) {
        console.error('Failed to load admin data:', err);
    }
}