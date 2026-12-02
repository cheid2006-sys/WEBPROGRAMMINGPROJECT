-- =====================================================================
-- 02_demo_data.sql  -  Demo data for the Clinic Appointment System
-- Run this AFTER 01_clinic_setup.sql, on a freshly created database.
--
-- Every demo account uses the same password:  Password123
-- (stored below as a bcrypt hash, exactly like the Node.js app does)
--
--   Admin    admin@clinic.com
--   Doctors  rami.aoun@clinic.com, nour.fares@clinic.com, ... (see below)
--   Patients sara@example.com, omar@example.com, lina@example.com,
--            karim@example.com, maya@example.com
--
-- Appointment dates are calculated from today's date, so the demo always
-- has some past visits (with medical records) and some upcoming ones.
-- =====================================================================

USE clinic_management;

-- bcrypt hash of "Password123"
SET @pw = '$2b$10$LTn7nfa0ywQwLtxM2FgOtuyeXUI81wvMSaQPvipN/40AzIdXlEGVG';

-- ---------------------------------------------------------------------
-- 1. Users  (1 admin, 8 doctors, 5 patients)
-- ---------------------------------------------------------------------
INSERT INTO Users (user_id, first_name, last_name, email, password_hash, role) VALUES
(1,  'Clinic', 'Admin',    'admin@clinic.com',        @pw, 'admin'),
(2,  'Rami',   'Aoun',     'rami.aoun@clinic.com',    @pw, 'doctor'),
(3,  'Nour',   'Fares',    'nour.fares@clinic.com',   @pw, 'doctor'),
(4,  'Hadi',   'Sleiman',  'hadi.sleiman@clinic.com', @pw, 'doctor'),
(5,  'Rana',   'Azar',     'rana.azar@clinic.com',    @pw, 'doctor'),
(6,  'Joelle', 'Khoury',   'joelle.khoury@clinic.com',@pw, 'doctor'),
(7,  'Fadi',   'Tannous',  'fadi.tannous@clinic.com', @pw, 'doctor'),
(8,  'Ziad',   'Harb',     'ziad.harb@clinic.com',    @pw, 'doctor'),
(9,  'Layla',  'Mrad',     'layla.mrad@clinic.com',   @pw, 'doctor'),
(10, 'Sara',   'Haddad',   'sara@example.com',        @pw, 'patient'),
(11, 'Omar',   'Khalil',   'omar@example.com',        @pw, 'patient'),
(12, 'Lina',   'Mansour',  'lina@example.com',        @pw, 'patient'),
(13, 'Karim',  'Nassar',   'karim@example.com',       @pw, 'patient'),
(14, 'Maya',   'Saleh',    'maya@example.com',        @pw, 'patient');

-- ---------------------------------------------------------------------
-- 2. Doctors  (one per specialty; specialty ids 1-8 come from setup file)
-- ---------------------------------------------------------------------
INSERT INTO Doctors (doctor_id, user_id, specialty_id, phone, license_number,
                     qualification, years_experience, consultation_fee,
                     office_number, bio) VALUES
(1, 2, 1, '+961 70 100 001', 'LIC-DEN-1001', 'DDS, Lebanese University',        8, 40.00, 'A-101',
 'Gentle general dentist focused on prevention, fillings and cleanings.'),
(2, 3, 2, '+961 70 100 002', 'LIC-OPH-1002', 'MD, Ophthalmology Residency',    12, 60.00, 'A-204',
 'Eye exams, glasses and contact lens prescriptions, and cataract follow-up.'),
(3, 4, 3, '+961 70 100 003', 'LIC-CAR-1003', 'MD, FACC Cardiology',            15, 80.00, 'B-110',
 'Heart check-ups, ECG reviews and blood pressure management.'),
(4, 5, 4, '+961 70 100 004', 'LIC-DER-1004', 'MD, Dermatology Board Certified', 6, 50.00, 'B-205',
 'Treats acne, eczema, rashes and other skin, hair and nail problems.'),
(5, 6, 5, '+961 70 100 005', 'LIC-PED-1005', 'MD, Pediatrics',                 10, 45.00, 'C-102',
 'Care for children and teenagers, from vaccinations to growth checks.'),
