-- Populate Tables with Test Data
-- Insert test data into the Person table
Insert into Persons (Name, Email, Password, RoleCode) VALUES
('Zimmy', 'zimmy@gmail.com', '$2b$10$0oDRgte5yrBZhRrOZ4GJce0Oge3v1XVzSIhKgBu1miwZg9DObl39G', '199'), --admin
('Keatan Zimmerman', 'keatan@gmail.com', '$2b$10$0oDRgte5yrBZhRrOZ4GJce0Oge3v1XVzSIhKgBu1miwZg9DObl39G', '101'), -- Nurse
('John Smith', 'smith@gmail.com', '$2b$10$0oDRgte5yrBZhRrOZ4GJce0Oge3v1XVzSIhKgBu1miwZg9DObl39G', '100'); -- Patient



-- Insert data into the PatientMedication
Insert into PatientMedication (PatientID, NurseID, MedicationName, AmountGiven, AdministrationTime) VALUES
(3, 2, 'Aspirin', '100mg', '2024-06-01 08:00:00'),
(3, 2, 'Ibuprofen', '200mg', '2024-06-01 12:00:00');

-- Insert data into PatientTest
Insert into PatientTest (PatientID, NurseID, BloodSugarLevel, Weight, TestDate) VALUES
(3, 2, 120.5, 70.2, '2024-06-01 08:00:00'),
(3, 2, 115.3, 70.0, '2024-06-01 12:00:00');

-- Insert EventList data
Insert into EventList (EventName, EventDescription, EventDate) VALUES
('Staff Meeting', 'Monthly staff meeting to discuss hospital updates', '2024-06-01 09:00:00'),
('Training Session', 'Mandatory training for all nurses', '2024-06-01 14:00:00');

-- Insert data into PatientSchedule
Insert into PatientSchedule (PatientID, NurseID, DaysRepeat, ScheduleDate, ScheduleTime) VALUES
(3, 2, 'Monday, Tuesday', '2024-06-01', '08:00:00'),
(3, 2, 'Wednesday, Friday', '2024-06-01', '12:00:00');

-- Insert data into TimeClock
Insert into TimeClock (PersonID, ClockIn, ClockOut) VALUES
(2, '2024-06-01 08:00:00', '2024-06-01 16:00:00'),
(2, '2024-06-01 16:00:00', '2024-06-01 23:59:00'),
(2, '2024-06-02 08:00:00', NULL);

-- Insert data into Break
Insert into Break (ShiftID, NurseID, BreakStart, BreakEnd) VALUES
(1, 2, '2024-06-01 10:00:00', '2024-06-01 10:30:00'),
(2, 2, '2024-06-01 18:00:00', '2024-06-01 18:30:00'),
(1, 2, '2024-06-01 14:00:00', NULL);
