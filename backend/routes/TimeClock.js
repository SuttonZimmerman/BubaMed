
const express = require('express');
const router = express.Router();
const pool = require('../database');

const DAY_MS = 24 * 60 * 60 * 1000;
const PAY_PERIOD_LENGTH_MS = 14 * DAY_MS;
// The fixed biweekly payroll cycle starts on the date selected by the user.
const PAY_PERIOD_ANCHOR_MS = Date.UTC(2026, 11, 6);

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
        res.status(403).json({ error: 'Only staff accounts can use the time clock.' });
        return false;
    }

    return true;
}

function getPayPeriod(now = new Date()) {
    const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    const periodIndex = Math.floor((today - PAY_PERIOD_ANCHOR_MS) / PAY_PERIOD_LENGTH_MS);
    const start = new Date(PAY_PERIOD_ANCHOR_MS + periodIndex * PAY_PERIOD_LENGTH_MS);
    const endExclusive = new Date(start.getTime() + PAY_PERIOD_LENGTH_MS);
    const end = new Date(endExclusive.getTime() - DAY_MS);
    const startLocal = new Date(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate());
    const endExclusiveLocal = new Date(
        endExclusive.getUTCFullYear(),
        endExclusive.getUTCMonth(),
        endExclusive.getUTCDate()
    );

    return {
        start,
        endExclusive,
        startTimestamp: startLocal.getTime(),
        endExclusiveTimestamp: endExclusiveLocal.getTime(),
        startSql: `${start.toISOString().slice(0, 10)} 00:00:00`,
        endExclusiveSql: `${endExclusive.toISOString().slice(0, 10)} 00:00:00`,
        label: `${formatPayPeriodDate(start)} – ${formatPayPeriodDate(end)}`
    };
}

function formatPayPeriodDate(date) {
    return new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        timeZone: 'UTC'
    }).format(date);
}

function getTimestamp(value) {
    if (value instanceof Date) {
        return value.getTime();
    }
    if (typeof value !== 'string') {
        return null;
    }
    return new Date(value.replace(' ', 'T')).getTime();
}

function hoursFromMilliseconds(milliseconds) {
    return Number((milliseconds / (60 * 60 * 1000)).toFixed(2));
}

// CLOCK IN
router.post('/clock-in', async (req, res) => {
    const employeeId = Number(req.body?.employeeId);

    try {
        if (!await validateEmployee(employeeId, res)) {
            return;
        }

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
        console.error(err);
        res.status(500).json({ error: 'Unable to clock in.' });
    }
});