(6, 7, 6, '+961 70 100 006', 'LIC-ORT-1006', 'MD, Orthopedic Surgery',         14, 70.00, 'C-210',
 'Sports injuries, joint pain, fractures and back problems.'),
(7, 8, 7, '+961 70 100 007', 'LIC-NEU-1007', 'MD, PhD Neurology',              18, 90.00, 'D-115',
 'Headaches, migraines, dizziness and nerve-related conditions.'),
(8, 9, 8, '+961 70 100 008', 'LIC-GEN-1008', 'MD, Family Medicine',             5, 30.00, 'A-001',
 'First stop for general check-ups, colds, fevers and referrals.');

-- ---------------------------------------------------------------------
-- 3. Patients
-- ---------------------------------------------------------------------
INSERT INTO Patients (patient_id, user_id, date_of_birth, gender, phone, address,
                      blood_type, emergency_contact_name, emergency_contact_phone,
                      emergency_contact_relationship) VALUES
(1, 10, '1998-04-12', 'Female', '+961 71 200 001', 'Hamra Street, Beirut',  'A+',  'Nadia Haddad',  '+961 71 300 001', 'Mother'),
(2, 11, '1985-09-30', 'Male',   '+961 71 200 002', 'Main Road, Jounieh',    'O+',  'Rita Khalil',   '+961 71 300 002', 'Wife'),
(3, 12, '2001-01-22', 'Female', '+961 71 200 003', 'Old Souk, Byblos',      'B-',  'Samir Mansour', '+961 71 300 003', 'Father'),
(4, 13, '1992-07-05', 'Male',   '+961 71 200 004', 'Corniche, Tripoli',     'AB+', 'Hiba Nassar',   '+961 71 300 004', 'Sister'),
(5, 14, '2010-11-18', 'Female', '+961 71 200 005', 'Riad El Solh, Sidon',   'O-',  'Walid Saleh',   '+961 71 300 005', 'Father');

-- ---------------------------------------------------------------------
-- 4. Weekly working hours
-- ---------------------------------------------------------------------
INSERT INTO Doctor_Availability (doctor_id, day_of_week, start_time, end_time) VALUES
(1, 'Monday',    '09:00', '13:00'),
(1, 'Wednesday', '09:00', '13:00'),
(1, 'Friday',    '14:00', '18:00'),
(2, 'Tuesday',   '10:00', '14:00'),
(2, 'Thursday',  '10:00', '14:00'),
(3, 'Monday',    '14:00', '18:00'),
(3, 'Wednesday', '14:00', '18:00'),
(3, 'Saturday',  '09:00', '12:00'),
(4, 'Tuesday',   '09:00', '12:00'),
(4, 'Thursday',  '13:00', '17:00'),
(5, 'Monday',    '09:00', '12:00'),
(5, 'Tuesday',   '09:00', '12:00'),
(5, 'Wednesday', '09:00', '12:00'),
(5, 'Thursday',  '09:00', '12:00'),
(6, 'Wednesday', '10:00', '15:00'),
(6, 'Friday',    '10:00', '15:00'),
(7, 'Tuesday',   '14:00', '18:00'),
(7, 'Friday',    '09:00', '12:00'),
(8, 'Monday',    '08:00', '12:00'),
(8, 'Tuesday',   '08:00', '12:00'),
(8, 'Wednesday', '08:00', '12:00'),
(8, 'Thursday',  '08:00', '12:00'),
(8, 'Friday',    '08:00', '12:00'),
(8, 'Saturday',  '09:00', '13:00');

-- ---------------------------------------------------------------------
-- 5. Appointments (30 minutes each)
--    @last_mon = Monday of LAST week   (past visits)
--    @next_mon = Monday of NEXT week   (upcoming visits)
--    WEEKDAY() returns 0 for Monday ... 6 for Sunday.
-- ---------------------------------------------------------------------
SET @next_mon = DATE_ADD(CURDATE(), INTERVAL (7 - WEEKDAY(CURDATE())) DAY);
SET @last_mon = DATE_SUB(@next_mon, INTERVAL 14 DAY);

