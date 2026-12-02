
CREATE DATABASE IF NOT EXISTS clinic_management
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE clinic_management;

-- 1. Accounts for patients, doctors and admins.
-- Store bcrypt hashes generated in Node.js, NEVER plaintext passwords.
CREATE TABLE Users (
    user_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('patient', 'doctor', 'admin') NOT NULL DEFAULT 'patient',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE = InnoDB;

-- 2. Specialties such as Dentistry and Ophthalmology.
CREATE TABLE Specialties (
    specialty_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    specialty_name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT
) ENGINE = InnoDB;

-- 3. Additional information for registered patients.
CREATE TABLE Patients (
    patient_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNSIGNED NOT NULL UNIQUE,
    date_of_birth DATE,
    gender VARCHAR(20),
    phone VARCHAR(20),
    address VARCHAR(255),
    blood_type VARCHAR(5),
    emergency_contact_name VARCHAR(100),
    emergency_contact_phone VARCHAR(20),
    emergency_contact_relationship VARCHAR(50),
    CONSTRAINT fk_patients_user
        FOREIGN KEY (user_id) REFERENCES Users(user_id)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE = InnoDB;

-- 4. One doctor belongs to ONE specialty.
CREATE TABLE Doctors (
    doctor_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNSIGNED NOT NULL UNIQUE,
    specialty_id INT UNSIGNED NOT NULL,
    phone VARCHAR(20),
    license_number VARCHAR(100) NOT NULL UNIQUE,
    qualification VARCHAR(150),
    years_experience INT UNSIGNED NOT NULL DEFAULT 0,
    consultation_fee DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    office_number VARCHAR(20),
    bio TEXT,
    CONSTRAINT fk_doctors_user
        FOREIGN KEY (user_id) REFERENCES Users(user_id)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_doctors_specialty
        FOREIGN KEY (specialty_id) REFERENCES Specialties(specialty_id)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT chk_doctors_fee CHECK (consultation_fee >= 0)
) ENGINE = InnoDB;

-- 5. Repeating weekly working hours (for example Monday, 09:00-12:00).
CREATE TABLE Doctor_Availability (
    availability_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    doctor_id INT UNSIGNED NOT NULL,
    day_of_week ENUM('Monday', 'Tuesday', 'Wednesday', 'Thursday',
                     'Friday', 'Saturday', 'Sunday') NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    CONSTRAINT fk_availability_doctor
        FOREIGN KEY (doctor_id) REFERENCES Doctors(doctor_id)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT uq_doctor_availability
        UNIQUE (doctor_id, day_of_week, start_time, end_time),
    CONSTRAINT chk_availability_times CHECK (end_time > start_time)
) ENGINE = InnoDB;

-- 6. A booking links exactly one patient and one doctor.
CREATE TABLE Appointments (
    appointment_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    patient_id INT UNSIGNED NOT NULL,
    doctor_id INT UNSIGNED NOT NULL,
    start_time DATETIME NOT NULL,
    end_time DATETIME NOT NULL,
    status ENUM('pending', 'confirmed', 'rejected', 'cancelled', 'completed')
        NOT NULL DEFAULT 'pending',
    reason TEXT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_appointments_patient
        FOREIGN KEY (patient_id) REFERENCES Patients(patient_id)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_appointments_doctor
        FOREIGN KEY (doctor_id) REFERENCES Doctors(doctor_id)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT chk_appointments_times CHECK (end_time > start_time),
    INDEX idx_patient_appointments (patient_id, start_time, end_time),
    INDEX idx_doctor_appointments (doctor_id, start_time, end_time)
) ENGINE = InnoDB;

-- 7. At most one consultation record per appointment.
CREATE TABLE Medical_Records (
    record_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    appointment_id INT UNSIGNED NOT NULL UNIQUE,
    diagnosis TEXT,
    treatment TEXT,
    notes TEXT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_records_appointment
        FOREIGN KEY (appointment_id) REFERENCES Appointments(appointment_id)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE = InnoDB;

-- Initial specialties (editable later in the admin dashboard).
INSERT INTO Specialties (specialty_name, description) VALUES
('Dentistry', 'Teeth and oral health'),
('Ophthalmology', 'Eyes and vision'),
('Cardiology', 'Heart and blood vessels'),
('Dermatology', 'Skin, hair and nails'),
('Pediatrics', 'Children and adolescents'),
('Orthopedics', 'Bones, joints and muscles'),
('Neurology', 'Brain and nervous system'),
('General Medicine', 'General primary healthcare');

-- Confirm that all 7 tables were created.
SHOW TABLES;
