
const express = require('express');
const router = express.Router();
const pool = require('../database');

// CLOCK IN
router.post('/clock-in', async (req, res) => {
    const { employeeId } = req.body;

    try {
        // Check if employee is already clocked in
        const existing = await pool.query(`
            SELECT * FROM TimeClock
            WHERE PersonID = ? AND ClockOut IS NULL
        `, [employeeId]);

        if (existing.length > 0) {
            return res.status(400).json({
                error: 'Employee is already clocked in.'
            });
        }

        const clockInTime = new Date();

        const result = await pool.query(`
            INSERT INTO TimeClock (PersonID, ClockIn)
            VALUES (?, ?)
        `, [employeeId, clockInTime]);

        res.status(201).json({
            message: 'Clock-in successful',
            shiftId: Number(result.insertId),
            employeeId,
            clockInTime
        });

    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});


// clock out
router.post('/clock-out', async (req, res) => {
    const { employeeId } = req.body;

    try {
        const clockOutTime = new Date();

        const result = await pool.query(`
            UPDATE TimeClock
            SET ClockOut = ?
            WHERE PersonID = ?
            AND ClockOut IS NULL
        `, [clockOutTime, employeeId]);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                error: 'No active clock-in found.'
            });
        }

        res.status(200).json({
            message: 'Clock-out successful',
            employeeId,
            clockOutTime
        });

    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});


// get clock in status
router.get('/:employeeId', async (req, res) => {
    const { employeeId } = req.params;

    try {
        const result = await pool.query(`
            SELECT ShiftID, PersonID, ClockIn, ClockOut
            FROM TimeClock
            WHERE PersonID = ?
            ORDER BY ShiftID DESC
            LIMIT 1
        `, [employeeId]);

        if (result.length === 0) {
            return res.status(200).json({
                clockedIn: false
            });
        }

        res.status(200).json({
            clockedIn: result[0].ClockOut === null,
            clockInTime: result[0].ClockIn,
            clockOutTime: result[0].ClockOut
        });

    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
