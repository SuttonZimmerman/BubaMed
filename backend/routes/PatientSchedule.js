const crypto = require('crypto');
const express = require('express');
const router = express.Router();
const pool = require('../database');

const daysOfWeek = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

async function getRoleCode(personId) {
    const rows = await pool.query(
        'SELECT RoleCode FROM Persons WHERE PersonID = ?',
        [personId]
    );
    return rows[0]?.RoleCode;
}

function canManageSchedule(roleCode) {
    const numericRoleCode = Number(roleCode);
    return Number.isFinite(numericRoleCode) && numericRoleCode >= 199;
}

function canAddOwnSchedule(roleCode) {
    return Number(roleCode) === 101;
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
        if (!canManageSchedule(roleCode)) {
            return res.status(403).json({ error: 'Only administrators can select schedule recipients.' });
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

router.get('/recipients', async (req, res) => {
    const viewerId = Number(req.query.viewerId);
    if (!Number.isSafeInteger(viewerId) || viewerId < 1) {
        return res.status(401).json({ error: 'Sign in to load schedule recipients.' });
    }

    try {
        const roleCode = await getRoleCode(viewerId);
        if (roleCode === undefined) {
            return res.status(401).json({ error: 'User not found.' });
        }
        if (!canManageSchedule(roleCode)) {
            return res.status(403).json({ error: 'Only administrators can select schedule recipients.' });
        }

        const recipients = await pool.query(
            `SELECT PersonID, Name, RoleCode
             FROM Persons
             WHERE RoleCode IN (?, ?)
             ORDER BY RoleCode, Name`,
            ['100', '101']
        );
        res.json(recipients);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Unable to load schedule recipients.' });
    }
});

router.get('/:personId', async (req, res) => {
    const requestedPersonId = Number(req.params.personId);
    const viewerId = Number(req.query.viewerId);
    if (!Number.isSafeInteger(requestedPersonId) || requestedPersonId < 1 ||
        !Number.isSafeInteger(viewerId) || viewerId < 1) {
        return res.status(400).json({ error: 'Invalid schedule recipient ID.' });
    }

    try {
        const roleCode = await getRoleCode(viewerId);
        if (roleCode === undefined) {
            return res.status(401).json({ error: 'User not found.' });
        }

        const isAdministrator = canManageSchedule(roleCode);
        const isNurse = canAddOwnSchedule(roleCode);
        const isPatient = Number(roleCode) === 100;
        if (isAdministrator) {
            const recipients = await pool.query(
                'SELECT PersonID FROM Persons WHERE PersonID = ? AND RoleCode IN (?, ?)',
                [requestedPersonId, '100', '101']
            );
            if (recipients.length === 0) {
                return res.status(404).json({ error: 'Schedule recipient not found.' });
            }
        } else if ((isNurse || isPatient) && requestedPersonId !== viewerId) {
            return res.status(403).json({ error: 'You can only view your own schedule.' });
        } else if (!isNurse && !isPatient) {
            return res.status(403).json({ error: 'You are not allowed to view schedules.' });
        }

        const personId = isAdministrator ? requestedPersonId : viewerId;
        const events = await pool.query(
            `SELECT ps.EventID, ps.PatientID, ps.TimeRequired,
                    DATE_FORMAT(ps.TimeRequired, '%H:%i') AS EventTime,
                    ps.DaysRepeated, e.EventName, e.EventDescription
             FROM PatientSchedule ps
             JOIN EventList e ON ps.EventCode = e.EventCode
             WHERE ps.PatientID = ?
             ORDER BY ps.TimeRequired, ps.EventID`,
            [personId]
        );
        res.json(events);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Unable to load schedule events.' });
    }
});

router.post('/:patientId', async (req, res) => {
    const patientId = Number(req.params.patientId);
    const body = req.body || {};
    const staffId = Number(body.StaffID);
    const eventName = typeof body.EventName === 'string' ? body.EventName.trim() : '';
    const eventDescription = typeof body.EventDescription === 'string'
        ? body.EventDescription.trim()
        : '';
    const eventTime = typeof body.EventTime === 'string' ? body.EventTime : '';
    const selectedDays = Array.isArray(body.DaysRepeated) ? body.DaysRepeated : [];

    if (!Number.isSafeInteger(patientId) || patientId < 1) {
        return res.status(400).json({ error: 'Invalid patient ID.' });
    }
    if (!Number.isSafeInteger(staffId) || staffId < 1) {
        return res.status(401).json({ error: 'Sign in to create schedule events.' });
    }
    if (!eventName || eventName.length > 255 || eventDescription.length > 255) {
        return res.status(400).json({ error: 'Event name and description must be no more than 255 characters.' });
    }
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(eventTime)) {
        return res.status(400).json({ error: 'Enter a valid event time.' });
    }
    if (!selectedDays.every((day) => daysOfWeek.includes(day))) {
        return res.status(400).json({ error: 'Choose valid repeat days.' });
    }

    try {
        const roleCode = await getRoleCode(staffId);
        if (roleCode === undefined) {
            return res.status(401).json({ error: 'User not found.' });
        }
        const isAdministrator = canManageSchedule(roleCode);
        const isNurse = canAddOwnSchedule(roleCode);
        if (!isAdministrator && !isNurse) {
            return res.status(403).json({ error: 'Only nurses and administrators can add schedule events.' });
        }
        if (isNurse && patientId !== staffId) {
            return res.status(403).json({ error: 'Nurses can only add events to their own schedule.' });
        }

        const recipients = isAdministrator
            ? await pool.query(
                'SELECT PersonID FROM Persons WHERE PersonID = ? AND RoleCode IN (?, ?)',
                [patientId, '100', '101']
            )
            : await pool.query(
                'SELECT PersonID FROM Persons WHERE PersonID = ? AND RoleCode = ?',
                [patientId, '101']
            );
        if (recipients.length === 0) {
            return res.status(404).json({ error: 'Schedule recipient not found.' });
        }

        const [hour, minute] = eventTime.split(':').map(Number);
        const timeRequired = new Date();
        timeRequired.setHours(hour, minute, 0, 0);
        const daysRepeated = selectedDays.length ? [...new Set(selectedDays)].join(', ') : 'Every day';
        const eventCode = crypto.randomBytes(5).toString('hex').toUpperCase();
        const connection = await pool.getConnection();
        let transactionStarted = false;

        try {
            await connection.beginTransaction();
            transactionStarted = true;
            await connection.query(
                'INSERT INTO EventList (EventCode, EventName, EventDescription) VALUES (?, ?, ?)',
                [eventCode, eventName, eventDescription || null]
            );
            const result = await connection.query(
                `INSERT INTO PatientSchedule (PatientID, EventCode, TimeRequired, DaysRepeated)
                 VALUES (?, ?, ?, ?)`,
                [patientId, eventCode, timeRequired, daysRepeated]
            );
            await connection.commit();
            transactionStarted = false;

            res.status(201).json({
                EventID: Number(result.insertId),
                PatientID: patientId,
                EventName: eventName,
                EventDescription: eventDescription,
                EventTime: eventTime,
                DaysRepeated: daysRepeated
            });
        } catch (err) {
            if (transactionStarted) {
                try {
                    await connection.rollback();
                } catch (rollbackError) {
                    console.error(rollbackError);
                }
            }
            throw err;
        } finally {
            connection.release();
        }
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Unable to save the schedule event.' });
    }
});

module.exports = router;
