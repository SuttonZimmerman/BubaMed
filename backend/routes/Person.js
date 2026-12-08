const express = require('express');
const router = express.Router();
const pool = require('../database');

// Get all persons
router.get('/', async (req, res) => {
    try {
        const rows = await pool.query('SELECT * FROM Person');
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get a person by ID
router.get('/:id', async (req, res) => {
    try {
        const rows = await pool.query('SELECT * FROM Person WHERE PersonID = ?', [req.params.id]);
        if (rows.length === 0) {
            return res.status(404).json({ error: 'Person not found' });
        }
        res.json(rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});


const bcrypt = require('bcryptjs');

// Create a new patient
router.post('/', async (req, res) => {
    const body = req.body || {};
    const Name = typeof body.Name === 'string' ? body.Name.trim() : '';
    const Email = typeof body.Email === 'string' ? body.Email.trim().toLowerCase() : '';
    const Password = typeof body.Password === 'string' ? body.Password : '';

    if (!Name || Name.length > 255) {
        return res.status(400).json({ error: 'Enter a name of 1 to 255 characters.' });
    }
    if (Email.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(Email)) {
        return res.status(400).json({ error: 'Enter a valid email address.' });
    }
    if (Password.length < 8 || Buffer.byteLength(Password, 'utf8') > 72) {
        return res.status(400).json({ error: 'Password must be at least 8 characters and no more than 72 bytes.' });
    }

    try {
        const existing = await pool.query(
            'SELECT PersonID FROM Persons WHERE Email = ? LIMIT 1',
            [Email]
        );
        if (existing.length > 0) {
            return res.status(409).json({ error: 'An account with that email already exists.' });
        }

        const hashedPassword = await bcrypt.hash(Password, 10);
        const RoleCode = '100';
        const result = await pool.query(
            `INSERT INTO Persons (Name, Email, Password, RoleCode)
             VALUES (?, ?, ?, ?)`,
            [Name, Email, hashedPassword, RoleCode]
        );

        res.status(201).json({
            PersonID: Number(result.insertId),
            Name,
            Email,
            RoleCode
        });

    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Unable to create the account.' });
    }
});

// Login
router.post('/login', async (req, res) => {
    const { Email, Password } = req.body;

    try {
        // Check if the user exists
        const rows = await pool.query('SELECT * FROM Persons WHERE Email = ?', [Email]);
        if (rows.length === 0) {
            return res.status(404).json({ error: 'User not found' });
        }
        
        //Password Check
        const user = rows[0];
        const isMatch = await bcrypt.compare(Password, user.Password);
        if (!isMatch) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        // Successful login
        res.json({ message: 'Login successful', user: { PersonID: user.PersonID, Name: user.Name, Email: user.Email, PhoneNum: user.PhoneNum, RoleCode: user.RoleCode } });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: err.message });
    }
});

// Update a person by ID
router.put('/:id', async (req, res) => {
    const { Name, Email, Password, PhoneNum } = req.body;

    try {
        // Hash the password if it's provided
        let hashedPassword;
        if (Password) {
            hashedPassword = await bcrypt.hash(Password, 10);
        }

        const result = await pool.query(
            `UPDATE Persons SET Name = ?, Email = ?, Password = COALESCE(?, Password), PhoneNum = ? WHERE PersonID = ?`,
            [Name, Email, hashedPassword, PhoneNum, req.params.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Person not found' });
        }

        res.json({ message: 'Person updated successfully' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: err.message });
    }
});

// Search for persons by role
router.get('/search/:role', async (req, res) => {
    try {
        const rows = await pool.query('SELECT * FROM Persons WHERE RoleCode = ?', [req.params.role]);
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;   