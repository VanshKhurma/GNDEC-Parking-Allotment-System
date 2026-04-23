const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const jwt = require('jsonwebtoken');
const QRCode = require('qrcode');
const sqlite3 = require('sqlite3').verbose();
const crypto = require('crypto');
const { exec } = require('child_process');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;
const SECRET_KEY = 'gndec_parking_secret_key_2024';

function openBrowser(url) {
    let command;
    switch (process.platform) {
        case 'darwin': command = `open "${url}"`; break;
        case 'win32': command = `start "${url}"`; break;
        default: command = `xdg-open "${url}"`; break;
    }
    exec(command, (err) => { if (err) console.log('⚠️ Could not open browser'); });
}

function killPort(port) {
    return new Promise((resolve) => {
        console.log(`🔄 Checking port ${port}...`);
        if (process.platform === 'win32') {
            exec(`netstat -ano | findstr :${port}`, (error, stdout) => {
                if (stdout) {
                    const lines = stdout.split('\n');
                    for (const line of lines) {
                        const match = line.match(/\s+(\d+)\s*$/);
                        if (match) exec(`taskkill /F /PID ${match[1]}`, () => {});
                    }
                }
                setTimeout(resolve, 1000);
            });
        } else {
            exec(`lsof -ti:${port} | xargs kill -9 2>/dev/null`, () => setTimeout(resolve, 1000));
        }
    });
}

app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static('.'));

// Fresh database
if (fs.existsSync('./gndec_parking.db')) {
    fs.unlinkSync('./gndec_parking.db');
    console.log('📁 Old database deleted');
}

const db = new sqlite3.Database('./gndec_parking.db');

