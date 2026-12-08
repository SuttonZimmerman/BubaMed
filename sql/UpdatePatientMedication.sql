-- Update NurseID to allow it to be null
ALTER TABLE PatientMedication
MODIFY COLUMN NurseID INT UNSIGNED NULL;