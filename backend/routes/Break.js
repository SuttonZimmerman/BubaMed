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

function isStaff(roleCode) {
    const numericRoleCode = Number(roleCode);
    return Number.isFinite(numericRoleCode) && numericRoleCode >= 101;
}

async function validateEmployee(employeeId, res) {
    if (!Number.isSafeInteger(employeeId) || employeeId < 1) {
        res.status(400).json({ error: 'Invalid employee ID.' });
        return false;
    }

    const roleCode = await getRoleCode(employeeId);
    if (roleCode === undefined) {
        res.status(404).json({ error: 'Employee not found.' });
        return false;
    }
    if (!isStaff(roleCode)) {
        res.status(403).json({ error: 'Only staff accounts can record breaks.' });
        return false;
    }

    return true;
}

router.post('/start', async (req, res) => {
    const employeeId = Number(req.body?.employeeId);

    try {
        if (!await validateEmployee(employeeId, res)) {
            return;
        }

        const connection = await pool.getConnection();
        let transactionStarted = false;
        try {
            await connection.beginTransaction();
            transactionStarted = true;

            const shifts = await connection.query(
                `SELECT ShiftID
                 FROM TimeClock
                 WHERE PersonID = ? AND ClockOut IS NULL
                 ORDER BY ShiftID DESC
                 LIMIT 1
                 FOR UPDATE`,
                [employeeId]
            );
            if (shifts.length === 0) {
                await connection.rollback();
                transactionStarted = false;
                return res.status(409).json({ error: 'Clock in before starting a break.' });
            }

            const activeBreaks = await connection.query(
                `SELECT BreakID
                 FROM \`Break\`
                 WHERE ShiftID = ? AND NurseID = ? AND BreakEnd IS NULL
                 LIMIT 1
                 FOR UPDATE`,
                [shifts[0].ShiftID, employeeId]
            );
            if (activeBreaks.length > 0) {
                await connection.rollback();
                transactionStarted = false;
                return res.status(409).json({ error: 'A break is already active.' });
            }

            const result = await connection.query(
                `INSERT INTO \`Break\` (ShiftID, NurseID, BreakStart)
                 VALUES (?, ?, NOW())`,
                [shifts[0].ShiftID, employeeId]
            );
            const [breakRecord] = await connection.query(
                'SELECT BreakStart FROM `Break` WHERE BreakID = ?',
                [result.insertId]
            );
            await connection.commit();
            transactionStarted = false;

            res.status(201).json({
                message: 'Break started successfully.',
                breakId: Number(result.insertId),
                breakStartTime: breakRecord.BreakStart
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
        res.status(500).json({ error: 'Unable to start the break.' });
    }
});

router.post('/end', async (req, res) => {
    const employeeId = Number(req.body?.employeeId);

    try {
        if (!await validateEmployee(employeeId, res)) {
            return;
        }

        const connection = await pool.getConnection();
        let transactionStarted = false;
        try {
            await connection.beginTransaction();
            transactionStarted = true;

            const shifts = await connection.query(
                `SELECT ShiftID
                 FROM TimeClock
                 WHERE PersonID = ? AND ClockOut IS NULL
                 ORDER BY ShiftID DESC
                 LIMIT 1
                 FOR UPDATE`,
                [employeeId]
            );
            if (shifts.length === 0) {
                await connection.rollback();
                transactionStarted = false;
                return res.status(409).json({ error: 'There is no active shift.' });
            }

            const activeBreaks = await connection.query(
                `SELECT BreakID
                 FROM \`Break\`
                 WHERE ShiftID = ? AND NurseID = ? AND BreakEnd IS NULL
                 ORDER BY BreakID DESC
                 LIMIT 1
                 FOR UPDATE`,
                [shifts[0].ShiftID, employeeId]
            );
            if (activeBreaks.length === 0) {
                await connection.rollback();
                transactionStarted = false;
                return res.status(409).json({ error: 'There is no active break to end.' });
            }

            await connection.query(
                'UPDATE `Break` SET BreakEnd = NOW() WHERE BreakID = ?',
                [activeBreaks[0].BreakID]
            );
            const [breakRecord] = await connection.query(
                'SELECT BreakEnd FROM `Break` WHERE BreakID = ?',
                [activeBreaks[0].BreakID]
            );
            await connection.commit();
            transactionStarted = false;

            res.json({
                message: 'Break ended successfully.',
                breakId: Number(activeBreaks[0].BreakID),
                breakEndTime: breakRecord.BreakEnd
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
        res.status(500).json({ error: 'Unable to end the break.' });
    }
});

module.exports = router;