// clock out
router.post('/clock-out', async (req, res) => {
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

            const shifts = await connection.query(`
                SELECT ShiftID
                FROM TimeClock
                WHERE PersonID = ? AND ClockOut IS NULL
                ORDER BY ShiftID DESC
                LIMIT 1
                FOR UPDATE
            `, [employeeId]);

            if (shifts.length === 0) {
                await connection.rollback();
                transactionStarted = false;
                return res.status(404).json({ error: 'No active clock-in found.' });
            }

            const activeBreaks = await connection.query(`
                SELECT BreakID
                FROM \`Break\`
                WHERE ShiftID = ? AND NurseID = ? AND BreakEnd IS NULL
                LIMIT 1
                FOR UPDATE
            `, [shifts[0].ShiftID, employeeId]);

            if (activeBreaks.length > 0) {
                await connection.rollback();
                transactionStarted = false;
                return res.status(409).json({ error: 'End your break before clocking out.' });
            }

            await connection.query(
                'UPDATE TimeClock SET ClockOut = NOW() WHERE ShiftID = ?',
                [shifts[0].ShiftID]
            );
            const [shift] = await connection.query(
                'SELECT ClockOut FROM TimeClock WHERE ShiftID = ?',
                [shifts[0].ShiftID]
            );
            await connection.commit();
            transactionStarted = false;

            res.json({
                message: 'Clock-out successful',
                employeeId,
                clockOutTime: shift.ClockOut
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
        res.status(500).json({ error: 'Unable to clock out.' });
    }
});

router.get('/summary', async (req, res) => {
    const employeeId = Number(req.query.employeeId);

    try {
        if (!await validateEmployee(employeeId, res)) {
            return;
        }

        const period = getPayPeriod();
        const shifts = await pool.query(
            `SELECT ShiftID, ClockIn, ClockOut,
                    DATE_FORMAT(ClockIn, '%W, %b %e, %Y') AS WorkDay,
                    DATE_FORMAT(ClockIn, '%l:%i %p') AS ClockInDisplay,
                    DATE_FORMAT(ClockOut, '%l:%i %p') AS ClockOutDisplay
             FROM TimeClock
             WHERE PersonID = ?
               AND ClockIn < ?
               AND (ClockOut IS NULL OR ClockOut > ?)
             ORDER BY ClockIn DESC, ShiftID DESC`,
            [employeeId, period.endExclusiveSql, period.startSql]
        );

        const breaks = await pool.query(
            `SELECT br.ShiftID, br.BreakStart, br.BreakEnd,
                    DATE_FORMAT(br.BreakStart, '%b %e, %Y %l:%i %p') AS BreakStartDisplay,
                    DATE_FORMAT(br.BreakEnd, '%b %e, %Y %l:%i %p') AS BreakEndDisplay
             FROM \`Break\` br
             JOIN TimeClock tc ON tc.ShiftID = br.ShiftID
             WHERE tc.PersonID = ?
               AND br.NurseID = ?
               AND tc.ClockIn < ?
               AND (tc.ClockOut IS NULL OR tc.ClockOut > ?)
               AND br.BreakStart < ?
               AND (br.BreakEnd IS NULL OR br.BreakEnd > ?)
             ORDER BY br.BreakStart`,
            [
                employeeId,
                employeeId,
                period.endExclusiveSql,
                period.startSql,
                period.endExclusiveSql,
                period.startSql
            ]
        );

        const now = Date.now();
        const periodStart = period.startTimestamp;
        const periodEnd = Math.min(period.endExclusiveTimestamp, now);
        const breaksByShift = new Map();
        breaks.forEach((breakRecord) => {
            const shiftBreaks = breaksByShift.get(Number(breakRecord.ShiftID)) || [];
            shiftBreaks.push(breakRecord);
            breaksByShift.set(Number(breakRecord.ShiftID), shiftBreaks);
        });

        let totalWorkMs = 0;
        let totalBreakMs = 0;
        const shiftSummaries = shifts.map((shift) => {
            const clockInMs = getTimestamp(shift.ClockIn);
            const clockOutMs = getTimestamp(shift.ClockOut);
            const shiftStart = Math.max(clockInMs ?? periodStart, periodStart);
            const shiftEnd = Math.min(clockOutMs ?? now, periodEnd);
            const shiftDurationMs = Math.max(0, shiftEnd - shiftStart);
            let shiftBreakMs = 0;

            const shiftBreakSummaries = (breaksByShift.get(Number(shift.ShiftID)) || [])
                .map((breakRecord) => {
                    const breakStartMs = getTimestamp(breakRecord.BreakStart);
                    const breakEndMs = getTimestamp(breakRecord.BreakEnd);
                    const clippedStart = Math.max(breakStartMs ?? shiftStart, shiftStart);
                    const clippedEnd = Math.min(breakEndMs ?? now, shiftEnd);
                    const durationMs = Math.max(0, clippedEnd - clippedStart);
                    shiftBreakMs += durationMs;
                    return {
                        start: breakRecord.BreakStartDisplay,
                        end: breakRecord.BreakEndDisplay || 'In progress',
                        hours: hoursFromMilliseconds(durationMs)
                    };
                });

            shiftBreakMs = Math.min(shiftBreakMs, shiftDurationMs);
            const workMs = Math.max(0, shiftDurationMs - shiftBreakMs);
            totalBreakMs += shiftBreakMs;
            totalWorkMs += workMs;

            return {
                shiftId: Number(shift.ShiftID),
                workDay: shift.WorkDay,
                clockIn: shift.ClockInDisplay,
                clockOut: shift.ClockOutDisplay || 'In progress',
                workHours: hoursFromMilliseconds(workMs),
                breakHours: hoursFromMilliseconds(shiftBreakMs),
                breaks: shiftBreakSummaries
            };
        });

        res.json({
            periodLabel: period.label,
            totalWorkHours: hoursFromMilliseconds(totalWorkMs),
            totalBreakHours: hoursFromMilliseconds(totalBreakMs),
            shifts: shiftSummaries
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Unable to load the biweekly time summary.' });
    }
});


// get clock in status
router.get('/:employeeId', async (req, res) => {
    const employeeId = Number(req.params.employeeId);

    try {
        if (!await validateEmployee(employeeId, res)) {
            return;
        }

        const result = await pool.query(`
            SELECT ShiftID, PersonID, ClockIn, ClockOut
            FROM TimeClock
            WHERE PersonID = ?
            ORDER BY ShiftID DESC
            LIMIT 1
        `, [employeeId]);

        if (result.length === 0) {
            return res.status(200).json({
                clockedIn: false,
                onBreak: false
            });
        }

        const shift = result[0];
        const breaks = await pool.query(
            `SELECT BreakStart, BreakEnd
             FROM \`Break\`
             WHERE ShiftID = ? AND NurseID = ?
             ORDER BY BreakID DESC
             LIMIT 1`,
            [shift.ShiftID, employeeId]
        );
        const latestBreak = breaks[0];

        res.status(200).json({
            shiftId: Number(shift.ShiftID),
            clockedIn: shift.ClockOut === null,
            onBreak: shift.ClockOut === null && latestBreak?.BreakEnd === null,
            clockInTime: shift.ClockIn,
            clockOutTime: shift.ClockOut,
            breakStartTime: latestBreak?.BreakStart || null,
            breakEndTime: latestBreak?.BreakEnd || null
        });

    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Unable to load time clock status.' });
    }
});

module.exports = router;
