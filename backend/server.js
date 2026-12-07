const express = require('express');
const path = require('path');

const app = express();
const PORT = 3000;

app.use(express.json());

app.use((req, res, next) => {
    console.log("Request received:", req.method, req.url);
    next();
});

const timeClockRoutes = require('./routes/TimeClock');
app.use('/api/timeclock', timeClockRoutes);

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../index.html'));
});

app.get('/timeclock.js', (req, res) => {
    res.sendFile(path.join(__dirname, '../timeclock.js'));
});

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});