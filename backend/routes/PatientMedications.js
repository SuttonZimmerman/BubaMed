const express = require('express');
const router = express.Router();
const pool = require('../database');

// Get all Medications for a specific patient
router.get('/:patientId', async (req, res) => {
    const { patientId } = req.params;
    try {
        const rows = await pool.query('SELECT * FROM PatientMedications WHERE PatientID = ?', [patientId]);
        res.json(rows);
    }
    catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get all Medications for a specific patient by Person.Name
router.get('/name/:patientName', async (req, res) => {
    const { patientName } = req.params;
    try {
        const rows = await pool.query(`
            SELECT pm.*
            FROM PatientMedications pm
            JOIN Persons p ON pm.PatientID = p.PersonID
            WHERE p.Name = ?`, [patientName]);
        res.json(rows);
    }
    catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Create a new medication for a specific patient
router.post('/:patientId', async (req, res) => {
    const { patientId } = req.params;
    const { MedicationName, Dosage, Frequency } = req.body;

    try {
        const result = await pool.query(`
            INSERT INTO PatientMedications (PatientID, MedicationName, AmountGiven, NurseID)
            VALUES (?, ?, ?, ?)`, [patientId, MedicationName, Dosage, NurseID, Frequency]);
        res.status(201).json({ id: result.insertId, MedicationName, AmountGiven: Dosage, NurseID: NurseID, AdministrationTime: new Date() });
    }
    catch (err) {
        res.status(500).json({ error: err.message });
    }
});


// Delete a medication for a specific patient
router.delete('/:patientId/:medicationId', async (req, res) => {
    const { patientId, medicationId } = req.params;

    try {
        const result = await pool.query(`
            DELETE FROM PatientMedications
            WHERE PatientID = ? AND MedicationID = ?`, [patientId, medicationId]);

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Medication not found for this patient' });
        }

        res.json({ message: 'Medication deleted successfully' });
    }
    catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;