
const auth = window.auth;
const db = window.db;

// --- GLOBAL STATE ---
let currentUserData = null; 

// --- UTILITY FUNCTIONS ---
function showAlert(message, isError = false) {
    console.log(isError ? `ERROR: ${message}` : `INFO: ${message}`);
    alert(message);
}

function toggleView(isAuthenticated) {
    document.getElementById('auth-box').style.display = isAuthenticated ? 'none' : 'block';
    document.getElementById('dashboard').style.display = isAuthenticated ? 'flex' : 'none';
}

// --- PRELOADER & THEME TOGGLE (UI FUNCTIONS) ---

window.addEventListener('load', () => {
    setTimeout(() => {
        const loader = document.getElementById('loader');
        if (loader) {
            loader.style.opacity = '0';
            loader.style.visibility = 'hidden';
        }
    }, 500); 
});

document.getElementById('theme-toggle').addEventListener('click', () => {
    document.body.classList.toggle('dark-mode');
    const isDarkMode = document.body.classList.contains('dark-mode');
    localStorage.setItem('theme', isDarkMode ? 'dark' : 'light');
    document.getElementById('theme-toggle').innerHTML = isDarkMode ? '<i class="fas fa-sun"></i>' : '<i class="fas fa-moon"></i>';
});

(function applyTheme() {
    const savedTheme = localStorage.getItem('theme');
    const toggleButton = document.getElementById('theme-toggle');
    if (savedTheme === 'dark') {
        document.body.classList.add('dark-mode');
        if (toggleButton) toggleButton.innerHTML = '<i class="fas fa-sun"></i>';
    } else {
        if (toggleButton) toggleButton.innerHTML = '<i class="fas fa-moon"></i>';
    }
})();

// --- AUTHENTICATION UI LOGIC ---

window.toggleAuth = function(mode) {
    document.getElementById('sign-in-box').style.display = (mode === 'signin') ? 'block' : 'none';
    document.getElementById('sign-up-box').style.display = (mode === 'signup') ? 'block' : 'none';
    document.getElementById('auth-title').textContent = (mode === 'signin') ? 'Sign In' : 'Create Account';
}

// --- FIREBASE AUTH FUNCTIONS ---

window.signUp = async function() {
    const name = document.getElementById('su-name').value.trim();
    const email = document.getElementById('su-email').value.trim();
    const password = document.getElementById('su-password').value.trim();

    if (!auth) return showAlert('Firebase Auth service not ready. Check firebase-config.js.', true);
    if (!name || !email || !password || password.length < 6) {
        return showAlert('Please fill in all fields (password must be 6+ chars).', true);
    }

    try {
        const userCredential = await auth.createUserWithEmailAndPassword(email, password);
        const user = userCredential.user;

        // Uses 'userId' (lowercase d) for the USERS collection (Standard practice)
        await db.collection('users').doc(user.uid).set({
            name: name,
            email: email,
            role: 'patient'
        });

        showAlert('Account created successfully!');
    } catch (error) {
        console.error("Sign Up Error:", error);
        showAlert(`Failed to create account: ${error.message}`, true);
    }
}

window.signIn = async function() {
    const email = document.getElementById('si-email').value.trim();
    const password = document.getElementById('si-password').value.trim();

    if (!auth) return showAlert('Firebase Auth service not ready. Check firebase-config.js.', true);
    if (!email || !password) {
        return showAlert('Please enter your email and password.', true);
    }

    try {
        await auth.signInWithEmailAndPassword(email, password);
        showAlert('Successfully signed in!');
    } catch (error) {
        console.error("Sign In Error:", error);
        showAlert(`Login failed: ${error.message}`, true);
    }
}

window.logout = function() {
    if (!auth) return;
    auth.signOut().then(() => {
        showAlert('You have been logged out.');
    }).catch((error) => {
        console.error("Logout Error:", error);
        showAlert('Failed to logout. Please try again.', true);
    });
}

// --- DASHBOARD UI LOGIC ---

function updateDashboard(userData) {
    currentUserData = userData;

    document.getElementById('user-name').textContent = userData.name;
    document.getElementById('header-user-name').textContent = userData.name; // For the header bar
    document.getElementById('p-name').textContent = userData.name;
    document.getElementById('p-email').textContent = userData.email;
    
    // Always start at home page
    openPage('home');
    loadAppointments(auth.currentUser.uid);
}

window.openPage = function(pageId) {
    const pages = document.querySelectorAll('.page');
    pages.forEach(page => { page.style.display = 'none'; });
    
    const targetPage = document.getElementById(pageId);
    if(targetPage) { targetPage.style.display = 'block'; } 
    
    // Update sidebar active state and header title
    document.querySelectorAll('.sidebar li').forEach(li => li.classList.remove('active'));
    const activeLi = document.querySelector(`.sidebar li[data-page="${pageId}"]`);
    if(activeLi) activeLi.classList.add('active');

    const titleMap = {
        'home': 'Home',
        'profile': 'Your Profile',
        'doctors': 'Our Specialists',
        'appointment': 'Book Appointment',
        'myAppointments': 'Your Appointments'
    };
    document.getElementById('current-page-title').textContent = titleMap[pageId] || 'Dashboard';
}

// --- FIREBASE APPOINTMENT FUNCTIONS ---

