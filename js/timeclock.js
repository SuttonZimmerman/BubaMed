// Time Clock JavaScript

const API_BASE_URL = "/api/timeclock";

// Get HTML elements
const clockInButton = document.getElementById("clockInButton");
const clockOutButton = document.getElementById("clockOutButton");
const startBreakButton = document.getElementById("startBreakButton");
const endBreakButton = document.getElementById("endBreakButton");

const statusText = document.getElementById("statusText");
const clockInTime = document.getElementById("clockInTime");
const clockOutTime = document.getElementById("clockOutTime");
const currentTime = document.getElementById("currentTime");
const message = document.getElementById("message");

// Format date and time
function formatDateTime(date) {
    return new Date(date).toLocaleString();
}

// Display messages
function showMessage(text, error = false) {
    message.textContent = text;
    message.style.color = error ? "#a33b35" : "#23766d";
}

// Update current time every second
function updateCurrentTime() {
    currentTime.textContent = new Date().toLocaleTimeString();
}

setInterval(updateCurrentTime, 1000);
updateCurrentTime();


// CLOCK IN
async function clockIn() {
    const employeeId = sessionStorage.getItem("bubamedPersonId") || "1";

    try {
        const response = await fetch(`${API_BASE_URL}/clock-in`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ employeeId })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error);
        }

        statusText.textContent = "Clocked In";
        clockInTime.textContent = formatDateTime(data.clockInTime);
        clockOutTime.textContent = "—";

        showMessage("Successfully clocked in!");

    } catch (error) {
        showMessage(error.message, true);
    }
}


// CLOCK OUT
async function clockOut() {
    const employeeId = sessionStorage.getItem("bubamedPersonId") || "1";

    try {
        const response = await fetch(`${API_BASE_URL}/clock-out`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ employeeId })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error);
        }

        statusText.textContent = "Clocked Out";
        clockOutTime.textContent = formatDateTime(data.clockOutTime);

        showMessage("Successfully clocked out!");

    } catch (error) {
        showMessage(error.message, true);
    }
}


// BUTTON EVENTS
clockInButton.addEventListener("click", clockIn);
clockOutButton.addEventListener("click", clockOut);

startBreakButton?.addEventListener("click", () => {
    statusText.textContent = "On Break";
    showMessage("Break started successfully!");
});

endBreakButton?.addEventListener("click", () => {
    statusText.textContent = "Available";
    showMessage("Break ended successfully!");
});
