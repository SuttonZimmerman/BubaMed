ALTER TABLE PatientMedication
CHANGE COLUMN Dosage AmountGiven VARCHAR(50) NOT NULL;

-- AI tried to adjust the table but I undid it
UPDATE PatientMedication
SET AmountGiven = CONCAT(AmountGiven, ' ', DosageUnit)
WHERE DosageUnit IS NOT NULL AND TRIM(DosageUnit) <> '';
