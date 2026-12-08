const express = require('express');
const router = express.Router();
const pool = require('../database');

const allowedRoleCodes = ['100', '101', '199'];

async function getRoleCode(personId) {
    const rows = await pool.query(
        'SELECT RoleCode FROM Persons WHERE PersonID = ?',
        [personId]
    );
    return rows[0]?.RoleCode;
}

function isAdministrator(roleCode) {
    return Number(roleCode) >= 199;
}

function respondWithAuthorizationError(roleCode, res) {
    if (roleCode === undefined) {
        res.status(401).json({ error: 'Administrator account not found.' });
        return true;
    }
    if (!isAdministrator(roleCode)) {
        res.status(403).json({ error: 'Only administrators can manage people.' });
        return true;
    }
    return false;
}

router.get('/', async (req, res) => {
    const administratorId = Number(req.query.administratorId);
    if (!Number.isSafeInteger(administratorId) || administratorId < 1) {
        return res.status(401).json({ error: 'Sign in as an administrator.' });
    }

    try {
        const roleCode = await getRoleCode(administratorId);
        if (respondWithAuthorizationError(roleCode, res)) {
            return;
        }

        const [people, roles] = await Promise.all([
            pool.query(
                `SELECT p.PersonID, p.Name, p.Email, p.RoleCode, r.RoleName
                 FROM Persons p
                 LEFT JOIN Roles r ON r.RoleCode = p.RoleCode
                 ORDER BY p.Name, p.PersonID`
            ),
            pool.query(
                'SELECT RoleCode, RoleName FROM Roles WHERE RoleCode IN (?, ?, ?) ORDER BY RoleCode',
                allowedRoleCodes
            )
        ]);
        if (roles.length !== allowedRoleCodes.length) {
            throw new Error('One or more supported roles are missing from the Roles table.');
        }

        res.json({ people, roles });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Unable to load people and roles.' });
    }
});

router.patch('/:personId', async (req, res) => {
    const personId = Number(req.params.personId);
    const body = req.body || {};
    const administratorId = Number(body.administratorId);
    const newRoleCode = typeof body.roleCode === 'string'
        ? body.roleCode
        : String(body.roleCode ?? '');

    if (!Number.isSafeInteger(personId) || personId < 1) {
        return res.status(400).json({ error: 'Invalid person ID.' });
    }
    if (!Number.isSafeInteger(administratorId) || administratorId < 1) {
        return res.status(401).json({ error: 'Sign in as an administrator.' });
    }
    if (!allowedRoleCodes.includes(newRoleCode)) {
        return res.status(400).json({ error: 'Choose Admin, Nurse, or Patient.' });
    }

    let connection;
    let transactionStarted = false;
    try {
        connection = await pool.getConnection();
        await connection.beginTransaction();
        transactionStarted = true;

        const administrators = await connection.query(
            'SELECT PersonID FROM Persons WHERE RoleCode = ? ORDER BY PersonID FOR UPDATE',
            ['199']
        );
        const [administrator] = await connection.query(
            'SELECT RoleCode FROM Persons WHERE PersonID = ? FOR UPDATE',
            [administratorId]
        );
        if (respondWithAuthorizationError(administrator?.RoleCode, res)) {
            await connection.rollback();
            transactionStarted = false;
            return;
        }

        const [person] = await connection.query(
            'SELECT RoleCode FROM Persons WHERE PersonID = ? FOR UPDATE',
            [personId]
        );
        if (!person) {
            await connection.rollback();
            transactionStarted = false;
            return res.status(404).json({ error: 'Person not found.' });
        }
        if (String(person.RoleCode) === newRoleCode) {
            await connection.commit();
            transactionStarted = false;
            return res.json({
                message: 'The person already has that role.',
                PersonID: personId,
                RoleCode: newRoleCode
            });
        }
        if (personId === administratorId) {
            await connection.rollback();
            transactionStarted = false;
            return res.status(409).json({ error: 'You cannot change your own administrator role.' });
        }
        if (String(person.RoleCode) === '199' && newRoleCode !== '199' &&
            administrators.length <= 1) {
            await connection.rollback();
            transactionStarted = false;
            return res.status(409).json({ error: 'The last administrator cannot be demoted.' });
        }

        await connection.query(
            'UPDATE Persons SET RoleCode = ? WHERE PersonID = ?',
            [newRoleCode, personId]
        );
        await connection.commit();
        transactionStarted = false;

        res.json({
            message: 'Role updated successfully.',
            PersonID: personId,
            RoleCode: newRoleCode
        });
    } catch (err) {
        if (transactionStarted) {
            try {
                await connection.rollback();
            } catch (rollbackError) {
                console.error(rollbackError);
            }
        }
        console.error(err);
        res.status(500).json({ error: 'Unable to update the person role.' });
    } finally {
        connection?.release();
    }
});

module.exports = router;