window.bookAppointment = async function() {
    if (!db || !auth.currentUser) return showAlert('System error: Database or User not ready.', true);

    const doctor = document.getElementById('doctor').value;
    const date = document.getElementById('date').value;
    const time = document.getElementById('time').value;
    const userId = auth.currentUser.uid;
    const userName = currentUserData.name;

    if (!doctor || !date || !time) {
        return showAlert('Please select a doctor, date, and time.', true);
    }
    
    const appointmentDateTime = new Date(`${date}T${time}`);
    if (appointmentDateTime <= new Date()) {
        return showAlert('Please select a future date and time for your appointment.', true);
    }

    try {

        await db.collection('appointments').add({
            userID: userId, 
            userName: userName,
            doctor: doctor,
            date: date,
            time: time,
            timestamp: firebase.firestore.FieldValue.serverTimestamp(),
            status: 'Pending'
        });

        showAlert(`Appointment with ${doctor} on ${date} at ${time} booked successfully!`);
        
        document.getElementById('doctor').value = "";
        document.getElementById('date').value = "";
        document.getElementById('time').value = "";
        openPage('myAppointments');
        
    } catch (error) {
        console.error("Booking Error:", error);
        showAlert(`Failed to book appointment: ${error.message}`, true);
    }
}

function loadAppointments(userId) {
    const appointmentList = document.getElementById('appointment-list');
    if (!db) {
        appointmentList.innerHTML = '<p style="padding: 15px; color: red;">Database service is unavailable.</p>';
        return;
    }

    db.collection('appointments')
        .where('userID', '==', userId) 
        .orderBy('timestamp', 'desc')
        .onSnapshot(snapshot => {
            appointmentList.innerHTML = ''; 

            if (snapshot.empty) {
                appointmentList.innerHTML = '<p class="info-message">You have no booked appointments.</p>';
                return;
            }

            snapshot.forEach(doc => {
                const appointment = doc.data();
                const appointmentId = doc.id;
                
                const listItem = document.createElement('li');
                
                // Determine status color and text
                let statusColor, statusText;
                switch (appointment.status) {
                    case 'Cancelled':
                        statusColor = '#dc3545'; // Danger
                        statusText = '<i class="fas fa-times-circle"></i> Cancelled';
                        listItem.style.borderLeftColor = statusColor;
                        break;
                    case 'Confirmed':
                        statusColor = '#28a745'; // Success
                        statusText = '<i class="fas fa-check-circle"></i> Confirmed';
                        listItem.style.borderLeftColor = statusColor;
                        break;
                    default:
                        statusColor = '#ffc107'; // Warning
                        statusText = '<i class="fas fa-hourglass-half"></i> Pending';
                        listItem.style.borderLeftColor = statusColor;
                }
                
                listItem.innerHTML = `
                    <div>
                        <strong>Doctor:</strong> ${appointment.doctor}<br>
                        <strong>Date/Time:</strong> ${appointment.date} at ${appointment.time}<br>
                        <strong>Status:</strong> <span style="font-weight: bold; color: ${statusColor};">${statusText}</span>
                    </div>
                `;

                if (appointment.status !== 'Cancelled') {
                    const cancelButton = document.createElement('button');
                    cancelButton.textContent = 'Cancel Appointment';
                    cancelButton.className = 'btn small-btn cancel-btn';
                    cancelButton.onclick = () => cancelAppointment(appointmentId);
                    listItem.appendChild(cancelButton);
                }

                appointmentList.appendChild(listItem);
            });
        }, error => {
            console.error("Error listening to appointments:", error);
            appointmentList.innerHTML = '<p style="padding: 15px; color: red;">Failed to load appointments. (Check Firebase Security Rules)</p>';
        });
}

async function cancelAppointment(appointmentId) {
    if (!db) return;
    if (!confirm('Are you sure you want to cancel this appointment?')) {
        return;
    }

    try {
        await db.collection('appointments').doc(appointmentId).update({
            status: 'Cancelled'
        });

        showAlert('Appointment has been successfully cancelled.');
    } catch (error) {
        console.error("Cancellation Error:", error);
        showAlert(`Failed to cancel appointment: ${error.message}`, true);
    }
}

// --- FIREBASE AUTH STATE LISTENER (THE CORE LOGIC) ---

if (typeof auth !== 'undefined') {
    auth.onAuthStateChanged(async (user) => {
        if (user) {
            toggleView(true);
            try {
                const userDoc = await db.collection('users').doc(user.uid).get();
                if (userDoc.exists) {
                    updateDashboard(userDoc.data());
                } else {
                    console.error("User data not found in Firestore!");
                    await auth.signOut();
                }
            } catch (error) {
                console.error("Error fetching user data:", error);
                showAlert('Failed to load user data. Please try again.', true);
                await auth.signOut();
            }

        } else {
            toggleView(false);
            currentUserData = null; 
            if (document.getElementById('si-email')) document.getElementById('si-email').value = '';
            if (document.getElementById('si-password')) document.getElementById('si-password').value = '';
            toggleAuth('signin');
        }
    });
} else {
    document.addEventListener('DOMContentLoaded', () => {
        showAlert("Fatal Error: Firebase services are not available. Check firebase-config.js.", true);
        toggleView(false); 
    });
}