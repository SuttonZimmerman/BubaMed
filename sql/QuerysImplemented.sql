
-- These sample values come from the seeded Alex Johnson patient and existing
-- nurse rows; IDs are looked up so the queries do not assume AUTO_INCREMENT values.
SET @PatientID = (
    SELECT PersonID
    FROM Persons
    WHERE Name = 'Alex Johnson' AND RoleCode = '100'
    ORDER BY PersonID
    LIMIT 1
);
SET @NurseID = (
    SELECT PersonID
    FROM Persons
    WHERE RoleCode = '101'
    ORDER BY PersonID
    LIMIT 1
);
SET @PayPeriodStart = '2026-12-06 00:00:00';
SET @PayPeriodEnd = '2026-12-20 00:00:00';

-- Medication history for the seeded patient, including the administering nurse.
SELECT pm.MedicationID, patient.Name AS PatientName,
       nurse.Name AS NurseName, pm.MedicationName, pm.AmountGiven,
       pm.AdministrationTime
FROM PatientMedication pm
JOIN Persons patient ON patient.PersonID = pm.PatientID
JOIN Persons nurse ON nurse.PersonID = pm.NurseID
WHERE pm.PatientID = @PatientID
ORDER BY pm.AdministrationTime DESC, pm.MedicationID DESC;

-- Repeating schedule for the seeded patient, with event descriptions.
SELECT patient.Name AS PatientName, ps.EventID, el.EventName,
       el.EventDescription, ps.TimeRequired, ps.DaysRepeated
FROM PatientSchedule ps
JOIN EventList el ON el.EventCode = ps.EventCode
JOIN Persons patient ON patient.PersonID = ps.PatientID
WHERE ps.PatientID = @PatientID
ORDER BY ps.TimeRequired, ps.EventID;

-- Checkup history with both patient and recording nurse details.
SELECT patient.Name AS PatientName, nurse.Name AS NurseName,
       pt.TestID, pt.BloodSugarLevel, pt.Weight, pt.TestDate
FROM PatientTest pt
JOIN Persons patient ON patient.PersonID = pt.PatientID
JOIN Persons nurse ON nurse.PersonID = pt.NurseID
WHERE pt.PatientID = @PatientID
ORDER BY pt.TestDate DESC, pt.TestID DESC;

-- I asked AI to ask me questions about this query. I gave it an outline of what to do
SELECT person.Name AS NurseName, tc.ShiftID, tc.ClockIn, tc.ClockOut,
       ROUND(TIMESTAMPDIFF(
           SECOND, tc.ClockIn, COALESCE(tc.ClockOut, NOW())
       ) / 3600, 2) AS ShiftHours,
       ROUND(LEAST(
           GREATEST(0, TIMESTAMPDIFF(
               SECOND, tc.ClockIn, COALESCE(tc.ClockOut, NOW())
           )),
           COALESCE(SUM(GREATEST(
               0,
               TIMESTAMPDIFF(
                   SECOND, br.BreakStart, COALESCE(br.BreakEnd, NOW())
               )
           )), 0)
       ) / 3600, 2) AS BreakHours,
       ROUND(GREATEST(
           0,
           TIMESTAMPDIFF(
               SECOND, tc.ClockIn, COALESCE(tc.ClockOut, NOW())
           ) - COALESCE(SUM(GREATEST(
               0,
               TIMESTAMPDIFF(
                   SECOND, br.BreakStart, COALESCE(br.BreakEnd, NOW())
               )
           )), 0)
       ) / 3600, 2) AS WorkHours,
       GROUP_CONCAT(
           CONCAT(
               DATE_FORMAT(br.BreakStart, '%b %e %l:%i %p'),
               ' - ',
               COALESCE(DATE_FORMAT(br.BreakEnd, '%b %e %l:%i %p'), 'In progress')
           )
           ORDER BY br.BreakStart SEPARATOR '; '
       ) AS BreakTimes
FROM TimeClock tc
JOIN Persons person ON person.PersonID = tc.PersonID
LEFT JOIN `Break` br
    ON br.ShiftID = tc.ShiftID AND br.NurseID = tc.PersonID
WHERE tc.PersonID = @NurseID
GROUP BY person.PersonID, person.Name, tc.ShiftID, tc.ClockIn, tc.ClockOut
ORDER BY tc.ClockIn DESC, tc.ShiftID DESC;

-- Built for webpage to display biweekly work and break totals for a nurse, clipped to the configured pay-period dates.
-- Biweekly work and break totals, clipped to the configured pay-period dates.
WITH period_shifts AS (
    SELECT tc.ShiftID, tc.PersonID,
           GREATEST(
               0,
               TIMESTAMPDIFF(
                   SECOND,
                   GREATEST(tc.ClockIn, @PayPeriodStart),
                   LEAST(COALESCE(tc.ClockOut, NOW()), @PayPeriodEnd)
               )
           ) AS ShiftSeconds
    FROM TimeClock tc
    WHERE tc.PersonID = @NurseID
      AND tc.ClockIn < @PayPeriodEnd
      AND (tc.ClockOut IS NULL OR tc.ClockOut > @PayPeriodStart)
),
period_breaks AS (
    SELECT br.ShiftID,
           SUM(GREATEST(
               0,
               TIMESTAMPDIFF(
                   SECOND,
                   GREATEST(br.BreakStart, @PayPeriodStart),
                   LEAST(COALESCE(br.BreakEnd, NOW()), @PayPeriodEnd)
               )
           )) AS BreakSeconds
    FROM `Break` br
    JOIN period_shifts ps ON ps.ShiftID = br.ShiftID
    WHERE br.BreakStart < @PayPeriodEnd
      AND (br.BreakEnd IS NULL OR br.BreakEnd > @PayPeriodStart)
    GROUP BY br.ShiftID
),
shift_totals AS (
    SELECT ps.PersonID, ps.ShiftID, ps.ShiftSeconds,
           LEAST(ps.ShiftSeconds, COALESCE(pb.BreakSeconds, 0)) AS BreakSeconds
    FROM period_shifts ps
    LEFT JOIN period_breaks pb ON pb.ShiftID = ps.ShiftID
)
SELECT person.Name AS NurseName,
       ROUND(SUM(st.ShiftSeconds - st.BreakSeconds) / 3600, 2) AS WorkHours,
       ROUND(SUM(st.BreakSeconds) / 3600, 2) AS BreakHours,
       COUNT(*) AS ShiftCount
FROM shift_totals st
JOIN Persons person ON person.PersonID = st.PersonID
GROUP BY person.PersonID, person.Name;

-- Account and role summary for the supported roles in the Roles table.
SELECT roles.RoleName, COUNT(person.PersonID) AS PeopleCount,
       GROUP_CONCAT(person.Name ORDER BY person.Name SEPARATOR ', ') AS People
FROM Roles roles
LEFT JOIN Persons person ON person.RoleCode = roles.RoleCode
WHERE roles.RoleCode IN ('100', '101', '199')
GROUP BY roles.RoleCode, roles.RoleName
ORDER BY roles.RoleCode;
