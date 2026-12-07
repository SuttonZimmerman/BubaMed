-- This page is to test my more advanced queries and to see if they work. 
-- I will be using this page to test my queries before implementing them into 
--the main code base. This will help me to ensure that my queries are working correctly 
-- and that they are returning the expected results. 


--===============================
--          Patient Medications
--================================

-- Get all Medications for a specific patient
SELECT *
FROM PatientMedications
WHERE PatientID = ?

-- Get all Medications for a specific patient by Person.Name
SELECT pm.*
FROM PatientMedications pm
JOIN Persons p ON pm.PatientID = p.PersonID
WHERE p.Name = ?

-- Get all Medications administered by a specific nurse
SELECT pm.*
FROM PatientMedications pm
JOIN Persons n ON pm.NurseID = n.PersonID
WHERE n.Name = ?


--------------------------------
--       TimeClock
--------------------------------

-- Get all clock-in records for a specific employee
SELECT *
FROM TimeClock
WHERE EmployeeID = 1 AND ClockOutTime IS NULL

-- Get all clock-out records for a specific employee
SELECT *
FROM TimeClock
WHERE EmployeeID = 1 AND ClockOutTime IS NOT NULL

-- Update clock-out time for a specific employee
UPDATE TimeClock
SET ClockOutTime = 
WHERE EmployeeID = 1 AND ClockOutTime IS NULL