INSERT INTO Appointments (appointment_id, patient_id, doctor_id, start_time, end_time, status, reason) VALUES
-- past visits
(1,  1, 1, TIMESTAMP(@last_mon, '09:00'),                         TIMESTAMP(@last_mon, '09:30'),                         'completed', 'Tooth pain on the lower left side'),
(2,  2, 3, TIMESTAMP(@last_mon, '14:30'),                         TIMESTAMP(@last_mon, '15:00'),                         'completed', 'Chest tightness after exercise'),
(3,  3, 8, TIMESTAMP(@last_mon + INTERVAL 1 DAY, '08:30'),        TIMESTAMP(@last_mon + INTERVAL 1 DAY, '09:00'),        'completed', 'Fever and sore throat'),
(4,  1, 2, TIMESTAMP(@last_mon + INTERVAL 3 DAY, '10:00'),        TIMESTAMP(@last_mon + INTERVAL 3 DAY, '10:30'),        'cancelled', 'Routine eye check-up'),
(5,  4, 4, TIMESTAMP(@last_mon + INTERVAL 1 DAY, '09:30'),        TIMESTAMP(@last_mon + INTERVAL 1 DAY, '10:00'),        'rejected',  'Itchy skin rash on arms'),
(6,  5, 5, TIMESTAMP(@last_mon + INTERVAL 2 DAY, '09:00'),        TIMESTAMP(@last_mon + INTERVAL 2 DAY, '09:30'),        'completed', 'Vaccination follow-up'),
-- upcoming visits
(7,  1, 3, TIMESTAMP(@next_mon, '15:00'),                         TIMESTAMP(@next_mon, '15:30'),                         'confirmed', 'Follow-up on ECG results'),
(8,  2, 8, TIMESTAMP(@next_mon + INTERVAL 1 DAY, '09:00'),        TIMESTAMP(@next_mon + INTERVAL 1 DAY, '09:30'),        'pending',   'Annual check-up'),
(9,  3, 1, TIMESTAMP(@next_mon + INTERVAL 2 DAY, '10:00'),        TIMESTAMP(@next_mon + INTERVAL 2 DAY, '10:30'),        'pending',   'Teeth cleaning'),
(10, 4, 6, TIMESTAMP(@next_mon + INTERVAL 4 DAY, '11:00'),        TIMESTAMP(@next_mon + INTERVAL 4 DAY, '11:30'),        'confirmed', 'Knee pain when running'),
(11, 5, 7, TIMESTAMP(@next_mon + INTERVAL 1 DAY, '14:00'),        TIMESTAMP(@next_mon + INTERVAL 1 DAY, '14:30'),        'pending',   'Frequent headaches after school'),
(12, 1, 8, TIMESTAMP(@next_mon + INTERVAL 3 DAY, '08:00'),        TIMESTAMP(@next_mon + INTERVAL 3 DAY, '08:30'),        'pending',   'Discuss blood test results');

-- ---------------------------------------------------------------------
-- 6. Medical records for the completed visits
-- ---------------------------------------------------------------------
INSERT INTO Medical_Records (appointment_id, diagnosis, treatment, notes) VALUES
(1, 'Dental cavity in lower left molar',
    'Composite filling placed',
    'Avoid very cold drinks for 48 hours. Check-up in 6 months.'),
(2, 'Exercise-induced angina ruled out; mild hypertension',
    'Lifestyle changes, low-salt diet, home blood pressure monitoring',
    'ECG normal. Follow-up appointment booked to review readings.'),
(3, 'Acute tonsillitis',
    'Amoxicillin 500 mg three times a day for 7 days, paracetamol for fever',
    'Drink plenty of fluids. Return if fever lasts more than 3 days.'),
(6, 'Healthy development, vaccination schedule up to date',
    'Booster dose given',
    'Mild soreness at injection site is normal.');

-- Quick check
SELECT 'Users' AS table_name, COUNT(*) AS total_rows FROM Users
UNION ALL SELECT 'Doctors', COUNT(*) FROM Doctors
UNION ALL SELECT 'Patients', COUNT(*) FROM Patients
UNION ALL SELECT 'Doctor_Availability', COUNT(*) FROM Doctor_Availability
UNION ALL SELECT 'Appointments', COUNT(*) FROM Appointments
UNION ALL SELECT 'Medical_Records', COUNT(*) FROM Medical_Records;
