const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const frontendDir = path.join(__dirname, '..');

app.use(express.json());

app.use((req, res, next) => {
    console.log("Request received:", req.method, req.url);
    next();
});

app.use('/css', express.static(path.join(frontendDir, 'css')));
app.use('/js', express.static(path.join(frontendDir, 'js')));

const timeClockRoutes = require('./routes/TimeClock');
app.use('/api/timeclock', timeClockRoutes);

const breakRoutes = require('./routes/Break');
app.use('/api/breaks', breakRoutes);

const personRoutes = require('./routes/Person');
app.use('/api/persons', personRoutes);

const adminPeopleRoutes = require('./routes/AdminPeople');
app.use('/api/admin/people', adminPeopleRoutes);

const patientMedicationRoutes = require('./routes/PatientMedications');
app.use('/api/medications', patientMedicationRoutes);

const patientScheduleRoutes = require('./routes/PatientSchedule');
app.use('/api/schedules', patientScheduleRoutes);

const patientTestRoutes = require('./routes/PatientTest');
app.use('/api/checkups', patientTestRoutes);

app.get('/', (req, res) => {
    res.sendFile(path.join(frontendDir, 'index.html'));
});

const pages = new Set([
    'index.html',
    'signup.html',
    'login.html',
    'schedule.html',
    'medication.html',
    'checkup.html',
    'admin-people.html',
    'timeclock.html'
]);

app.get('/:page', (req, res, next) => {
    if (!pages.has(req.params.page)) {
        return next();
    }

    res.sendFile(path.join(frontendDir, req.params.page));
});

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});