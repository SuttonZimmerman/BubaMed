const express = require('express');
const router = express.Router();
const pool = require('../database');

async function getRoleCode(personId) {
    const rows = await pool.query(
        'SELECT RoleCode FROM Persons WHERE PersonID = ?',
        [personId]
    );
    return rows[0]?.RoleCode;
}

function canManageMedication(roleCode) {
    const numericRoleCode = Number(roleCode);
    return Number.isFinite(numericRoleCode) && numericRoleCode >= 101;
}

// Get all patients
router.get('/patients', async (req, res) => {
    const viewerId = Number(req.query.viewerId);
    if (!Number.isSafeInteger(viewerId) || viewerId < 1) {
        return res.status(401).json({ error: 'Sign in to load patients.' });
    }

    try {
        const roleCode = await getRoleCode(viewerId);
        if (roleCode === undefined) {
            return res.status(401).json({ error: 'User not found.' });
        }
        if (!canManageMedication(roleCode)) {
            return res.status(403).json({ error: 'You are not allowed to view all patients.' });
        }

        const rows = await pool.query(
            'SELECT PersonID, Name FROM Persons WHERE RoleCode = ? ORDER BY Name',
            ['100']
        );
        res.json(rows);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Unable to load patients.' });
    }
});

// Get all Medications for a specific patient
router.get('/:patientId', async (req, res) => {
    const requestedPatientId = Number(req.params.patientId);
    const viewerId = Number(req.query.viewerId);
    if (!Number.isSafeInteger(requestedPatientId) || requestedPatientId < 1 ||
        !Number.isSafeInteger(viewerId) || viewerId < 1) {
        return res.status(400).json({ error: 'Invalid patient ID.' });
    }

    try {
        const roleCode = await getRoleCode(viewerId);
        if (roleCode === undefined) {
            return res.status(401).json({ error: 'User not found.' });
        }

        const isManager = canManageMedication(roleCode);
        if (!isManager && requestedPatientId !== viewerId) {
            return res.status(403).json({ error: 'You can only view your own medications.' });
        }

        const patientId = isManager ? requestedPatientId : viewerId;
        if (isManager) {
            const patients = await pool.query(
                'SELECT PersonID FROM Persons WHERE PersonID = ? AND RoleCode = ?',
                [patientId, '100']
            );
            if (patients.length === 0) {
                return res.status(404).json({ error: 'Patient not found.' });
            }
        }

        const rows = await pool.query(
            `SELECT MedicationID, PatientID, MedicationName, AmountGiven, AdministrationTime
             FROM PatientMedication
             WHERE PatientID = ?
             ORDER BY AdministrationTime DESC, MedicationID DESC`,
            [patientId]
        );
        res.json(rows);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Unable to load medication records.' });
    }
});

// Create a new medication for a specific patient
router.post('/:patientId', async (req, res) => {
    const patientId = Number(req.params.patientId);
    const body = req.body || {};
    const MedicationName = typeof body.MedicationName === 'string' ? body.MedicationName.trim() : '';
    const Amount = typeof body.Amount === 'string' ? body.Amount.trim() : '';
    const AmountNumber = Number(Amount);
    const AmountUnit = body.AmountUnit;
    const NurseID = Number(body.NurseID);

    if (!Number.isSafeInteger(patientId) || patientId < 1) {
        return res.status(400).json({ error: 'Invalid patient ID.' });
    }
    if (!MedicationName || MedicationName.length > 255) {
        return res.status(400).json({ error: 'Enter a medication name of 1 to 255 characters.' });
    }
    if (!/^\d+(\.\d{1,2})?$/.test(Amount) ||
        !Number.isFinite(AmountNumber) || AmountNumber <= 0 || AmountNumber > 9999.99) {
        return res.status(400).json({ error: 'Enter an amount greater than 0 and no more than 9999.99, with at most two decimal places.' });
    }
    if (!['tablets', 'pills', 'milligrams'].includes(AmountUnit)) {
        return res.status(400).json({ error: 'Choose tablets, pills, or milligrams.' });
    }
    if (!Number.isSafeInteger(NurseID) || NurseID < 1) {
        return res.status(401).json({ error: 'Sign in to record medication.' });
    }

    try {
        const roleCode = await getRoleCode(NurseID);
        if (roleCode === undefined) {
            return res.status(401).json({ error: 'User not found.' });
        }
        if (!canManageMedication(roleCode)) {
            return res.status(403).json({ error: 'Nurse accounts and higher are required to add medication.' });
        }

        const patients = await pool.query(
            'SELECT PersonID FROM Persons WHERE PersonID = ? AND RoleCode = ?',
            [patientId, '100']
        );
        if (patients.length === 0) {
            return res.status(404).json({ error: 'Patient not found.' });
        }

        const AmountGiven = `${Amount} ${AmountUnit}`;
        const result = await pool.query(
            `INSERT INTO PatientMedication
             (PatientID, NurseID, MedicationName, AmountGiven, AdministrationTime)
             VALUES (?, ?, ?, ?, NOW())`,
            [patientId, NurseID, MedicationName, AmountGiven]
        );
        res.status(201).json({
            MedicationID: Number(result.insertId),
            PatientID: patientId,
            NurseID,
            MedicationName,
            AmountGiven,
            AdministrationTime: new Date()
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Unable to save the medication record.' });
    }
});


// Delete a medication for a specific patient
router.delete('/:patientId/:medicationId', async (req, res) => {
    const patientId = Number(req.params.patientId);
    const medicationId = Number(req.params.medicationId);
    const viewerId = Number(req.query.viewerId);

    if (!Number.isSafeInteger(patientId) || patientId < 1 ||
        !Number.isSafeInteger(medicationId) || medicationId < 1 ||
        !Number.isSafeInteger(viewerId) || viewerId < 1) {
        return res.status(400).json({ error: 'Invalid medication or user ID.' });
    }

    try {
        const roleCode = await getRoleCode(viewerId);
        if (roleCode === undefined) {
            return res.status(401).json({ error: 'User not found.' });
        }
        if (!canManageMedication(roleCode)) {
            return res.status(403).json({ error: 'You are not allowed to delete medication records.' });
        }

        const result = await pool.query(`
            DELETE FROM PatientMedication
            WHERE PatientID = ? AND MedicationID = ?`, [patientId, medicationId]);

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Medication not found for this patient' });
        }

        res.json({ message: 'Medication deleted successfully' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Unable to delete the medication record.' });
    }
});

module.exports = router;