db.serialize(() => {
    db.run(`CREATE TABLE users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        full_name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        phone TEXT,
        roll_number TEXT UNIQUE,
        vehicle_number TEXT UNIQUE NOT NULL,
        vehicle_type TEXT DEFAULT 'car',
        qr_code TEXT UNIQUE,
        user_type TEXT DEFAULT 'student',
        department TEXT,
        is_verified INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    db.run(`CREATE TABLE parking_slots (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        slot_number TEXT UNIQUE NOT NULL,
        location TEXT,
        slot_type TEXT DEFAULT 'car',
        status TEXT DEFAULT 'available',
        is_active INTEGER DEFAULT 1
    )`);

    db.run(`CREATE TABLE parking_records (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        slot_id INTEGER,
        vehicle_number TEXT,
        entry_time DATETIME DEFAULT CURRENT_TIMESTAMP,
        exit_time DATETIME,
        duration_minutes INTEGER DEFAULT 0,
        status TEXT DEFAULT 'parked'
    )`);

    const slots = [
        ['C-101', 'Main Gate Area', 'car'], ['C-102', 'Main Gate Area', 'car'],
        ['C-103', 'Main Gate Area', 'car'], ['C-104', 'Main Gate Area', 'car'],
        ['C-105', 'Main Gate Area', 'car'], ['C-201', 'Academic Block', 'car'],
        ['C-202', 'Academic Block', 'car'], ['C-203', 'Academic Block', 'car'],
        ['C-204', 'Academic Block', 'car'], ['C-301', 'Hostel Area', 'car'],
        ['C-302', 'Hostel Area', 'car'], ['C-303', 'Hostel Area', 'car'],
        ['C-401', 'Admin Block', 'car'], ['C-402', 'Admin Block', 'car'],
        ['C-403', 'Library Area', 'car'],
        ['B-101', 'Main Gate Area', 'bike'], ['B-102', 'Main Gate Area', 'bike'],
        ['B-103', 'Main Gate Area', 'bike'], ['B-104', 'Main Gate Area', 'bike'],
        ['B-105', 'Main Gate Area', 'bike'], ['B-201', 'Academic Block', 'bike'],
        ['B-202', 'Academic Block', 'bike'], ['B-203', 'Academic Block', 'bike'],
        ['B-204', 'Academic Block', 'bike'], ['B-205', 'Academic Block', 'bike'],
        ['B-301', 'Hostel Area', 'bike'], ['B-302', 'Hostel Area', 'bike'],
        ['B-303', 'Hostel Area', 'bike'], ['B-304', 'Hostel Area', 'bike'],
        ['B-305', 'Hostel Area', 'bike'], ['B-401', 'Admin Block', 'bike'],
        ['B-402', 'Admin Block', 'bike'], ['B-403', 'Library Area', 'bike'],
        ['B-404', 'Library Area', 'bike'], ['B-405', 'Sports Complex', 'bike'],
        ['Y-101', 'Academic Block', 'bicycle'], ['Y-102', 'Academic Block', 'bicycle'],
        ['Y-103', 'Academic Block', 'bicycle'], ['Y-104', 'Academic Block', 'bicycle'],
        ['Y-105', 'Academic Block', 'bicycle'], ['Y-201', 'Hostel Area', 'bicycle'],
        ['Y-202', 'Hostel Area', 'bicycle'], ['Y-203', 'Hostel Area', 'bicycle'],
        ['Y-204', 'Library', 'bicycle'], ['Y-205', 'Sports Complex', 'bicycle']
    ];
    
    const stmt = db.prepare("INSERT INTO parking_slots (slot_number, location, slot_type, status) VALUES (?, ?, ?, 'available')");
    slots.forEach(s => stmt.run(s));
    stmt.finalize();

    const users = [
        ['2020cs101', 'student123', 'Arjun Singh', 'arjun@gndec.ac.in', '9876543210', '2001331', 'PB10AB1234', 'car', 'GNDEC|PB10AB1234|2020cs101|student|a1b2c3d4', 'student', 'CSE'],
        ['2021me045', 'student123', 'Priya Sharma', 'priya@gndec.ac.in', '9876543211', '2101045', 'PB10CD5678', 'bike', 'GNDEC|PB10CD5678|2021me045|student|e5f6g7h8', 'student', 'Mechanical'],
        ['faculty_cse', 'faculty123', 'Dr. Rajesh Kumar', 'rajesh@gndec.ac.in', '9876543212', 'FAC001', 'PB10EF9012', 'car', 'GNDEC|PB10EF9012|faculty_cse|faculty|i9j0k1l2', 'faculty', 'CSE'],
        ['staff_lib', 'staff123', 'Sunita Verma', 'sunita@gndec.ac.in', '9876543213', 'STF045', 'PB10GH3456', 'bike', 'GNDEC|PB10GH3456|staff_lib|staff|m3n4o5p6', 'staff', 'Library']
    ];
    
    const userStmt = db.prepare("INSERT INTO users (username, password, full_name, email, phone, roll_number, vehicle_number, vehicle_type, qr_code, user_type, department) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
    users.forEach(u => userStmt.run(u));
    userStmt.finalize();
    
    console.log('✅ Database ready with 45 slots and 4 users');
});

function formatDuration(minutes) {
    if (!minutes) return '0 minutes';
    if (minutes < 60) return `${minutes} minutes`;
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours}h ${mins}m`;
}

// Login
app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    db.get("SELECT * FROM users WHERE (username = ? OR roll_number = ?) AND password = ?", 
        [username, username, password], (err, user) => {
        if (err || !user) return res.status(401).json({ success: false, message: 'Invalid credentials' });
        const token = jwt.sign({ id: user.id, username: user.username, type: user.user_type }, SECRET_KEY, { expiresIn: '24h' });
        res.json({ success: true, token, user: {
            id: user.id, username: user.username, full_name: user.full_name, email: user.email,
            vehicle_number: user.vehicle_number, vehicle_type: user.vehicle_type, user_type: user.user_type, qr_code: user.qr_code
        }});
    });
});

