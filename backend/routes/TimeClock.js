// Time Clock Routes

//Clock IN
router.post('/clock-in', async (req, res) => {
    const { employeeId } = req.body;

    try {
        const result = await pool.query(`
            INSERT INTO TimeClock (EmployeeID, ClockInTime)
            VALUES (?, ?)`, [employeeId, new Date()]);
        res.status(201).json({ id: result.insertId, employeeId, clockInTime: new Date() });
    }
    catch (err) {
        res.status(500).json({ error: err.message });
    }
});

//Clock OUT
router.post('/clock-out', async (req, res) => {
    const { employeeId } = req.body;
    
    try {
        const result = await pool.query(`
            UPDATE TimeClock
            SET ClockOutTime = ?
            WHERE EmployeeID = ? AND ClockOutTime IS NULL`, [new Date(), employeeId]);
        
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'No active clock-in found for this employee' });
        }

        res.status(200).json({ message: 'Clock-out successful', employeeId, clockOutTime: new Date() });
    }
    catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;

//update clock-in and clock-out times
router.put('/update', async (req, res) => {
    const { employeeId, clockInTime, clockOutTime } = req.body;
    
    try {
        const result = await pool.query(`
            UPDATE TimeClock
            SET ClockInTime = COALESCE(?, ClockInTime), ClockOutTime = COALESCE(?, ClockOutTime)
            WHERE EmployeeID = ? AND ClockOutTime IS NULL`, [clockInTime, clockOutTime, employeeId]);

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'No active clock-in found for this employee' });
        }

        res.status(200).json({ message: 'Time updated successfully', employeeId, clockInTime, clockOutTime });
    }
    catch (err) {
        res.status(500).json({ error: err.message });
    }
}
);