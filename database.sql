CREATE DATABASE gndec_parking;

USE gndec_parking;

-- Users table (Students/Faculty)
CREATE TABLE users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    phone VARCHAR(15),
    vehicle_number VARCHAR(20) UNIQUE,
    user_type ENUM('student', 'faculty', 'staff') DEFAULT 'student',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Parking slots table
CREATE TABLE parking_slots (
    id INT AUTO_INCREMENT PRIMARY KEY,
    slot_number VARCHAR(10) UNIQUE NOT NULL,
    location VARCHAR(50),
    slot_type ENUM('car', 'bike', 'bicycle') DEFAULT 'car',
    status ENUM('available', 'occupied', 'maintenance') DEFAULT 'available',
    price_per_hour DECIMAL(10,2) DEFAULT 20.00
);

-- Bookings table
CREATE TABLE bookings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT,
    slot_id INT,
    vehicle_number VARCHAR(20),
    booking_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    exit_time TIMESTAMP NULL,
    duration INT DEFAULT 0,
    amount DECIMAL(10,2) DEFAULT 0.00,
    status ENUM('active', 'completed', 'cancelled') DEFAULT 'active',
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (slot_id) REFERENCES parking_slots(id)
);

-- Insert sample parking slots
INSERT INTO parking_slots (slot_number, location, slot_type) VALUES
('A01', 'Main Gate Area', 'car'),
('A02', 'Main Gate Area', 'car'),
('A03', 'Main Gate Area', 'car'),
('B01', 'Academic Block', 'bike'),
('B02', 'Academic Block', 'bike'),
('B03', 'Academic Block', 'bike'),
('B04', 'Academic Block', 'bike'),
('C01', 'Hostel Area', 'car'),
('C02', 'Hostel Area', 'car'),
('D01', 'Library', 'bicycle'),
('D02', 'Library', 'bicycle');

-- Insert sample user
INSERT INTO users (username, password, full_name, email, phone, vehicle_number, user_type) 
VALUES ('john_doe', 'password123', 'John Doe', 'john@gndec.ac.in', '9876543210', 'PB10AB1234', 'student');