// Register
app.post('/api/register', (req, res) => {
    const { username, password, full_name, email, phone, roll_number, vehicle_number, vehicle_type, user_type, department } = req.body;
    const qrCodeData = `GNDEC|${vehicle_number}|${username}|${user_type}|${crypto.randomBytes(8).toString('hex')}`;
    
    db.run(`INSERT INTO users (username, password, full_name, email, phone, roll_number, vehicle_number, vehicle_type, qr_code, user_type, department) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [username, password, full_name, email, phone, roll_number, vehicle_number, vehicle_type, qrCodeData, user_type, department],
        async function(err) {
            if (err) return res.status(400).json({ error: 'Registration failed - duplicate entry' });
            try {
                const qrImage = await QRCode.toDataURL(qrCodeData);
                res.json({ success: true, message: 'Registration successful!', userId: this.lastID, qrCode: qrCodeData, qrImage });
            } catch (e) {
                res.json({ success: true, message: 'Registration successful!', userId: this.lastID, qrCode: qrCodeData });
            }
        });
});

// Generate QR
app.get('/api/generate-qr/:userId', async (req, res) => {
    db.get('SELECT qr_code, vehicle_number FROM users WHERE id = ?', [req.params.userId], async (err, user) => {
        if (err || !user) return res.status(404).json({ error: 'User not found' });
        try {
            const qrImage = await QRCode.toDataURL(user.qr_code);
            res.json({ qrImage, qrCode: user.qr_code, vehicle_number: user.vehicle_number });
        } catch (e) {
            res.status(500).json({ error: e.message });
        }
    });
});

// Entry
app.post('/api/verify-qr-entry', (req, res) => {
    const { qrData } = req.body;
    const parts = qrData.split('|');
    if (parts.length < 4 || parts[0] !== 'GNDEC') return res.json({ success: false, message: 'Invalid QR Code' });
    
    const vehicleNumber = parts[1];
    db.get('SELECT * FROM users WHERE vehicle_number = ?', [vehicleNumber], (err, user) => {
        if (err || !user) return res.json({ success: false, message: 'Vehicle not registered' });
        db.get('SELECT * FROM parking_records WHERE vehicle_number = ? AND status = ?', [vehicleNumber, 'parked'], (err, active) => {
            if (active) return res.json({ success: false, message: 'Vehicle already parked' });
            db.get('SELECT * FROM parking_slots WHERE slot_type = ? AND status = ? LIMIT 1', [user.vehicle_type, 'available'], (err, slot) => {
                if (!slot) return res.json({ success: false, message: `No available ${user.vehicle_type} slots` });
                const entryTime = new Date().toISOString();
                db.run('UPDATE parking_slots SET status = ? WHERE id = ?', ['occupied', slot.id]);
                db.run('INSERT INTO parking_records (user_id, slot_id, vehicle_number, entry_time, status) VALUES (?, ?, ?, ?, ?)',
                    [user.id, slot.id, vehicleNumber, entryTime, 'parked'], function() {
                        res.json({ success: true, message: '✅ Entry Approved!', user: { name: user.full_name, vehicle_number: user.vehicle_number, vehicle_type: user.vehicle_type }, slot: { number: slot.slot_number, location: slot.location }, entry_time: entryTime });
                    });
            });
        });
    });
});

// Exit - WORKING
app.post('/api/verify-qr-exit', (req, res) => {
    const { qrData } = req.body;
    const parts = qrData.split('|');
    if (parts.length < 4 || parts[0] !== 'GNDEC') return res.json({ success: false, message: 'Invalid QR Code' });
    
    const vehicleNumber = parts[1];
    db.get(`SELECT pr.id as record_id, pr.user_id, pr.slot_id, pr.entry_time, ps.slot_number, ps.location, u.full_name, u.vehicle_type
            FROM parking_records pr
            JOIN parking_slots ps ON pr.slot_id = ps.id
            JOIN users u ON pr.user_id = u.id
            WHERE pr.vehicle_number = ? AND pr.status = 'parked'`, [vehicleNumber], (err, record) => {
        if (err || !record) return res.json({ success: false, message: 'No active parking record' });
        
        const exitTime = new Date();
        const entryTime = new Date(record.entry_time);
        const durationMinutes = Math.ceil((exitTime - entryTime) / (1000 * 60));
        
        db.run(`UPDATE parking_records SET exit_time = ?, duration_minutes = ?, status = ? WHERE id = ?`,
            [exitTime.toISOString(), durationMinutes, 'exited', record.record_id]);
        db.run('UPDATE parking_slots SET status = ? WHERE id = ?', ['available', record.slot_id]);
        
        res.json({ success: true, message: '✅ Exit Approved!', user: { name: record.full_name, vehicle_number: vehicleNumber, vehicle_type: record.vehicle_type }, parking_details: { slot_number: record.slot_number, location: record.location, duration_minutes: durationMinutes, duration_display: formatDuration(durationMinutes) } });
    });
});

app.get('/api/slots/available', (req, res) => {
    const type = req.query.type;
    const query = type ? 'SELECT * FROM parking_slots WHERE status = ? AND slot_type = ?' : 'SELECT * FROM parking_slots WHERE status = ?';
    const params = type ? ['available', type] : ['available'];
    db.all(query, params, (err, slots) => res.json(slots || []));
});

app.get('/api/slots', (req, res) => {
    db.all(`SELECT slot_type, COUNT(*) as total, SUM(CASE WHEN status='available' THEN 1 ELSE 0 END) as available, SUM(CASE WHEN status='occupied' THEN 1 ELSE 0 END) as occupied FROM parking_slots GROUP BY slot_type`, (err, summary) => {
        db.all('SELECT * FROM parking_slots ORDER BY slot_number', (err, slots) => res.json({ summary: summary || [], slots: slots || [] }));
    });
});

app.get('/api/parking/current', (req, res) => {
    db.all(`SELECT pr.*, u.full_name, u.vehicle_type, ps.slot_number, ps.location, ROUND((JULIANDAY('now') - JULIANDAY(pr.entry_time)) * 24 * 60) as minutes_parked
            FROM parking_records pr JOIN users u ON pr.user_id = u.id JOIN parking_slots ps ON pr.slot_id = ps.id WHERE pr.status = 'parked'`, (err, parked) => res.json(parked || []));
});

app.get('/api/parking/history/:userId', (req, res) => {
    db.all(`SELECT pr.*, ps.slot_number, ps.location FROM parking_records pr JOIN parking_slots ps ON pr.slot_id = ps.id WHERE pr.user_id = ? ORDER BY pr.entry_time DESC LIMIT 50`, [req.params.userId], (err, records) => res.json(records || []));
});

app.get('/api/admin/stats', (req, res) => {
    db.get(`SELECT COUNT(*) as total, SUM(CASE WHEN status='available' THEN 1 ELSE 0 END) as available, SUM(CASE WHEN status='occupied' THEN 1 ELSE 0 END) as occupied FROM parking_slots`, (err, slots) => {
        db.get('SELECT COUNT(*) as parked FROM parking_records WHERE status = ?', ['parked'], (err, parked) => {
            res.json({ slots: slots || { total: 45, available: 45, occupied: 0 }, currently_parked: parked?.parked || 0, today: { total_vehicles_parked: 0 } });
        });
    });
});

app.get('/api/admin/records', (req, res) => {
    db.all(`SELECT pr.*, u.full_name, ps.slot_number FROM parking_records pr JOIN users u ON pr.user_id = u.id JOIN parking_slots ps ON pr.slot_id = ps.id ORDER BY pr.entry_time DESC LIMIT 100`, (err, records) => res.json(records || []));
});

killPort(PORT).then(() => {
    app.listen(PORT, () => {
        const url = `http://localhost:${PORT}`;
        console.log('');
        console.log('═══════════════════════════════════════════════');
        console.log('🚗 GNDEC PARKING SYSTEM');
        console.log('═══════════════════════════════════════════════');
        console.log(`✅ Server: ${url}`);
        console.log(`📍 Scanner: ${url}/scanner.html`);
        console.log(`📍 Admin: ${url}/admin.html`);
        console.log('═══════════════════════════════════════════════');
        console.log('🔑 Login: 2020cs101 / student123');
        console.log('📱 QR: GNDEC|PB10AB1234|2020cs101|student|a1b2c3d4');
        console.log('═══════════════════════════════════════════════');
        setTimeout(() => openBrowser(`${url}/index.html`), 1000);
    });
});