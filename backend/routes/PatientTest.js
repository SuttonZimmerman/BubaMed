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

function canManageCheckups(roleCode) {
    const numericRoleCode = Number(roleCode);
    return Number.isFinite(numericRoleCode) && numericRoleCode >= 101;
}

function parseMeasurement(value) {
    if (typeof value !== 'string' && typeof value !== 'number') {
        return null;
    }

    const text = String(value).trim();
    if (!/^\d{1,4}(\.\d{1,2})?$/.test(text)) {
        return null;
    }

    const measurement = Number(text);
    return measurement > 0 && measurement <= 9999.99 ? measurement : null;
}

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
        if (!canManageCheckups(roleCode)) {
            return res.status(403).json({ error: 'You are not allowed to view all patients.' });
        }

        const patients = await pool.query(
            'SELECT PersonID, Name FROM Persons WHERE RoleCode = ? ORDER BY Name',
            ['100']
        );
        res.json(patients);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Unable to load patients.' });
    }
});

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

        const isManager = canManageCheckups(roleCode);
        if (!isManager && requestedPatientId !== viewerId) {
            return res.status(403).json({ error: 'You can only view your own checkup records.' });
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

        const records = await pool.query(
            `SELECT TestID, PatientID, NurseID, BloodSugarLevel, Weight,
                    DATE_FORMAT(TestDate, '%b %e, %Y %h:%i %p') AS RecordedAt
             FROM PatientTest
             WHERE PatientID = ?
             ORDER BY TestDate DESC, TestID DESC`,
            [patientId]
        );
        res.json(records);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Unable to load checkup records.' });
    }
});

router.post('/:patientId', async (req, res) => {
    const patientId = Number(req.params.patientId);
    const body = req.body || {};
    const nurseId = Number(body.NurseID);
    const bloodSugarLevel = parseMeasurement(body.BloodSugarLevel);
    const weight = parseMeasurement(body.Weight);

    if (!Number.isSafeInteger(patientId) || patientId < 1) {
        return res.status(400).json({ error: 'Invalid patient ID.' });
    }
    if (!Number.isSafeInteger(nurseId) || nurseId < 1) {
        return res.status(401).json({ error: 'Sign in to record a checkup.' });
    }
    if (bloodSugarLevel === null || weight === null) {
        return res.status(400).json({
            error: 'Enter blood sugar and weight greater than 0, with at most two decimal places.'
        });
    }

    try {
        const roleCode = await getRoleCode(nurseId);
        if (roleCode === undefined) {
            return res.status(401).json({ error: 'User not found.' });
        }
        if (!canManageCheckups(roleCode)) {
            return res.status(403).json({ error: 'Nurse accounts and higher are required to record checkups.' });
        }

        const patients = await pool.query(
            'SELECT PersonID FROM Persons WHERE PersonID = ? AND RoleCode = ?',
            [patientId, '100']
        );
        if (patients.length === 0) {
            return res.status(404).json({ error: 'Patient not found.' });
        }

        const result = await pool.query(
            `INSERT INTO PatientTest
             (PatientID, NurseID, BloodSugarLevel, Weight, TestDate)
             VALUES (?, ?, ?, ?, NOW())`,
            [patientId, nurseId, bloodSugarLevel, weight]
        );
        res.status(201).json({
            TestID: Number(result.insertId),
            PatientID: patientId,
            NurseID: nurseId,
            BloodSugarLevel: bloodSugarLevel,
            Weight: weight
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Unable to save the checkup record.' });
    }
});

module.exports = router;
