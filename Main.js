// 1. DATABASE INITIALIZATION & HELPERS
const initDB = () => {
    if(!localStorage.getItem('db_v2_buses')) {
        localStorage.setItem('db_v2_buses', JSON.stringify([]));
        localStorage.setItem('db_v2_routes', JSON.stringify([]));
        localStorage.setItem('db_v2_tickets', JSON.stringify([]));
        localStorage.setItem('db_v2_feedback', JSON.stringify([]));
        localStorage.setItem('db_v2_maintenance', JSON.stringify([])); 
        localStorage.setItem('db_v2_tourist', JSON.stringify([]));
    }
};

initDB();

window.mltCache = {};

function getDB(key) {

    if (window.mltCache && window.mltCache[key]) {

        return JSON.parse(JSON.stringify(window.mltCache[key]));
    }
    
    try {
        let rawData = localStorage.getItem(key);
        if (!rawData || rawData === "undefined" || rawData === "null") rawData = "[]";
        
        let data = JSON.parse(rawData);
        if (!Array.isArray(data)) data = [];
        
        window.mltCache[key] = data; 
        
        // Return a safe photocopy
        return JSON.parse(JSON.stringify(data));
    } catch (e) {
        window.mltCache[key] = [];
        return [];
    }
}
function setDB(key, data, isUserAction = false) {
    if (!window.mltCache) window.mltCache = {};
    window.mltCache[key] = data;
    
    // 2. Backup to the phone's local storage
    localStorage.setItem(key, JSON.stringify(data));
    

    if (isUserAction === true && window.db) { 
        try {
            console.log(`📡 [UPLOAD] Sending ${key} to Cloud...`);

            if (window.fs && typeof window.fs.setDoc === 'function') {
                window.fs.setDoc(window.fs.doc(window.db, "MLT_Database", key), { value: data })
                    .catch(err => console.error("Firebase Sync Error: ", err));
            } 

            else if (typeof window.db.collection === 'function') {
                window.db.collection("MLT_Database").doc(key).set({ value: data })
                    .catch(err => console.error("Firebase Sync Error: ", err));
            }
        } catch (e) {
            console.error("Firebase Write Failed: ", e);
        }
    } else {

        console.log(`🏠 [LOCAL ONLY] ${key} saved locally. Cloud is safe.`);
    }
}


let currentUser = null;
let currentAuthMode = 'passenger';


// 2. AUTHENTICATION & NAVIGATION LOGIC
function toggleTheme() {
    const body = document.body;
    body.classList.toggle('dark-mode');
    
    
    if (body.classList.contains('dark-mode')) {
        localStorage.setItem('smartbus_theme', 'dark');
    } else {
        localStorage.setItem('smartbus_theme', 'light');
    }
    
    const icon = document.getElementById('theme-icon');
    if (icon) {
        icon.className = body.classList.contains('dark-mode') ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
        icon.style.color = body.classList.contains('dark-mode') ? '#fbbf24' : '#f8fafc'; 
    }
}

function initTheme() {
    if (localStorage.getItem('smartbus_theme') === 'dark') {
        document.body.classList.add('dark-mode');
    }
}

initTheme();

function setAuthMode(e, mode) {
    currentAuthMode = mode;
    
    document.querySelectorAll('.auth-tabs button')
        .forEach(btn => btn.classList.remove('active'));
    

    if (e && e.currentTarget) {
        e.currentTarget.classList.add('active');
    }
    
    const emailInput = document.getElementById('auth-email');
    if (!emailInput) return;
    
    if (mode === 'admin') emailInput.placeholder = "Admin Username";
    else if (mode === 'conductor') emailInput.placeholder = "Conductor ID";
    else emailInput.placeholder = "Passenger Username";
}
function toggleSignUpMode() {

    if (typeof isSignUpMode === 'undefined') {
        window.isSignUpMode = false; 
    }
    
    isSignUpMode = !isSignUpMode;
    

    const signupFields = document.getElementById('signup-fields');
    const btn = document.getElementById('auth-btn');
    const toggleText = document.getElementById('toggle-text');
    const toggleLink = document.getElementById('toggle-link');
    const title = document.getElementById('auth-title');
    const labelUser = document.getElementById('label-username');
    const labelPass = document.getElementById('label-password');

    if (isSignUpMode) {
        if (signupFields) signupFields.classList.remove('hidden');
        if (btn) btn.innerText = 'CREATE ACCOUNT';
        if (title) title.innerText = 'JOIN SMART-BUS';
        if (toggleText) toggleText.innerText = "Already have an account?";
        if (toggleLink) toggleLink.innerText = "Login Now";
        

        if (labelUser) labelUser.innerText = "Set Username";
        if (labelPass) labelPass.innerText = "Set Password";
        
        currentAuthMode = 'passenger';
        document.querySelectorAll('.auth-tabs button').forEach(b => b.classList.remove('active'));
        
        const tabPassenger = document.getElementById('tab-passenger');
        if (tabPassenger) tabPassenger.classList.add('active');
        
        const tabConductor = document.getElementById('tab-conductor');
        const tabAdmin = document.getElementById('tab-admin');
        if (tabConductor) tabConductor.style.display = 'none';
        if (tabAdmin) tabAdmin.style.display = 'none';
        
    } else {
        if (signupFields) signupFields.classList.add('hidden');
        if (btn) btn.innerText = 'SECURE LOGIN';
        if (title) title.innerText = 'WELCOME BACK';
        if (toggleText) toggleText.innerText = "Don't have an account?";
        if (toggleLink) toggleLink.innerText = "Create Account";
        

        if (labelUser) labelUser.innerText = "Username / ID";
        if (labelPass) labelPass.innerText = "Password ";
        
        const tabConductor = document.getElementById('tab-conductor');
        const tabAdmin = document.getElementById('tab-admin');
        if (tabConductor) tabConductor.style.display = 'block';
        if (tabAdmin) tabAdmin.style.display = 'block';
    }
}
// ==========================================
// 🚀 THE MASTER CLOUD BOOTLOADER (FIXED SCOPE)
// ==========================================

window.downloadEverything = async function(isSync = false) {
    console.log(isSync ? "🔄 STARTING BACKGROUND SYNC..." : "☁️ STARTING CLOUD DOWNLOAD...");
    

    if (!isSync) {
        const contentArea = currentUser.role === 'admin' ? 'a-content' : (currentUser.role === 'conductor' ? 'c-content' : 'p-content');
        const contentDiv = document.getElementById(contentArea);
        
        if (contentDiv) {
            contentDiv.innerHTML = `
                <div style="height: 80vh; display: flex; flex-direction: column; justify-content: center; align-items: center;">
                    <div style="width: 50px; height: 50px; border: 4px solid #cbd5e1; border-top-color: #3b82f6; border-radius: 50%; animation: spin 1s linear infinite; margin-bottom: 20px;"></div>
                    <h2 style="margin: 0; color: #0f172a; font-size: 20px;">Syncing with Cloud...</h2>
                    <p style="margin: 5px 0 0 0; color: #64748b; font-size: 13px; font-weight: bold;">Downloading latest system data</p>
                </div>
                <style>@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }</style>
            `;
        }
    } else {


    }

    const allDatabases = [
        'db_v2_buses', 'db_v2_routes', 'db_v2_tickets', 
        'db_v2_feedback', 'db_v2_tourist', 'db_v2_staff', 
        'db_v2_maintenance', 'db_v2_users', 'db_v2_announcements', 'db_v2_settings','db_v4_geo_cache' 
    ];

    if (!localStorage.getItem('smartbus_initialized')) {
        console.log("🚀 FIRST BOOT DETECTED: Wiping any ghost data from the phone...");
        
        for (let key of allDatabases) {
            localStorage.removeItem(key);
            if (window.mltCache) window.mltCache[key] = []; 
        }
        
        localStorage.setItem('smartbus_initialized', 'true');
        console.log("🧹 Phone is clean and tagged!");
    } else {
        console.log("✅ Phone already initialized. Skipping the wipe.");
    }
    
    let successCount = 0;

    for (let key of allDatabases) {
        try {
            let docSnap;
            if (typeof window.db.collection === 'function') {
                docSnap = await window.db.collection("MLT_Database").doc(key).get();
            } else if (window.fs && typeof window.fs.getDoc === 'function') {
                docSnap = await window.fs.getDoc(window.fs.doc(window.db, "MLT_Database", key));
            }
            
            const exists = typeof docSnap.exists === 'function' ? docSnap.exists() : docSnap.exists;
            
            if (docSnap && exists) {
                let cloudData = docSnap.data().value;
                
                if (Array.isArray(cloudData)) {
                    console.log(`✅ ${key} Downloaded: ${cloudData.length} items found!`);
                } else {
                    console.log(`✅ ${key} Downloaded: (Data is an Object)`);
                }
                
                window.mltCache[key] = cloudData || [];
                localStorage.setItem(key, JSON.stringify(cloudData || []));
                successCount++;
            }
        } catch (err) {
            console.error(`❌ FIREBASE BLOCKED DOWNLOAD FOR ${key}:`, err);
        }
    }
    
    console.log(`🏁 DOWNLOAD COMPLETE! Pulled ${successCount} databases.`);
    
   
    if (!isSync) {
        if (currentUser && currentUser.role === 'admin') {
            if (typeof switchView === 'function') switchView('admin-dashboard');
            if (typeof aNav === 'function') aNav('dashboard'); 
        } else if (currentUser && currentUser.role === 'conductor') {
            if (typeof switchView === 'function') switchView('conductor-dashboard');
            if (typeof cNav === 'function') cNav();
        } else {
            if (typeof switchView === 'function') switchView('passenger-dashboard');
            if (typeof pNav === 'function') pNav('dashboard'); 
        }
    } else {

    }
};

window.onload = function() {
    if (typeof initTheme === 'function') initTheme();
    
    let savedSession = localStorage.getItem('activeSession');
    if (!savedSession) return; 

    currentUser = JSON.parse(savedSession);
    window.currentUser = currentUser; 
    
    const authSection = document.getElementById('auth-section');
    if (authSection) authSection.classList.add('hidden');
    
    function waitForFirebase() {
        if (!window.db) {
            setTimeout(waitForFirebase, 500);
            return;
        }

        window.downloadEverything(false); 
    }

    waitForFirebase();
};



// ==========================================
// 🔐 FLAWLESS CLOUD-SYNCED AUTHENTICATION
// ==========================================
async function processAuth() {
    const idInput = document.getElementById('auth-email');
    const passInput = document.getElementById('auth-pass');
    
    const id = idInput ? idInput.value.trim() : '';
    const pass = passInput ? passInput.value.trim() : '';

    const btn = document.getElementById('auth-btn');
    if (btn) btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Checking Cloud...';



    let users = [];
    let buses = [];
    let settings = { adminUser: 'admin', adminPass: '1234', conductorPass: '1234' }; 

    let cloudFetchSuccess = false;
    if (window.db) {
        try {
            const keysToFetch = ['db_v2_settings', 'db_v2_users', 'db_v2_buses'];
            
            for (let key of keysToFetch) {
                let docSnap;
                if (typeof window.db.collection === 'function') {
                    docSnap = await window.db.collection("MLT_Database").doc(key).get();
                } else if (window.fs && typeof window.fs.getDoc === 'function') {
                    docSnap = await window.fs.getDoc(window.fs.doc(window.db, "MLT_Database", key));
                }
                
                const exists = typeof docSnap.exists === 'function' ? docSnap.exists() : docSnap.exists;
                if (docSnap && exists) {
                    let cloudData = docSnap.data().value;
                    
                    if (key === 'db_v2_users') users = cloudData || [];
                    if (key === 'db_v2_buses') buses = cloudData || [];
                    if (key === 'db_v2_settings' && cloudData && !Array.isArray(cloudData)) settings = cloudData;
                    
                    if (!window.mltCache) window.mltCache = {};
                    window.mltCache[key] = cloudData;
                    localStorage.setItem(key, JSON.stringify(cloudData));
                }
            }
            cloudFetchSuccess = true;
        } catch (err) { console.log("Cloud check failed, using local fallback."); }
    }


    if (!cloudFetchSuccess) {
        try { users = JSON.parse(localStorage.getItem('db_v2_users')) || []; } catch(e) {}
        if (window.mltCache && window.mltCache['db_v2_users']) users = window.mltCache['db_v2_users'];
        
        try { buses = JSON.parse(localStorage.getItem('db_v2_buses')) || []; } catch(e) {}
        if (window.mltCache && window.mltCache['db_v2_buses']) buses = window.mltCache['db_v2_buses'];
    }

    // ==========================================
    // 2. SIGN UP LOGIC
    // ==========================================
    const signupFields = document.getElementById('signup-fields');
    const isActuallySignUp = signupFields && !signupFields.classList.contains('hidden');

    if (isActuallySignUp) {
        const name = document.getElementById('auth-name') ? document.getElementById('auth-name').value.trim() : '';
        const email = document.getElementById('auth-true-email') ? document.getElementById('auth-true-email').value.trim() : '';
        const phone = document.getElementById('auth-phone') ? document.getElementById('auth-phone').value.trim() : '';
        const address = document.getElementById('auth-address') ? document.getElementById('auth-address').value.trim() : '';

        if (!name || !email || !phone || !address || !id || !pass) {
            if (btn) btn.innerHTML = 'SECURE LOGIN';
            return alert("Cannot create account. Please fill all fields.");
        }
        
        if (users.find(u => u.id && u.id.toLowerCase() === id.toLowerCase())) {
            if (btn) btn.innerHTML = 'SECURE LOGIN';
            return alert("Username taken! Please choose another.");
        }

        const newUser = { id, pass, name, email, phone, address, role: 'passenger' };
        users.push(newUser);
        
        if (typeof setDB === 'function') setDB('db_v2_users', users,true);
        else localStorage.setItem ('db_v2_users', JSON.stringify(users));
        
        alert(`Account created successfully!\nWelcome, ${name}!`);
        window.currentUser = newUser;
        
    } else {
        // ==========================================
        // 3. SECURE LOGIN LOGIC
        // ==========================================
        if (!id || !pass) {
            if (btn) btn.innerHTML = 'SECURE LOGIN';
            return alert("❌ Please enter both ID and Password.");
        }

        const mode = typeof currentAuthMode !== 'undefined' ? currentAuthMode : 'passenger';

        if (mode === 'admin') {
            if (id === settings.adminUser && pass === settings.adminPass) {
                window.currentUser = { id: settings.adminUser, role: 'admin', name: 'System Admin', email: 'admin@mlt.com' };
            } else {
                if (btn) btn.innerHTML = 'SECURE LOGIN';
                return alert("❌ Invalid Admin Credentials!");
            }
        } 
        else if (mode === 'conductor') {
            const cid = id.toUpperCase();
            const assignedBus = buses.find(b => b.conductor && b.conductor.toUpperCase() === cid);

            if (!assignedBus) {
                if (btn) btn.innerHTML = 'SECURE LOGIN';
                return alert(`❌ Access Denied: No active bus found for Conductor "${cid}".`);
            }
            if (pass !== settings.conductorPass) {
                if (btn) btn.innerHTML = 'SECURE LOGIN';
                return alert("❌ Invalid Conductor Password!");
            }
            
            window.currentUser = { id: cid, role: 'conductor', name: `Conductor ${cid}`, conductorId: cid, email: `${cid}@mlt.com` };
        } 
        else {
            const user = users.find(u => u.id === id && u.pass === pass);
            if (!user) {
                if (btn) btn.innerHTML = 'SECURE LOGIN';
                return alert("❌ Invalid Username or Password.");
            }
            window.currentUser = user;
        }
    }

    // ==========================================
    // 4. SESSION & NAVIGATION (THE BULLETPROOF REBOOT)
    // ==========================================
    localStorage.setItem('activeSession', JSON.stringify(window.currentUser));

    if (idInput) idInput.value = '';
    if (passInput) passInput.value = '';
    
    if (btn) btn.innerHTML = '<i class="fa-solid fa-rotate"></i> Rebooting System...';


    window.location.reload();
}


function logout() {
    
    localStorage.removeItem('activeSession');
    window.currentUser = null;
    
    
    const emailInput = document.getElementById('auth-email');
    const passInput = document.getElementById('auth-pass');
    if (emailInput) emailInput.value = '';
    if (passInput) passInput.value = '';
    
    
    window.location.reload();
}

function switchView(viewId) {
    
    document.querySelectorAll('.view-section').forEach(section => section.classList.add('hidden'));
    

    const targetSection = document.getElementById(viewId);
    if (targetSection) {
        targetSection.classList.remove('hidden');
    } else {
        console.error("⚠️ UI ERROR: Could not find HTML element with ID: " + viewId);
    }
}


//passengers module

function pNav(tab) {
    window.currentAppTab = tab;
    if (!window.currentUser) {
    window.currentUser = JSON.parse(localStorage.getItem('activeSession'));
}
currentUser = window.currentUser; 

if (!currentUser) return;
    checkNotifications(); 
    const content = document.getElementById('p-content');
    const routes = getDB('db_v2_routes');
    const buses = getDB('db_v2_buses');   
    const floatingBtn = document.querySelector('.fab-container, #p-fab-btn, .fab-menu');
    if(floatingBtn) floatingBtn.style.display = 'none';


    const backBtn = `<button onclick="pNav('dashboard')" style="margin-bottom: 20px; background: white; border: 2px solid #e2e8f0; color: #0f172a; padding: 10px 16px; border-radius: 10px; font-weight: 900; font-size: 14px; cursor: pointer; box-shadow: 0 4px 6px rgba(0,0,0,0.02); display: flex; align-items: center; gap: 8px; transition: 0.2s;"><i class="fa-solid fa-arrow-left" style="color: #3b82f6;"></i> Back to Home</button>`;

 
    document.querySelectorAll('.nav-item').forEach(btn => btn.classList.remove('active'));
    const activeBtn = document.getElementById('nav-' + tab);
    if(activeBtn) activeBtn.classList.add('active');


    let allStops = new Set();
    routes.forEach(r => r.stops.forEach(s => allStops.add(s)));
    let stopsList = `<datalist id="bus-stops">`;
    allStops.forEach(stop => { stopsList += `<option value="${stop}">`; });
    stopsList += `</datalist>`;


    let busList = `<datalist id="bus-numbers">`;
    buses.forEach(b => { busList += `<option value="${b.num}">`; });
    busList += `</datalist>`;


    let datalists = stopsList + busList;
    let viewHTML = '';


    if(tab === 'dashboard') {
        viewHTML = `
            <div style="position: fixed; top: -50px; left: -50px; width: 250px; height: 250px; background: radial-gradient(circle, rgba(59,130,246,0.15) 0%, transparent 70%); z-index: 0; pointer-events: none;"></div>
            <div style="position: fixed; bottom: 50px; right: -50px; width: 300px; height: 300px; background: radial-gradient(circle, rgba(16,185,129,0.1) 0%, transparent 70%); z-index: 0; pointer-events: none;"></div>

            <div style="position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); opacity: 0.08; z-index: 0; pointer-events: none;">
                <img src="logo.png" style="width: 350px; filter: grayscale(100%);">
            </div>

            <div style="text-align: center; margin-bottom: 30px; margin-top: 15px; position: relative; z-index: 1;">
                <p style="margin: 0; font-size: 14px; font-weight: 800; color: #64748b; letter-spacing: 2px; text-transform: uppercase;">Welcome To</p>
                <h2 style="margin: 5px 0 0 0; font-size: 34px; font-weight: normal; color: #0f172a; line-height: 1.2;">𝓜𝓪𝓱𝓪𝓵𝓲𝓷𝓰𝓮𝓼𝓱𝔀𝓪𝓻𝓪</h2>
                <h3 style="margin: 0; font-size: 16px; font-weight: 900; color: #3b82f6; letter-spacing: 1.5px;">TRAVELS</h3>
            </div>

            <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 15px; margin-bottom: 25px; position: relative; z-index: 1;">
                
                <div onclick="pNav('search')" style="background: linear-gradient(135deg, rgba(59, 130, 246, 0.95), rgba(37, 99, 235, 0.95)); backdrop-filter: blur(5px); border-radius: 16px; padding: 20px 10px; text-align: center; box-shadow: 0 8px 20px rgba(59, 130, 246, 0.25); border: 1px solid rgba(255,255,255,0.2); aspect-ratio: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; cursor: pointer; color: white;">
                    <div style="width: 50px; height: 50px; background: rgba(255,255,255,0.2); border-radius: 14px; display: flex; align-items: center; justify-content: center; font-size: 24px; margin-bottom: 12px;"><i class="fa-solid fa-magnifying-glass"></i></div>
                    <div style="font-size: 14px; font-weight: 900; letter-spacing: 0.5px;">Search Buses</div>
                </div>

                <div onclick="pNav('bookings')" style="background: linear-gradient(135deg, rgba(16, 185, 129, 0.95), rgba(5, 150, 105, 0.95)); backdrop-filter: blur(5px); border-radius: 16px; padding: 20px 10px; text-align: center; box-shadow: 0 8px 20px rgba(16, 185, 129, 0.25); border: 1px solid rgba(255,255,255,0.2); aspect-ratio: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; cursor: pointer; color: white;">
                    <div style="width: 50px; height: 50px; background: rgba(255,255,255,0.2); border-radius: 14px; display: flex; align-items: center; justify-content: center; font-size: 24px; margin-bottom: 12px;"><i class="fa-solid fa-ticket"></i></div>
                    <div style="font-size: 14px; font-weight: 900; letter-spacing: 0.5px;">My Bookings</div>
                </div>

                <div onclick="pNav('timetable')" style="background: linear-gradient(135deg, rgba(236, 72, 153, 0.95), rgba(219, 39, 119, 0.95)); backdrop-filter: blur(5px); border-radius: 16px; padding: 20px 10px; text-align: center; box-shadow: 0 8px 20px rgba(236, 72, 153, 0.25); border: 1px solid rgba(255,255,255,0.2); aspect-ratio: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; cursor: pointer; color: white;">
                    <div style="width: 50px; height: 50px; background: rgba(255,255,255,0.2); border-radius: 14px; display: flex; align-items: center; justify-content: center; font-size: 24px; margin-bottom: 12px;"><i class="fa-solid fa-calendar-days"></i></div>
                    <div style="font-size: 14px; font-weight: 900; letter-spacing: 0.5px;">Timetable</div>
                </div>

                <div onclick="pNav('tracking')" style="background: linear-gradient(135deg, rgba(239, 68, 68, 0.95), rgba(220, 38, 38, 0.95)); backdrop-filter: blur(5px); border-radius: 16px; padding: 20px 10px; text-align: center; box-shadow: 0 8px 20px rgba(239, 68, 68, 0.25); border: 1px solid rgba(255,255,255,0.2); aspect-ratio: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; cursor: pointer; color: white;">
                    <div style="width: 50px; height: 50px; background: rgba(255,255,255,0.2); border-radius: 14px; display: flex; align-items: center; justify-content: center; font-size: 24px; margin-bottom: 12px;"><i class="fa-solid fa-location-crosshairs"></i></div>
                    <div style="font-size: 14px; font-weight: 900; letter-spacing: 0.5px;">Live Track</div>
                </div>

                <div onclick="pNav('tourist')" style="background: linear-gradient(135deg, rgba(245, 158, 11, 0.95), rgba(217, 119, 6, 0.95)); backdrop-filter: blur(5px); border-radius: 16px; padding: 20px 10px; text-align: center; box-shadow: 0 8px 20px rgba(245, 158, 11, 0.25); border: 1px solid rgba(255,255,255,0.2); aspect-ratio: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; cursor: pointer; color: white;">
                    <div style="width: 50px; height: 50px; background: rgba(255,255,255,0.2); border-radius: 14px; display: flex; align-items: center; justify-content: center; font-size: 24px; margin-bottom: 12px;"><i class="fa-solid fa-suitcase-rolling"></i></div>
                    <div style="font-size: 14px; font-weight: 900; letter-spacing: 0.5px;">Tourist Charter</div>
                </div>

                <div onclick="pNav('alerts')" style="background: linear-gradient(135deg, rgba(139, 92, 246, 0.95), rgba(124, 58, 237, 0.95)); backdrop-filter: blur(5px); border-radius: 16px; padding: 20px 10px; text-align: center; box-shadow: 0 8px 20px rgba(139, 92, 246, 0.25); border: 1px solid rgba(255,255,255,0.2); aspect-ratio: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; cursor: pointer; color: white;">
                    <div style="width: 50px; height: 50px; background: rgba(255,255,255,0.2); border-radius: 14px; display: flex; align-items: center; justify-content: center; font-size: 24px; margin-bottom: 12px;"><i class="fa-solid fa-bell"></i></div>
                    <div style="font-size: 14px; font-weight: 900; letter-spacing: 0.5px;">Live Alerts</div>
                </div>

                <div onclick="pNav('profile')" style="background: linear-gradient(135deg, rgba(100, 116, 139, 0.95), rgba(71, 85, 105, 0.95)); backdrop-filter: blur(5px); border-radius: 16px; padding: 20px 10px; text-align: center; box-shadow: 0 8px 20px rgba(100, 116, 139, 0.25); border: 1px solid rgba(255,255,255,0.2); aspect-ratio: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; cursor: pointer; color: white;">
                    <div style="width: 50px; height: 50px; background: rgba(255,255,255,0.2); border-radius: 14px; display: flex; align-items: center; justify-content: center; font-size: 24px; margin-bottom: 12px;"><i class="fa-solid fa-user"></i></div>
                    <div style="font-size: 14px; font-weight: 900; letter-spacing: 0.5px;">My Profile</div>
                </div>

                <div onclick="pNav('support')" style="background: linear-gradient(135deg, rgba(14, 165, 233, 0.95), rgba(8, 145, 178, 0.95)); backdrop-filter: blur(5px); border-radius: 16px; padding: 20px 10px; text-align: center; box-shadow: 0 8px 20px rgba(14, 165, 233, 0.25); border: 1px solid rgba(255,255,255,0.2); aspect-ratio: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; cursor: pointer; color: white;">
                    <div style="width: 50px; height: 50px; background: rgba(255,255,255,0.2); border-radius: 14px; display: flex; align-items: center; justify-content: center; font-size: 24px; margin-bottom: 12px;"><i class="fa-solid fa-headset"></i></div>
                    <div style="font-size: 14px; font-weight: 900; letter-spacing: 0.5px;">Support</div>
                </div>
            </div>

            <div style="position: relative; z-index: 1; padding-bottom: 30px;">
                <button onclick="logout()" style="width: 100%; padding: 18px; background: #0f172a; color: white; border: none; border-radius: 14px; font-size: 16px; font-weight: 900; cursor: pointer; box-shadow: 0 4px 15px rgba(0,0,0,0.2); display: flex; justify-content: center; align-items: center; gap: 10px; transition: 0.3s;">
                    <i class="fa-solid fa-power-off" style="color: #ef4444; font-size: 18px;"></i> SECURE LOGOUT
                </button>
            </div>
        `;
    }

    
    // 🟢 THE TICKET SEARCH MENU
     else if(tab === 'search' || tab === 'home') {
        const routes = getDB('db_v2_routes');
        const allStops = [...new Set(routes.flatMap(r => r.stops))];
        const datalists = `<datalist id="bus-stops">${allStops.map(s => `<option value="${s}">`).join('')}</datalist>`;
        

        const todayStr = new Date().toISOString().split('T')[0]; 
        
        viewHTML = `
            ${backBtn}
            ${datalists}
            
            <h2 style="margin-bottom: 15px;"><i class="fa-solid fa-magnifying-glass-location" style="color:var(--primary); margin-right:8px;"></i> Find Your Bus</h2>
            
            <div class="card" style="display:flex; gap:12px; flex-direction: column; padding: 20px;">
                <div class="form-group" style="margin:0;">
                    <label style="font-size: 12px; font-weight: bold; color: #64748b;">FROM</label>
                    <input type="text" id="p-src" list="bus-stops" placeholder="Source Stop" style="width: 100%; padding: 12px; border: 1px solid #e2e8f0; border-radius: 8px;">
                </div>
                <div class="form-group" style="margin:0;">
                    <label style="font-size: 12px; font-weight: bold; color: #64748b;">TO</label>
                    <input type="text" id="p-dst" list="bus-stops" placeholder="Destination Stop" style="width: 100%; padding: 12px; border: 1px solid #e2e8f0; border-radius: 8px;">
                </div>
                
                <div class="form-group" style="margin:0;">
                    <label style="font-size: 12px; font-weight: bold; color: #64748b;">DATE OF JOURNEY</label>
                    <input type="date" id="p-date" min="${todayStr}" value="${todayStr}" style="width: 100%; padding: 12px; border: 1px solid #e2e8f0; border-radius: 8px; font-family: inherit;">
                </div>

                <button class="primary-btn" onclick="searchBuses()" style="width: 100%; padding: 14px; font-weight: bold; font-size: 16px; margin-top: 5px;">
                    Search Available Buses
                </button>
            </div>

            <div id="p-results" class="grid-cards mt-10"></div>
        `;
    }

    // 🟢 TOURIST CHARTER MENU
    else if(tab === 'tourist') {
        const touristReqs = getDB('db_v2_tourist').filter(c => c.user === currentUser.email).reverse();

        let historyHtml = touristReqs.map(c => {
            let statusBadge = '';
            let actionBtn = '';
            
            if (c.status === 'Pending') {
                statusBadge = `<span style="background:#fef3c7; color:#b45309; padding:4px 8px; border-radius:6px; font-size:11px; font-weight:bold;"><i class="fa-solid fa-clock"></i> PENDING APPROVAL</span>`;
            } else if (c.status === 'Approved') {
                statusBadge = `<span style="background:#dbeafe; color:#1d4ed8; padding:4px 8px; border-radius:6px; font-size:11px; font-weight:bold;">🟢 APPROVED</span>`;
                actionBtn = `<button class="primary-btn" onclick="showTouristPaymentOptions('${c.id}', ${c.cost})" style="width:100%; margin-top:10px; padding:12px; font-size:14px; background:#10b981; box-shadow: 0 4px 6px rgba(16,185,129,0.3);">💳 Confirm & Pay ₹${c.cost}</button>`;
            } else if (c.status === 'Paid') {
                statusBadge = `<span style="background:#dcfce7; color:#166534; padding:4px 8px; border-radius:6px; font-size:11px; font-weight:bold;">✔️ PAID ONLINE</span>`;
                actionBtn = `<div style="margin-top:10px; padding:10px; background:#f8fafc; border-radius:8px; font-size:12px; color:#475569; border: 1px solid #e2e8f0;"><b>🚍 Allotted Bus:</b> ${c.busNum} <br><b>🧾 Payment:</b> ₹${c.cost} (Paid Online)</div>`;
            } else if (c.status === 'Confirmed (Cash)') {
                statusBadge = `<span style="background:#f3e8ff; color:#be185d; padding:4px 8px; border-radius:6px; font-size:11px; font-weight:bold;">✔️ BOOKED (CASH)</span>`;
                actionBtn = `<div style="margin-top:10px; padding:10px; background:#f8fafc; border-radius:8px; font-size:12px; color:#475569; border: 1px dashed #cbd5e1;"><b>🚍 Allotted Bus:</b> ${c.busNum} <br><b>⏳ Due After Trip:</b> ₹${c.cost} (Pay via Cash)</div>`;
            }

            return `
                <div class="card" style="margin-bottom:15px; border-left:4px solid ${(c.status === 'Paid' || c.status === 'Confirmed (Cash)') ? '#10b981' : '#3b82f6'};">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                        <h4 style="margin:0; font-size: 16px;">${c.purpose}</h4>
                        ${statusBadge}
                    </div>
                    <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; font-size:13px; color:#64748b;">
                        <div><b>From:</b> ${c.from}</div>
                        <div><b>To:</b> ${c.to}</div>
                        <div style="grid-column: span 2;"><b>Dates:</b> ${c.startDate} to ${c.endDate}</div>
                        <div><b>Guests:</b> ${c.pax}</div>
                    </div>
                    ${actionBtn}
                </div>
            `;
        }).join('');

        if(!historyHtml) historyHtml = `<p style="text-align:center; color:#64748b; padding:20px; background: #f8fafc; border-radius: 12px; border: 1px dashed #cbd5e1;">No tourist bookings yet.</p>`;

        viewHTML = `
            ${backBtn}
            <div style="margin-bottom: 20px;">
                <h2 style="margin-bottom: 5px;"><i class="fa-solid fa-map-location-dot" style="color:var(--primary); margin-right:8px;"></i> Book a Tourist Bus</h2>
                <p style="color:#64748b; margin-top:0; font-size:14px;">Hire an entire bus for weddings, temple runs, or private tours.</p>
            </div>
            
            <div class="card" style="margin-bottom:25px; border: 1px solid #bfdbfe; background: #eff6ff;">
                <h3 style="margin-top:0; color: #1e40af;"><i class="fa-solid fa-paper-plane"></i> Request a Quote</h3>
                <input type="text" id="tr-from" placeholder="Starting Location" class="form-group" style="width:100%; padding:12px; margin-bottom:10px; border:1px solid #cbd5e1; border-radius:8px; outline:none;">
                <input type="text" id="tr-to" placeholder="Destination" class="form-group" style="width:100%; padding:12px; margin-bottom:10px; border:1px solid #cbd5e1; border-radius:8px; outline:none;">
                
                <div style="display:flex; gap:10px; margin-bottom:10px;">
                    <div style="flex:1;">
                        <label style="font-size:10px; color:#1e40af; font-weight:bold;">START DATE</label>
                        <input type="date" id="tr-start-date" class="form-group" style="width:100%; padding:12px; border:1px solid #cbd5e1; border-radius:8px; outline:none; color: #64748b;">
                    </div>
                    <div style="flex:1;">
                        <label style="font-size:10px; color:#1e40af; font-weight:bold;">END DATE</label>
                        <input type="date" id="tr-end-date" class="form-group" style="width:100%; padding:12px; border:1px solid #cbd5e1; border-radius:8px; outline:none; color: #64748b;">
                    </div>
                </div>
                
                <input type="number" id="tr-pax" placeholder="Total Guests" class="form-group" style="width:100%; padding:12px; margin-bottom:10px; border:1px solid #cbd5e1; border-radius:8px; outline:none;">
                <input type="text" id="tr-purpose" placeholder="Purpose (e.g., Wedding, College Tour)" class="form-group" style="width:100%; padding:12px; margin-bottom:15px; border:1px solid #cbd5e1; border-radius:8px; outline:none;">
                <button class="primary-btn" onclick="submitTouristRequest()" style="width:100%; padding:14px; font-size:16px; border-radius: 10px; box-shadow: 0 4px 10px rgba(37,99,235,0.2);">Send Request to Admin</button>
            </div>

            <h3 style="margin-bottom: 15px; color: #0f172a;">My Tourist Bookings</h3>
            ${historyHtml}
        `;
    }

    // 🟢 TRACKING MENU
    else if (tab === 'tracking') {
        const buses = getDB('db_v2_buses');
        const touristReqs = getDB('db_v2_tourist'); 
        
        const todayObj = new Date();
        const yyyy = todayObj.getFullYear();
        const mm = String(todayObj.getMonth() + 1).padStart(2, '0');
        const dd = String(todayObj.getDate()).padStart(2, '0');
        const todayFormatted = `${yyyy}-${mm}-${dd}`;

        const activeBuses = buses.filter(b => {
            const isOnTouristDuty = touristReqs.some(tr => 
                tr.busNum === String(b.num) && 
                tr.date === todayFormatted && 
                (tr.status === 'Paid' || tr.status === 'Confirmed (Cash)')
            );
            return b.assignedRoutes && b.assignedRoutes.length > 0 && !isOnTouristDuty;
        });
        
        let busOptions = '<option value="" disabled selected>Select your bus...</option>';
        activeBuses.forEach(b => {
            let activeIdx = b.activeRouteIndex || 0;
            if (activeIdx >= b.assignedRoutes.length) activeIdx = 0;
            let currentRoute = b.assignedRoutes[activeIdx].route;
            
            busOptions += `<option value="${b.num}">${b.num} — via ${currentRoute}</option>`;
        });
        
        viewHTML = `
            ${backBtn}
            <h2><i class="fa-solid fa-location-crosshairs" style="color:var(--primary); margin-right:8px;"></i> Live GPS Tracking</h2>
            <div class="card">
                <p style="margin-top:0; color:#64748b; font-size:14px;">Select your bus to see its real-time location and active route.</p>
                
                <select id="track-bnum" class="form-group" style="padding:14px; width:100%; border-radius:10px; border:2px solid #e2e8f0; font-size:16px; font-weight:bold; color:var(--primary); background:#f8fafc; margin-bottom:15px; outline:none; cursor:pointer;">
                    ${activeBuses.length > 0 ? busOptions : '<option value="" disabled selected>No active buses right now.</option>'}
                </select>
                
                <button class="primary-btn" onclick="viewTracking()" style="width:100%; padding:14px; font-size:16px; font-weight:bold; border-radius:10px; box-shadow: 0 4px 10px rgba(37, 99, 235, 0.2);">📍 Find My Bus</button>
            </div>
            <div id="tracking-result" style="margin-top: 20px;"></div>
        `;
    }

    // 🟢 TIMETABLE MENU
    else if (tab === 'timetable') {
     const buses = getDB('db_v2_buses');
     
     const grouped = {};
     let hasSchedules = false;
     
     buses.forEach(b => {
         if (b.assignedRoutes && b.assignedRoutes.length > 0) {
             b.assignedRoutes.forEach(ar => {
                 hasSchedules = true;
                 const routeName = ar.route;
                 
                 if (!grouped[routeName]) {
                     grouped[routeName] = [];
                 }
                 
                 grouped[routeName].push({
                     busNum: b.num,
                     time: ar.time || 'TBA'
                 });
             });
         }
     });
     
     viewHTML = `
            ${backBtn}
            <h2><i class="fa-solid fa-calendar-days" style="color:var(--primary); margin-right:8px;"></i> Fleet Timetable</h2>
            <p style="margin-top:0; color:#64748b; font-size:14px; margin-bottom: 20px;">View the daily departure schedule grouped by route.</p>
        `;
     
     if (!hasSchedules) {
         viewHTML += `
                <div class="card" style="text-align:center; padding: 30px;">
                    <p style="color:#64748b;">No schedules available yet.</p>
                </div>`;
     } else {
         for (const route in grouped) {
             grouped[route].sort((a, b) => {
                 if (a.time === 'TBA') return 1; 
                 if (b.time === 'TBA') return -1;
                 
                 const timeA = new Date('1970/01/01 ' + a.time).getTime();
                 const timeB = new Date('1970/01/01 ' + b.time).getTime();
                 
                 if (!isNaN(timeA) && !isNaN(timeB)) {
                     return timeA - timeB; 
                 } else {
                     return a.time.localeCompare(b.time); 
                 }
             });
             
             viewHTML += `
                    <div style="margin-bottom: 20px; box-shadow: 0 4px 10px rgba(0,0,0,0.05); border-radius: 8px;">
                        
                        <div style="background: var(--primary); color: white; padding: 12px 15px; border-radius: 8px 8px 0 0; font-weight: bold; font-size: 14px; display: flex; justify-content: space-between;">
                            <span><i class="fa-solid fa-map-location-dot"></i> ${route}</span>
                            <span style="background: rgba(255,255,255,0.2); padding: 2px 8px; border-radius: 12px; font-size: 11px;">
                                ${grouped[route].length} Bus(es)
                            </span>
                        </div>
                        
                        <div style="background: white; border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 8px 8px;">
                            ${grouped[route].map(schedule => `
                                <div style="display: flex; justify-content: space-between; align-items: center; padding: 12px 15px; border-bottom: 1px solid #f1f5f9;">
                                    <div>
                                        <strong style="color: #1e293b;">Bus No: ${schedule.busNum}</strong>
                                    </div>
                                    <div style="text-align: right;">
                                        <span style="color:#2563eb; font-weight:bold; background:#eff6ff; padding:4px 8px; border-radius:8px;">
                                            🕒 ${schedule.time}
                                        </span>
                                    </div>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                `;
         }
     }
    }

    // 🟢 LIVE ALERTS MENU
    else if(tab === 'alerts') {
        const announcements = getDB('db_v2_announcements');
        
        if (announcements.length > 0) {
            const newestId = Math.max(...announcements.map(a => a.id));
            localStorage.setItem('last_read_announcement', newestId);
            checkNotifications(); 
        }
        
        let alertsHTML = '';

        if(announcements.length === 0) {
            alertsHTML = `
                <div class="card" style="text-align:center; padding:40px; color:#94a3b8;">
                    <i class="fa-solid fa-check-circle" style="font-size:40px; margin-bottom:15px; color:#10b981;"></i>
                    <p>All systems normal. No live alerts.</p>
                </div>`;
        } else {
            alertsHTML = announcements.sort((a,b) => b.id - a.id).map(a => `
                <div class="card-pro" style="border-left: 4px solid #3b82f6; margin-bottom:15px; padding:20px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                        <h3 style="margin:0; font-size:15px; color:#1e40af;">
                            <i class="fa-solid fa-bullhorn" style="margin-right:5px;"></i> System Broadcast
                        </h3>
                        <small style="color:#64748b; font-weight:bold;">${a.date}</small>
                    </div>
                    <p style="margin:0; color:#334155; font-size:15px; line-height:1.5;">${a.text}</p>
                </div>
            `).join('');
        }

        viewHTML = `
            ${backBtn}
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px;">
                <h2 style="margin:0;">Live Alerts</h2>
                <span class="badge" style="background:#eff6ff; color:#2563eb;">${announcements.length} Total</span>
            </div>
            ${alertsHTML}
        `;
    }

    // 🟢 BOOKINGS MENU
    else if(tab === 'history' || tab === 'bookings') {
        const tickets = getDB('db_v2_tickets').filter(t => 
    t.user === currentUser.email || 
    t.user === currentUser.id 
    
);

        
        let title = tab === 'bookings' ? 'My Active Tickets' : 'Travel History';
        
        let ticketCards = '';

        if (tickets.length === 0) {
            ticketCards = `
                <div class="card" style="text-align:center; padding:40px;">
                    <i class="fa-solid fa-ticket-simple" style="font-size:40px; color:#cbd5e1; margin-bottom:15px;"></i>
                    <p style="color:#64748b; font-weight:bold;">No tickets found in your account.</p>
                </div>`;
        } else {
            tickets.reverse().forEach(t => {
                const isCancelled = t.status === 'Cancelled';
                
                ticketCards += `
                    <div class="card-pro" style="border-left: 6px solid ${isCancelled ? '#ef4444' : '#10b981'}; margin-bottom: 15px;">
                        <div style="display:flex; justify-content:space-between; align-items:flex-start;">
                            <div style="flex:1;">
                                <div style="display:flex; align-items:center; gap:10px; margin-bottom:8px;">
                                    <span class="badge" style="background:${isCancelled ? '#fee2e2' : '#dcfce7'}; color:${isCancelled ? '#b91c1c' : '#166534'}; font-size:10px;">
                                        ${t.status.toUpperCase()}
                                    </span>
                                    <span style="font-size:11px; color:#94a3b8; font-weight:bold;">ID: ${t.id}</span>
                                </div>
                                <h3 style="margin:0 0 5px 0; color:#0f172a; font-size:18px;">${t.route}</h3>
                                <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px; margin-top:10px;">
                                    <div style="font-size:13px; color:#475569;">
                                        <i class="fa-solid fa-chair" style="color:var(--primary);"></i> Seat: <b>${t.seat}</b>
                                    </div>
                                    <div style="font-size:13px; color:#475569;">
                                        <i class="fa-solid fa-calendar-day" style="color:var(--primary);"></i> <b>${t.date}</b>
                                    </div>
                                    <div style="grid-column: span 2; font-size:11px; color:#94a3b8; margin-top: 4px;">
                                        🕒 Booked On: ${t.bookedOn || 'Legacy Ticket'}
                                    </div>
                                </div>

                            </div>
                            
                            <div style="text-align:right; display:flex; flex-direction:column; gap:10px;">
                                <span style="font-weight:900; color:#0f172a; font-size:18px;">₹${t.fare}</span>
                                ${!isCancelled ? `
                                    <button class="primary-btn" onclick="viewTicket('${t.id}')" style="width:auto; padding:8px 12px; font-size:11px;">
                                        <i class="fa-solid fa-qrcode"></i> VIEW PASS
                                    </button>
                                    <button class="danger-btn" onclick="cancelTicket('${t.id}')" style="width:auto; padding:8px 12px; font-size:11px; background:#fff1f2; color:#be123c; border:1px solid #fecdd3;">
                                        CANCEL
                                    </button>
                                ` : '<span style="color:#ef4444; font-size:11px; font-weight:bold;">VOID</span>'}
                            </div>
                        </div>
                    </div>
                `;
            });
        }

        viewHTML = `
            ${backBtn}
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px;">
                <h2 style="margin:0;">${title}</h2>
                <span class="badge" style="background:#eff6ff; color:#2563eb;">${tickets.length} Tickets</span>
            </div>
            ${ticketCards}
        `;
    }

    // 🟢 PROFILE MENU
    else if(tab === 'profile') {
        const tickets = getDB('db_v2_tickets').filter(t => 
    t.user === currentUser.email || 
    t.user === currentUser.id
);

        const totalSpent = tickets.reduce((sum, t) => sum + (t.status === 'Booked' ? t.fare : 0), 0);
        
        const profilePicSrc = currentUser.profilePic || ''; 
        const avatarHtml = profilePicSrc 
            ? `<img src="${profilePicSrc}" style="width:100%; height:100%; object-fit:cover;">`
            : `<i class="fa-solid fa-user-astronaut"></i>`;

        viewHTML = `
            ${backBtn}
            <h2><i class="fa-solid fa-user" style="color:var(--primary); margin-right:8px;"></i> My Profile</h2>
            
            <div id="profile-display" class="card" style="text-align:center; padding:30px 20px;">
                <div style="position:relative; width:90px; height:90px; margin:0 auto 15px auto;">
                    <div style="width:100%; height:100%; background:linear-gradient(135deg, var(--primary), #3b82f6); color:white; border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:36px; box-shadow:0 10px 20px rgba(37,99,235,0.3); overflow:hidden; border: 3px solid white;">
                        ${avatarHtml}
                    </div>
                </div>
                <h2 style="margin:0; font-size:24px; color:#0f172a;">${currentUser.name || 'Passenger'}</h2>
                <p style="margin:5px 0 20px 0; color:#64748b; font-size:15px;">${currentUser.email || currentUser.id}</p>
                
                <div style="display:flex; justify-content:space-around; background:#f8fafc; padding:15px; border-radius:12px; border:1px solid #e2e8f0; margin-bottom:20px;">
                    <div>
                        <h3 style="margin:0; font-size:22px; color:#1e40af;">${tickets.length}</h3>
                        <p style="margin:0; font-size:12px; color:#64748b; font-weight:bold; text-transform:uppercase;">Total Trips</p>
                    </div>
                    <div style="width:1px; background:#cbd5e1;"></div>
                    <div>
                        <h3 style="margin:0; font-size:22px; color:#10b981;">₹${totalSpent.toLocaleString()}</h3>
                        <p style="margin:0; font-size:12px; color:#64748b; font-weight:bold; text-transform:uppercase;">Amount Spent</p>
                    </div>
                </div>
                
                <button class="primary-btn" onclick="document.getElementById('profile-display').style.display='none'; document.getElementById('profile-edit').style.display='block';" style="width:100%; padding:14px; font-size:16px; font-weight:bold; border-radius:10px; margin-bottom: 12px; background:#0f172a; box-shadow:0 4px 10px rgba(0,0,0,0.15);">
                    <i class="fa-solid fa-pen-to-square" style="margin-right:8px;"></i> Edit Profile
                </button>
            </div>

            <div id="profile-edit" class="card" style="display:none; padding:25px 20px;">
                <h3 style="margin-top:0; color:#0f172a; margin-bottom:20px;"><i class="fa-solid fa-user-pen"></i> Edit Details</h3>
                
                <div style="text-align:center; margin-bottom:20px;">
                    <label for="prof-pic-upload" style="cursor:pointer; display:inline-block;">
                        <div style="width:85px; height:85px; background:#f1f5f9; border-radius:50%; margin:0 auto; display:flex; align-items:center; justify-content:center; overflow:hidden; border:2px dashed #94a3b8; position:relative;">
                            ${profilePicSrc 
                                ? `<img id="prof-pic-preview" src="${profilePicSrc}" style="width:100%; height:100%; object-fit:cover;">` 
                                : `<i id="prof-pic-icon" class="fa-solid fa-camera" style="font-size:24px; color:#64748b;"></i><img id="prof-pic-preview" style="display:none; width:100%; height:100%; object-fit:cover; position:absolute; top:0; left:0;">`
                            }
                        </div>
                        <span style="font-size:12px; color:#3b82f6; font-weight:bold; margin-top:8px; display:block;"><i class="fa-solid fa-upload"></i> Tap to Change Photo</span>
                    </label>
                    <input type="file" id="prof-pic-upload" accept="image/*" style="display:none;" onchange="previewProfilePic(this)">
                </div>

                <div class="form-group" style="margin-bottom:12px;">
                    <label style="font-size:12px; font-weight:bold; color:#64748b;">USERNAME / ID</label>
                    <input type="text" id="edit-p-id" value="${currentUser.id || ''}" style="width:100%; padding:12px; border:1px solid #cbd5e1; border-radius:8px; font-family:inherit;">
                </div>
                <div class="form-group" style="margin-bottom:12px;">
                    <label style="font-size:12px; font-weight:bold; color:#64748b;">PASSWORD</label>
                    <div style="position: relative;">
                        <input type="password" id="edit-p-pass" value="${currentUser.pass || ''}" style="width:100%; padding:12px; padding-right:40px; border:1px solid #cbd5e1; border-radius:8px; font-family:inherit; box-sizing: border-box;">
                        <i class="fa-solid fa-eye" onclick="let pwd = document.getElementById('edit-p-pass'); if(pwd.type === 'password') { pwd.type = 'text'; this.className = 'fa-solid fa-eye-slash'; } else { pwd.type = 'password'; this.className = 'fa-solid fa-eye'; }" style="position:absolute; right:15px; top:50%; transform:translateY(-50%); color:#94a3b8; cursor:pointer; font-size:16px; transition: 0.2s;"></i>
                    </div>
                </div>

                <div class="form-group" style="margin-bottom:12px;">
                    <label style="font-size:12px; font-weight:bold; color:#64748b;">FULL NAME</label>
                    <input type="text" id="edit-p-name" value="${currentUser.name || ''}" style="width:100%; padding:12px; border:1px solid #cbd5e1; border-radius:8px; font-family:inherit;">
                </div>
                <div class="form-group" style="margin-bottom:12px;">
                    <label style="font-size:12px; font-weight:bold; color:#64748b;">EMAIL ADDRESS</label>
                    <input type="email" id="edit-p-email" value="${currentUser.email || ''}" style="width:100%; padding:12px; border:1px solid #cbd5e1; border-radius:8px; font-family:inherit;">
                </div>
                <div class="form-group" style="margin-bottom:12px;">
                    <label style="font-size:12px; font-weight:bold; color:#64748b;">PHONE NUMBER</label>
                    <input type="tel" id="edit-p-phone" value="${currentUser.phone || ''}" style="width:100%; padding:12px; border:1px solid #cbd5e1; border-radius:8px; font-family:inherit;">
                </div>
                <div class="form-group" style="margin-bottom:20px;">
                    <label style="font-size:12px; font-weight:bold; color:#64748b;">HOME ADDRESS</label>
                    <textarea id="edit-p-address" rows="2" style="width:100%; padding:12px; border:1px solid #cbd5e1; border-radius:8px; font-family:inherit; resize:vertical;">${currentUser.address || ''}</textarea>
                </div>
                
                <button class="primary-btn" onclick="savePassengerProfile()" style="width:100%; padding:14px; font-size:16px; font-weight:bold; border-radius:10px; margin-bottom:10px; background:#10b981;">
                    💾 Save Changes
                </button>
                <button onclick="document.getElementById('profile-edit').style.display='none'; document.getElementById('profile-display').style.display='block';" style="width:100%; padding:14px; font-size:16px; font-weight:bold; border-radius:10px; background:#f1f5f9; color:#475569; border:none; cursor:pointer;">
                    Cancel
                </button>
            </div>
        `;

    }

    // 🟢 SUPPORT MENU
    else if(tab === 'support') {
        const userEmail = typeof currentUser !== 'undefined' && currentUser ? currentUser.email : '';
        const feedbackDb = (typeof getDB === 'function' ? getDB('db_v2_feedback') : []) || [];
        const myFeedback = feedbackDb.filter(f => f.user === userEmail).reverse();

        let historyHtml = '';
        if (myFeedback.length === 0) {
            historyHtml = `<div style="text-align:center; padding: 20px; color: #64748b; background: white; border-radius: 12px; border: 1px dashed #cbd5e1; font-size: 13px;">No past reports found.</div>`;
        } else {
            historyHtml = myFeedback.map(f => {
                let badgeColor = f.type === 'Complaint' ? '#ef4444' : (f.type === 'Lost Item' ? '#f59e0b' : '#3b82f6');
                let currentStatus = f.status || 'Pending'; 
                let statusBg = currentStatus === 'Resolved' ? '#dcfce7' : '#fef3c7';
                let statusText = currentStatus === 'Resolved' ? '#166534' : '#b45309';

                return `
                    <div style="background: white; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px; margin-bottom: 10px; border-left: 4px solid ${badgeColor}; box-shadow: 0 2px 5px rgba(0,0,0,0.02);">
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                            <div style="display: flex; align-items: center; gap: 8px;">
                                <span style="font-weight: bold; font-size: 13px; color: #0f172a;">${f.type}</span>
                                <span style="background: ${statusBg}; color: ${statusText}; font-size: 9px; font-weight: bold; padding: 3px 6px; border-radius: 4px; text-transform: uppercase;">
                                    ${currentStatus}
                                </span>
                            </div>
                            <span style="font-size: 11px; color: #64748b;">${f.date}</span>
                        </div>
                        <p style="margin: 0; font-size: 13px; color: #475569;">${f.text}</p>
                    </div>
                `;
            }).join('');
        }

        viewHTML = `
            ${backBtn}
            <h2><i class="fa-solid fa-headset" style="color:var(--primary); margin-right:8px;"></i> Help & Support</h2>
            
            <div style="max-width: 600px; margin-bottom: 20px;">
                <div style="background: #fee2e2; border: 1px solid #fca5a5; border-radius: 12px; padding: 15px; margin-bottom: 15px; display: flex; align-items: center; justify-content: space-between;">
                    <div style="display: flex; align-items: center; gap: 12px;">
                        <div style="background: #ef4444; color: white; width: 38px; height: 38px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 16px;">
                            <i class="fa-solid fa-phone-volume"></i>
                        </div>
                        <div>
                            <h3 style="margin: 0; color: #b91c1c; font-size: 15px;">Urgent Enquiry</h3>
                            <p style="margin: 2px 0 0 0; color: #991b1b; font-size: 11px;">Bus delayed? Emergency?</p>
                        </div>
                    </div>
                    <button onclick="if(this.innerText === 'Show Number') { this.innerText = '+91 9449283408'; this.style.background = '#b91c1c'; } else { this.innerText = 'Show Number'; this.style.background = '#ef4444'; }" style="background: #ef4444; color: white; border: none; padding: 8px 0; width: 125px; text-align: center; border-radius: 8px; font-weight: bold; font-size: 12px; cursor: pointer; transition: 0.3s;">
                        Show Number
                    </button>
                </div>

                <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 12px; padding: 15px; margin-bottom: 15px; display: flex; align-items: center; justify-content: space-between;">
                    <div style="display: flex; align-items: center; gap: 12px;">
                        <div style="background: #22c55e; color: white; width: 38px; height: 38px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 18px;">
                            <i class="fa-brands fa-google-pay"></i>
                        </div>
                        <div>
                            <h3 style="margin: 0; color: #15803d; font-size: 15px;">Payment Issues</h3>
                            <p style="margin: 2px 0 0 0; color: #166534; font-size: 11px;">Refunds or money deducted?</p>
                        </div>
                    </div>
                    <button onclick="if(this.innerText === 'Show Number') { this.innerText = '+91 9449283408'; this.style.background = '#15803d'; } else { this.innerText = 'Show Number'; this.style.background = '#22c55e'; }" style="background: #22c55e; color: white; border: none; padding: 8px 0; width: 125px; text-align: center; border-radius: 8px; font-weight: bold; font-size: 12px; cursor: pointer; transition: 0.3s;">
                        Show Number
                    </button>
                </div>
            </div>

            <div class="card" style="max-width: 600px; margin-bottom: 25px;">
                <h3 style="margin-top:0; margin-bottom: 15px; font-size: 16px; color: #334155;"><i class="fa-solid fa-envelope" style="color:#64748b;"></i> Send a Message</h3>
                <div class="form-group"><label>Issue Type</label><select id="f-type"><option>Feedback</option><option>Complaint</option><option>Lost Item</option></select></div>
                <div class="form-group"><label>Description</label><textarea id="f-text" rows="5" placeholder="Details..."></textarea></div>
                <button class="action-btn" onclick="submitFeedback()">Submit Report</button>
            </div>

            <div style="max-width: 600px;">
                <h3 style="margin-top:0; margin-bottom: 15px; font-size: 16px; color: #334155;"><i class="fa-solid fa-clock-rotate-left" style="color:#64748b;"></i> My Past Reports</h3>
                ${historyHtml}
            </div>
        `;
    }

    content.innerHTML = viewHTML;

}



// ==========================================
// GLOBAL VARIABLES 
// ==========================================
let currentSelectedSeat = null;
let tempBookingData = null;


// ==========================================
// 1. SEARCH BUSES (Counts tickets by Time & DATE)
// ==========================================
function searchBuses() {
    const src = document.getElementById('p-src').value.toLowerCase().trim();
    const dst = document.getElementById('p-dst').value.toLowerCase().trim();
    const dateInput = document.getElementById('p-date');
const rawDate = dateInput ? dateInput.value : new Date().toISOString().split('T')[0];
const [sYear, sMonth, sDay] = rawDate.split('-');
const searchDateStr = new Date(sYear, sMonth - 1, sDay).toLocaleDateString();


    const buses = getDB('db_v2_buses');
    const routes = getDB('db_v2_routes');
    const tickets = getDB('db_v2_tickets');
    const touristReqs = getDB('db_v2_tourist');
    const res = document.getElementById('p-results');
    
    if (!src || !dst) return alert("Enter Source and Destination.");
    res.innerHTML = '';
    
    const today = new Date().toLocaleDateString();
    

    const todayObj = new Date();
    const yyyy = todayObj.getFullYear();
    const mm = String(todayObj.getMonth() + 1).padStart(2, '0');
    const dd = String(todayObj.getDate()).padStart(2, '0');
    const todayFormatted = `${yyyy}-${mm}-${dd}`;
    
    let matches = [];
    
    buses.forEach(b => {

        const isOnTouristDuty = touristReqs.some(tr => {
    const start = new Date(tr.startDate);
    const end = new Date(tr.endDate);
    const travelDate = new Date(rawDate); 
    
    return tr.busNum === String(b.num) && 
           (travelDate >= start && travelDate <= end) && 
           (tr.status === 'Paid' || tr.status === 'Confirmed (Cash)');
});

        if(isOnTouristDuty) return;
        // -------------------------------------------------------------

        if (b.assignedRoutes && b.assignedRoutes.length > 0) {
            b.assignedRoutes.forEach(ar => {
                const routeObj = routes.find(r => r.name === ar.route);
                if (routeObj && routeObj.stops) {
                    let srcIndex = routeObj.stops.findIndex(s => s.toLowerCase().includes(src));
                    let dstIndex = routeObj.stops.findIndex(s => s.toLowerCase().includes(dst));
                    
                    if (srcIndex > -1 && dstIndex > -1 && srcIndex < dstIndex) {
                        
                                        const activeTickets = tickets.filter(t => {
                        let isSameDate = false;
                        let tStr = String(t.date || '').trim();
                        let sStr = String(searchDateStr || '').trim();
                        

                        if (tStr === sStr) {
                            isSameDate = true;
                        } else {

                            let d1 = new Date(tStr);
                            let d2 = new Date(sStr);
                            

                            if (!isNaN(d1) && !isNaN(d2) && d1.toDateString() === d2.toDateString()) {
                                isSameDate = true;
                            }
                        }
                        
                        return String(t.busNum) === String(b.num) &&
                               String(t.time) === String(ar.time) &&
                               isSameDate &&
                               (t.status === 'Booked' || t.status === 'Onboard');
                    });


const totalCapacity = parseInt(b.cap) || 50;
const bookedCount = parseInt(activeTickets.length) || 0;
const availableSeats = totalCapacity - bookedCount;
                        

                        const stopsToTravel = dstIndex - srcIndex;
                        const totalFare = stopsToTravel * (routeObj.price || 15);
                        const totalRouteStops = routeObj.stops.length - 1;
                        
                      
                        const routeDist = routeObj.dist || 0;
                        const calcDist = totalRouteStops > 0 ? ((stopsToTravel / totalRouteStops) * routeDist).toFixed(1) : 0;
                        
                        matches.push({
                            busNum: b.num,
                            time: ar.time,
                            status: b.status,
                            routeName: routeObj.name,
                            boardStop: routeObj.stops[srcIndex],
                            dropStop: routeObj.stops[dstIndex],
                            fare: totalFare,
                            dist: parseFloat(calcDist), 
                            seats: availableSeats
                        });
                    }
                }
            });
        }
    });
    
      if (matches.length === 0) return res.innerHTML = `<div class="card"><p style="text-align:center; font-weight:bold; color:#64748b;">No buses found for this route.</p></div>`;
    

    matches.sort((a, b) => {

        const timeA = a.time ? (parseInt(a.time.split(':')[0]) * 60 + parseInt(a.time.split(':')[1])) : 9999;
        const timeB = b.time ? (parseInt(b.time.split(':')[0]) * 60 + parseInt(b.time.split(':')[1])) : 9999;
        

        if (timeA === timeB) return a.dist - b.dist;
        return timeA - timeB;
    });


    const minDistance = Math.min(...matches.map(m => m.dist));
    let badgeAwarded = false; 
    
    matches.forEach((m, index) => {

        let safeDisplayDist = (m.displayDist !== undefined) ? m.displayDist : (m.dist === 9999 ? 'Unknown' : m.dist);
        

        let isShortest = false;
        if (m.dist === minDistance && m.dist !== 9999 && matches.length > 1 && !badgeAwarded) {
            isShortest = true;
            badgeAwarded = true; 
        }
        
        let highlightBadge = isShortest ?
            `<span class="badge" style="background:#fef08a; color:#854d0e; border:1px solid #eab308; box-shadow:0 2px 5px rgba(0,0,0,0.1); margin-bottom:10px; display:inline-block;">⭐ Shortest/Earliest Route (${safeDisplayDist} ${safeDisplayDist !== 'Unknown' ? 'km' : ''})</span>` : '';
        
        res.innerHTML += `
            <div class="card" style="border-top: 4px solid ${isShortest ? '#eab308' : '#cbd5e1'};">
                ${highlightBadge}
                <div style="display:flex; justify-content:space-between; align-items:center;">
                    <h3 style="margin:0;">Bus: ${m.busNum}</h3>
                    <span class="badge">${m.status}</span>
                </div>
                <p style="margin: 5px 0 0 0; color:#64748b; font-size:13px;">via ${m.routeName}</p>
                <hr style="border:0; border-top:1px dashed #cbd5e1; margin: 15px 0;">
                
                <p style="margin: 8px 0; font-size: 16px;">🛣️ <b>${m.boardStop}</b> ➔ <b>${m.dropStop}</b></p>
                
                <p style="margin: 8px 0; font-size: 14px; color:#1e40af; font-weight:bold;">
                    <i class="fa-solid fa-route"></i> Journey Distance: ${safeDisplayDist} ${safeDisplayDist !== 'Unknown' ? 'km' : ''}
                </p>
                
                <div style="background:#f8fafc; padding:15px; border-radius:10px; margin: 15px 0; border:1px solid #e2e8f0;">
                    <div style="display:flex; justify-content:space-between; margin-bottom:8px;">
                        <span>Departure:</span> <b style="color:#0f172a;">${m.time || 'TBA'}</b>
                    </div>
                    <div style="display:flex; justify-content:space-between; margin-top:10px; padding-top:10px; border-top:1px solid #cbd5e1;">
                        <span style="font-weight:bold;">Total Fare:</span> <b style="color:#2563eb; font-size:20px;">₹${m.fare}</b>
                    </div>
                </div>
                
                <button class="primary-btn mt-10" style="padding:14px; width:100%;" 
                    onclick="openSeatMap('${m.busNum}', '${m.boardStop} to ${m.dropStop}', ${m.fare}, '${m.time}', '${searchDateStr}')" 

                    ${m.status === 'Cancelled' || m.seats <= 0 ? 'disabled' : ''}>
                    ${m.seats <= 0 ? 'Fully Booked' : `Select Seat (${m.seats} Left)`}
                </button>
            </div>
        `;
    });

}


// ==========================================
// 2. SEAT MAP (Renders red boxes by Time AND DATE)
// ==========================================
async function openSeatMap(busNum, routeJourney, fare, tripTime, tripDate) { 
    const grid = document.getElementById('seat-grid');
    const modal = document.getElementById('seat-modal');
    
    // 1. OPEN MODAL & SHOW SPINNER INSTANTLY
    if (modal) modal.classList.remove('hidden');
    grid.innerHTML = '<div style="grid-column: 1 / -1; text-align: center; padding: 30px;"><i class="fa-solid fa-spinner fa-spin" style="font-size:28px; color:#3b82f6; margin-bottom:10px;"></i><p style="font-weight:bold; color:#64748b;">Locking live seats...</p></div>';

    // 2. GET BUS DETAILS
    const buses = (window.mltCache && window.mltCache['db_v2_buses']) ? window.mltCache['db_v2_buses'] : (typeof getDB === 'function' ? getDB('db_v2_buses') : []) || [];
    const bus = buses.find(b => String(b.num) === String(busNum));
    const searchDate = tripDate || new Date().toLocaleDateString(); 
    
    if(!bus) {
        if (modal) modal.classList.add('hidden');
        return;
    }


    let liveTickets = [];
    try {
        if (window.db) {
            let docSnap;
            if (typeof window.db.collection === 'function') {
                docSnap = await window.db.collection("MLT_Database").doc('db_v2_tickets').get();
            } else if (window.fs && typeof window.fs.getDoc === 'function') {
                docSnap = await window.fs.getDoc(window.fs.doc(window.db, "MLT_Database", 'db_v2_tickets'));
            }
            const exists = typeof docSnap.exists === 'function' ? docSnap.exists() : docSnap.exists;
            if (docSnap && exists) {
                liveTickets = docSnap.data().value || [];

                if (window.mltCache) window.mltCache['db_v2_tickets'] = liveTickets;
            }
        }
    } catch (e) {
        console.log("Live seat fetch failed, using local fallback.");
    }


    if (!liveTickets || liveTickets.length === 0) {
        liveTickets = (window.mltCache && window.mltCache['db_v2_tickets']) ? window.mltCache['db_v2_tickets'] : (typeof getDB === 'function' ? getDB('db_v2_tickets') : []) || [];
    }


    const activeTickets = liveTickets.filter(t => {
        let isSameDate = false;
        let tStr = String(t.date || '').trim();
        let sStr = String(searchDate || '').trim();
        
        // 1. Direct text match
        if (tStr === sStr) {
            isSameDate = true;
        } else {
            // 2. Safe Date Conversion
            let d1 = new Date(tStr);
            let d2 = new Date(sStr);
            

            if (!isNaN(d1) && !isNaN(d2) && d1.toDateString() === d2.toDateString()) {
                isSameDate = true;
            }
        }

        return String(t.busNum) === String(busNum) && 
               String(t.time) === String(tripTime) && 
               isSameDate &&
               (t.status === 'Booked' || t.status === 'Onboard');
    });

    
    const tripBookedSeats = activeTickets.map(t => String(t.seat));

    
    grid.innerHTML = '';
    currentSelectedSeat = null;
    grid.style.maxHeight = '55vh';
    grid.style.overflowY = 'auto';
    grid.style.overflowX = 'hidden';
    grid.style.paddingBottom = '15px';
    grid.style.paddingRight = '5px';


    tempBookingData = { 
        busNum: String(busNum), 
        route: routeJourney, 
        fare: fare, 
        time: String(tripTime),
        date: searchDate 
    };

    for(let i = 1; i <= bus.cap; i++) {
        let isBooked = tripBookedSeats.includes(String(i));
        let seatDiv = document.createElement('div');
        seatDiv.className = `seat ${isBooked ? 'booked' : 'available'}`;
        seatDiv.innerText = i;
        
        if(!isBooked) {
            seatDiv.onclick = function() {
                document.querySelectorAll('.seat.selected').forEach(s => s.classList.remove('selected'));
                this.classList.add('selected');
                currentSelectedSeat = String(i);
            };
        }
        grid.appendChild(seatDiv);

        
        if(i % 2 === 0 && i % 4 !== 0) {
            let aisle = document.createElement('div');
            aisle.className = 'aisle';
            grid.appendChild(aisle);
        }
    }
}


// ==========================================
// 3. CONFIRM & PAYMENT UI (Premium Gateway)
// ==========================================
function closeSeatModal() {
    document.getElementById('seat-modal').classList.add('hidden');
}

function confirmSeat() {
    if(!currentSelectedSeat) return alert("Please tap a seat to select it!");
    tempBookingData.seat = currentSelectedSeat;
    closeSeatModal();
    openPayment(); 
}

function openPayment() {
    tempBookingData.id = 'TKT-' + Math.random().toString(36).substr(2,7).toUpperCase();
    
    const modal = document.getElementById('payment-modal');
    const contentDiv = modal.querySelector('.modal-content');
    
    
    contentDiv.style.padding = '0';
    contentDiv.style.overflow = 'hidden';
    contentDiv.style.background = '#f8fafc';
    contentDiv.style.border = 'none';
    
    contentDiv.innerHTML = `
        <div style="background: linear-gradient(135deg, #0f172a, #1e293b); color: white; padding: 20px; text-align: center;">
            <h2 style="margin: 0; font-size: 20px;"><i class="fa-solid fa-shield-halved" style="color: #10b981;"></i> Secure Checkout</h2>
            <p style="margin: 5px 0 0 0; color: #94a3b8; font-size: 12px; font-weight: bold;">Bus ${tempBookingData.busNum} • Seat ${tempBookingData.seat}</p>
        </div>
        
        <div style="padding: 20px;">
            <div style="text-align: center; margin-bottom: 20px;">
                <p style="margin: 0; color: #64748b; font-size: 12px; font-weight: 800; text-transform: uppercase;">Total Amount Payable</p>
                <h1 style="margin: 5px 0 0 0; color: #10b981; font-size: 36px; font-weight: 900;">₹${tempBookingData.fare}</h1>
            </div>

            <div id="payment-methods-container">
                <p style="font-weight: 900; color: #334155; margin-bottom: 12px; font-size: 14px;">Select Payment Method:</p>

                <button onclick="showPaymentView('qr')" style="width: 100%; display: flex; align-items: center; justify-content: space-between; background: white; border: 1px solid #cbd5e1; padding: 15px; border-radius: 12px; margin-bottom: 12px; cursor: pointer; box-shadow: 0 2px 4px rgba(0,0,0,0.02); transition: 0.2s;">
                    <div style="display: flex; align-items: center; gap: 12px;">
                        <div style="background: #f0fdf4; width: 40px; height: 40px; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 20px; color: #10b981;"><i class="fa-solid fa-qrcode"></i></div>
                        <div style="text-align: left;">
                            <div style="font-weight: 900; color: #0f172a; font-size: 15px;">Scan QR Code</div>
                            <div style="font-size: 11px; color: #64748b; font-weight: bold;">Scan with any UPI app</div>
                        </div>
                    </div>
                    <i class="fa-solid fa-chevron-right" style="color: #94a3b8;"></i>
                </button>

                <button onclick="showPaymentView('card')" style="width: 100%; display: flex; align-items: center; justify-content: space-between; background: white; border: 1px solid #cbd5e1; padding: 15px; border-radius: 12px; margin-bottom: 20px; cursor: pointer; box-shadow: 0 2px 4px rgba(0,0,0,0.02); transition: 0.2s;">
                    <div style="display: flex; align-items: center; gap: 12px;">
                        <div style="background: #fef2f2; width: 40px; height: 40px; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 20px; color: #ef4444;"><i class="fa-regular fa-credit-card"></i></div>
                        <div style="text-align: left;">
                            <div style="font-weight: 900; color: #0f172a; font-size: 15px;">Credit / Debit Card</div>
                            <div style="font-size: 11px; color: #64748b; font-weight: bold;">Visa, Mastercard, RuPay</div>
                        </div>
                    </div>
                    <i class="fa-solid fa-chevron-right" style="color: #94a3b8;"></i>
                </button>
                
                <button onclick="closeModal()" style="width: 100%; padding: 14px; background: transparent; color: #ef4444; border: 2px solid #fca5a5; font-weight: 900; border-radius: 12px; cursor: pointer;">CANCEL BOOKING</button>
            </div>
            
            <div id="payment-dynamic-view" style="display: none; animation: fadeIn 0.2s ease-out;"></div>
        </div>
    `;
    
    modal.classList.remove('hidden');
}

function showPaymentView(type) {
    const container = document.getElementById('payment-methods-container');
    const dynamicView = document.getElementById('payment-dynamic-view');
    
    container.style.display = 'none';
    dynamicView.style.display = 'block';
    
    
    const upiID = "Vijesh21kb-1@okicici";
    const payeeName = "MLT Travels";
    const amount = tempBookingData.fare;
    
    // Generic string for QR
    const upiString = `upi://pay?pa=${upiID}&pn=${payeeName}&am=${amount}&cu=INR`;
    
    let viewHtml = '';
    
    if (type === 'qr') {
        const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(upiString)}`;
        viewHtml = `
            <div style="text-align: center;">
                <h3 style="margin: 0 0 15px 0; color: #0f172a;">Scan to Pay</h3>
                <div style="background: white; padding: 15px; border-radius: 16px; border: 2px dashed #cbd5e1; display: inline-block; margin-bottom: 15px;">
                    <img src="${qrUrl}" style="width: 180px; height: 180px; mix-blend-mode: multiply;">
                </div>
                <p style="color: #64748b; font-size: 13px; font-weight: 900; background: #f1f5f9; padding: 8px 12px; border-radius: 8px; display: inline-block;">UPI ID: ${upiID}</p>
                
                <button onclick="finalizeBooking('QR')" style="width: 100%; padding: 16px; background: #10b981; color: white; border: none; border-radius: 12px; font-weight: 900; font-size: 15px; cursor: pointer; margin-bottom: 15px; margin-top: 15px; box-shadow: 0 4px 10px rgba(16,185,129,0.3);">Payment Completed</button>
            </div>
        `;
    } else if (type === 'card') {
        viewHtml = `
            <div style="text-align: left;">
                <h3 style="margin: 0 0 20px 0; text-align: center; color: #0f172a;">Enter Card Details</h3>
                
                <div style="margin-bottom: 15px;">
                    <label style="font-size: 11px; font-weight: 900; color: #64748b; margin-bottom: 5px; display: block;">CARD NUMBER</label>
                    <input type="text" placeholder="XXXX XXXX XXXX XXXX" style="width: 100%; padding: 14px; border-radius: 8px; border: 2px solid #cbd5e1; font-family: monospace; font-size: 16px; box-sizing: border-box; outline: none; background: white;">
                </div>
                
                <div style="display: flex; gap: 15px; margin-bottom: 25px;">
                    <div style="flex: 1;">
                        <label style="font-size: 11px; font-weight: 900; color: #64748b; margin-bottom: 5px; display: block;">EXPIRY</label>
                        <input type="text" placeholder="MM/YY" style="width: 100%; padding: 14px; border-radius: 8px; border: 2px solid #cbd5e1; font-family: monospace; font-size: 14px; box-sizing: border-box; outline: none; background: white;">
                    </div>
                    <div style="flex: 1;">
                        <label style="font-size: 11px; font-weight: 900; color: #64748b; margin-bottom: 5px; display: block;">CVV</label>
                        <input type="password" placeholder="***" style="width: 100%; padding: 14px; border-radius: 8px; border: 2px solid #cbd5e1; font-family: monospace; font-size: 14px; box-sizing: border-box; outline: none; background: white;">
                    </div>
                </div>
                
                <button onclick="finalizeBooking('Card')" style="width: 100%; padding: 16px; background: #0f172a; color: white; border: none; border-radius: 12px; font-weight: 900; font-size: 15px; cursor: pointer; margin-bottom: 15px; box-shadow: 0 4px 10px rgba(15,23,42,0.3);">Pay ₹${tempBookingData.fare} Securely</button>
            </div>
        `;
    }
    
    dynamicView.innerHTML = `
        ${viewHtml}
        <button onclick="document.getElementById('payment-dynamic-view').style.display='none'; document.getElementById('payment-methods-container').style.display='block';" style="width: 100%; padding: 12px; background: transparent; color: #64748b; border: none; font-weight: 900; cursor: pointer;"><i class="fa-solid fa-arrow-left"></i> Back to Methods</button>
    `;
}

// ==========================================
// 4. FINALIZE BOOKING (BULLETPROOF REDIRECT + DATE + TIMESTAMP)
// ==========================================
function finalizeBooking(paymentMethod = 'Online') {
    const tickets = (typeof getDB === 'function' ? getDB('db_v2_tickets') : []) || [];
    const buses = (typeof getDB === 'function' ? getDB('db_v2_buses') : []) || [];
    const busIdx = buses.findIndex(b => String(b.num) === String(tempBookingData.busNum));
    
    if(busIdx > -1) {
        const modalContent = document.querySelector('#payment-modal .modal-content');
        
        // Show Loading Spinner
        modalContent.innerHTML = `
            <div style="padding: 60px 20px; text-align: center;">
                <div class="spinner" style="margin: 0 auto 20px auto; border-color: #cbd5e1; border-top-color: #3b82f6; width: 50px; height: 50px; border-radius: 50%; border-style: solid; border-width: 4px; animation: spin 1s linear infinite;"></div>
                <h3 style="color: #3b82f6; margin:0; font-size: 20px;">Processing ${paymentMethod}...</h3>
                <p style="color:#64748b; font-size:13px; font-weight: bold; margin-top: 10px;">Securely connecting to bank.<br>Please do not close this window.</p>
            </div>
        `;

        setTimeout(() => {

            let activeUser = 'Passenger';
            if (typeof currentUser !== 'undefined' && currentUser) {
                activeUser = currentUser.email || currentUser.id || 'Passenger';
            }


            tickets.push({
                id: tempBookingData.id, 
                user: activeUser, 
                busNum: String(tempBookingData.busNum),
                route: tempBookingData.route,
                time: String(tempBookingData.time), 
                seat: String(tempBookingData.seat),
                status: 'Booked', 
                fare: tempBookingData.fare, 
                payment: paymentMethod, 
                date: tempBookingData.date || new Date().toLocaleDateString(), // Journey Date
                bookedOn: new Date().toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' }), // Exact purchase time
                issuedAt: new Date().getTime()
            });
            
            if (typeof setDB === 'function') {
                setDB('db_v2_tickets', tickets,true);
            } else {
                localStorage.setItem('db_v2_tickets', JSON.stringify(tickets));
            }
            
            // Show Success Checkmark
            modalContent.innerHTML = `
                <div style="padding: 60px 20px; text-align: center; animation: fadeIn 0.3s ease-out;">
                    <div style="font-size: 70px; color: #10b981; margin-bottom: 15px;"><i class="fa-solid fa-circle-check"></i></div>
                    <h2 style="color:#10b981; margin:10px 0 0 0; font-size: 24px; font-weight: 900;">Payment Successful!</h2>
                    <p style="color:#64748b; font-size:14px; font-weight: bold; margin-top: 10px;">Your seat has been confirmed.</p>
                </div>
            `;

            setTimeout(() => {
             
                const pModal = document.getElementById('payment-modal');
                if (pModal) {
                    pModal.classList.add('hidden');
                    pModal.style.display = ''; 
                }
                

                tempBookingData = null;
                
               
                try {
                    if (typeof pNav === 'function') {
                        pNav('history'); 
                    } else {
                        window.location.reload(); 
                    }
                } catch (err) {
                    console.log("Navigation glitch, safely reloading...");
                    window.location.reload();
                }
                
            }, 1800);

        }, 2000); 
        
    } else {
        alert("Sorry, an error occurred with the bus data.");
    }
}


function cancelTicket(id) {
    if(confirm("Are you sure you want to cancel this ticket?")) {
        const tickets = getDB('db_v2_tickets');
        const tIdx = tickets.findIndex(t => t.id === id);
        if(tIdx > -1) {
            tickets[tIdx].status = 'Cancelled';
            setDB('db_v2_tickets', tickets,true);
            alert("Ticket Cancelled. Refund Processed.");
            pNav('history'); 
        }
    }
}



function closeModal() { 
    document.getElementById('payment-modal').classList.add('hidden'); 
    tempBookingData = null;
}
// --- E-TICKET GENERATION LOGIC ---
function viewTicket(ticketId) {
    const tickets = getDB('db_v2_tickets');
    const ticket = tickets.find(t => t.id === ticketId);
    
    if(ticket) {
        const modal = document.getElementById('ticket-modal');
        const modalContent = modal.querySelector('.modal-content');
        
        // 1. Prepare QR Data
        const qrData = `SmartBus Online | ID: ${ticket.id} | Bus: ${ticket.busNum || 'N/A'} | Fare: ${ticket.fare}`;
        const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(qrData)}&color=000&bgcolor=fffaf0`;

        // 2. Transform the Modal into a Thermal Receipt
        
        modalContent.style = "background:#fffaf0; width:100%; max-width:300px; padding:0; position:relative; overflow:hidden; border:none; box-shadow:0 20px 40px rgba(0,0,0,0.4); font-family:'Courier New', Courier, monospace; color:#000;";

        modalContent.innerHTML = `
            <div style="width:100%; height:8px; background-image: radial-gradient(#fffaf0 4px, transparent 4px); background-size: 12px 10px; background-position: -6px -2px; position:absolute; top:-4px; left:0; z-index:10;"></div>

            <div style="padding: 25px 20px 15px 20px; position:relative;">
                
                <div style="position:absolute; top:50%; left:50%; transform:translate(-50%, -50%); opacity:0.08; z-index:0; pointer-events:none;">
                    <img src="logo.png" style="width:180px; filter:grayscale(100%);">
                </div>

                <div style="position:relative; z-index:1; text-align:center;">
                    <h2 style="margin:0; font-size:24px; font-weight:normal; line-height:1.2;">𝓜𝓪𝓱𝓪𝓵𝓲𝓷𝓰𝓮𝓼𝓱𝔀𝓪𝓻𝓪</h2>
                    <p style="margin:2px 0 10px 0; font-size:10px; font-weight:900; letter-spacing:1px; text-transform:uppercase;">TOURS & TRAVELS</p>
                    
                    <div style="background:#000; color:#fffaf0; display:inline-block; padding:3px 10px; font-size:11px; font-weight:900; border-radius:4px; margin-bottom:15px; letter-spacing:1px;">
                        *** ONLINE BOOKED ***
                    </div>

                                       <div style="border-top:1px dashed #000; border-bottom:1px dashed #000; padding:8px 0; margin-bottom:15px; font-size:11px; text-align:left; font-weight:900;">
                        <div style="display:flex; justify-content:space-between; margin-bottom:3px;"><span>TICKET NO:</span> <span>${ticket.id}</span></div>
                        <div style="display:flex; justify-content:space-between; margin-bottom:3px;"><span>JOURNEY DATE:</span> <span>${ticket.date}</span></div>
                        <div style="display:flex; justify-content:space-between; margin-bottom:3px;"><span>TIME:</span> <span>${ticket.time || '--:--'}</span></div>
                        <div style="display:flex; justify-content:space-between; margin-bottom:3px;"><span>BUS NO:</span> <span>${ticket.busNum || 'N/A'}</span></div>
                        <div style="display:flex; justify-content:space-between; color:#555; font-size:9px;"><span>BOOKED ON:</span> <span>${ticket.bookedOn || 'Legacy'}</span></div>
                    </div>


                    <div style="margin-bottom:15px; font-weight:900;">
                        <div style="font-size:16px; text-transform:uppercase;">
                            ${ticket.route.replace(' to ', '<div style="font-size:10px; margin:2px 0;">TO</div>')}
                        </div>
                    </div>

                    <div style="background:white; padding:10px; display:inline-block; border:1px solid #ddd; margin-bottom:15px; box-shadow:0 2px 5px rgba(0,0,0,0.1);">
                        <img src="${qrUrl}" style="width:130px; height:130px; display:block;">
                    </div>

                    <div style="border-top:1px dashed #000; padding:8px 0; font-size:11px; text-align:left; font-weight:900;">
                        <div style="display:flex; justify-content:space-between; margin-bottom:3px;"><span>PASSENGER:</span> <span>${ticket.user.split('@')[0].toUpperCase()}</span></div>
                        <div style="display:flex; justify-content:space-between; margin-bottom:3px;"><span>SEAT NO:</span> <span>${ticket.seat}</span></div>
                        <div style="display:flex; justify-content:space-between;"><span>STATUS:</span> <span>PAID (ONLINE)</span></div>
                    </div>

                    <div style="border-top:2px solid #000; border-bottom:2px solid #000; padding:10px 0; display:flex; justify-content:space-between; align-items:center; margin-bottom:15px;">
                        <span style="font-size:14px; font-weight:900;">TOTAL FARE</span>
                        <span style="font-size:24px; font-weight:900;">₹${ticket.fare}</span>
                    </div>

                    <p style="font-size:10px; font-weight:900; margin:0; letter-spacing:0.5px;">THANK YOU - HAVE A SAFE JOURNEY</p>
                </div>
            </div>

            <div style="width:100%; height:8px; background-image: radial-gradient(transparent 4px, #fffaf0 4px); background-size: 12px 10px; background-position: -6px -2px; position:relative; bottom:-4px; z-index:10;"></div>
            
            <div style="background:#fff; padding:15px; display:flex; gap:10px; font-family: sans-serif; border-top:1px solid #eee;">
                <button class="primary-btn" onclick="window.print()" style="flex:1; padding:12px; font-size:14px;">🖨️ PRINT PDF</button>
                <button class="danger-btn" onclick="closeTicketModal()" style="flex:1; padding:12px; font-size:14px;">CLOSE</button>
            </div>
        `;

        modal.classList.remove('hidden');
    }
}


function closeTicketModal() {
    document.getElementById('ticket-modal').classList.add('hidden');
}
// ==========================================
// 4. ADMIN MODULE (UI & RENDERERS)
// ==========================================
function aNav(tab) {
    window.currentAppTab = tab;
    const content = document.getElementById('a-content');
    const buses = getDB('db_v2_buses');
    const routes = getDB('db_v2_routes');
    

    const floatingBtn = document.querySelector('.floating-btn, #fab, .add-btn');
    if(floatingBtn) floatingBtn.style.display = 'none';


    const backBtn = `<button onclick="aNav('dashboard')" style="margin-bottom: 20px; background: white; border: 2px solid #e2e8f0; color: #0f172a; padding: 10px 16px; border-radius: 10px; font-weight: 900; font-size: 14px; cursor: pointer; box-shadow: 0 4px 6px rgba(0,0,0,0.02); display: flex; align-items: center; gap: 8px; transition: 0.2s;"><i class="fa-solid fa-arrow-left" style="color: #3b82f6;"></i> Back to Dashboard</button>`;
    
       if(tab === 'dashboard') {
        const tickets = getDB('db_v2_tickets');
        const booked = tickets.filter(t => t.status === 'Booked');
        const rev = booked.reduce((sum, ticket) => sum + ticket.fare, 0);
        
        content.innerHTML = `
            <div style="position: fixed; top: -50px; left: -50px; width: 250px; height: 250px; background: radial-gradient(circle, rgba(59,130,246,0.15) 0%, transparent 70%); z-index: 0; pointer-events: none;"></div>
            <div style="position: fixed; bottom: 50px; right: -50px; width: 300px; height: 300px; background: radial-gradient(circle, rgba(16,185,129,0.1) 0%, transparent 70%); z-index: 0; pointer-events: none;"></div>

            <div style="position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); opacity: 0.05; z-index: 0; pointer-events: none;">
                <img src="logo.png" style="width: 350px; filter: grayscale(100%);">
            </div>

            <div style="position: relative; z-index: 1; background: white; padding: 20px; display: flex; justify-content: space-between; align-items: center; border-radius: 16px; margin-bottom: 20px; box-shadow: 0 4px 6px rgba(0,0,0,0.02); border: 1px solid #e2e8f0;">
                <div style="display: flex; align-items: center; gap: 12px;">
                    <div style="width: 50px; height: 50px; display: flex; align-items: center; justify-content: center;">
                        <img src="logo.png" style="width: 100%; height: 100%; object-fit: contain; mix-blend-mode: multiply;">
                    </div>
                    <div>
                        <h2 style="margin: 0; font-size: 18px; font-weight: 900; color: #0f172a;">MLT Admin</h2>
                        <p style="margin: 0; font-size: 12px; font-weight: bold; color: #64748b;">System Overview</p>
                    </div>
                </div>
                <div style="text-align: right;">
                    <h3 style="margin: 0; font-size: 18px; font-weight: 900; color: #10b981;">₹${rev.toLocaleString()}</h3>
                    <p style="margin: 0; font-size: 10px; font-weight: bold; color: #64748b; text-transform: uppercase;">Total Revenue</p>
                </div>
            </div>

            <div style="position: relative; z-index: 1; background: linear-gradient(135deg, #0f172a, #1e293b); border-radius: 16px; padding: 20px; color: white; margin-bottom: 25px; box-shadow: 0 10px 20px rgba(15, 23, 42, 0.3); overflow: hidden;">
                <i class="fa-solid fa-bullhorn" style="position: absolute; right: -10px; bottom: -10px; font-size: 80px; opacity: 0.1; color: #3b82f6;"></i>
                <div style="position: relative; z-index: 1;">
                    <h3 style="margin: 0 0 10px 0; font-size: 18px; font-weight: 900; color: #60a5fa;">📣 Broadcast Announcement</h3>
                    <p style="margin: 0 0 10px 0; font-size: 12px; font-weight: 600; color: #94a3b8;">Send a live push-alert to all passenger dashboards.</p>
                    <textarea id="admin-msg" rows="2" placeholder="E.g., Heavy rain: Expect 30 min delays..." style="width:100%; padding:10px; border-radius:8px; border:none; margin-bottom:10px; outline:none; font-family:inherit; resize:vertical; background: rgba(255,255,255,0.1); color: white; font-weight:bold; border: 1px solid rgba(255,255,255,0.2);"></textarea>
                    <button onclick="broadcastAnnouncement()" style="width:100%; padding:12px; background: #3b82f6; color: white; border:none; border-radius:8px; font-size: 14px; font-weight: 900; cursor: pointer; box-shadow: 0 4px 6px rgba(59,130,246,0.3);">📤 Send Broadcast</button>
                </div>
            </div>

            <div style="position: relative; z-index: 1; display: grid; grid-template-columns: repeat(2, 1fr); gap: 15px; margin-bottom: 40px;">
                
                <div onclick="aNav('bus-route')" style="background: linear-gradient(135deg, rgba(59, 130, 246, 0.95), rgba(37, 99, 235, 0.95)); backdrop-filter: blur(5px); border-radius: 16px; padding: 20px 10px; text-align: center; box-shadow: 0 8px 20px rgba(59, 130, 246, 0.25); border: 1px solid rgba(255,255,255,0.2); aspect-ratio: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; cursor: pointer; color: white;">
                    <div style="width: 50px; height: 50px; background: rgba(255,255,255,0.2); border-radius: 14px; display: flex; align-items: center; justify-content: center; font-size: 24px; margin-bottom: 12px;"><i class="fa-solid fa-route"></i></div>
                    <div style="font-size: 14px; font-weight: 900;">Bus & Routes</div>
                    <div style="font-size: 10px; color: rgba(255,255,255,0.8); font-weight: bold; margin-top: 4px;">${buses.length} Buses • ${routes.length} Routes</div>
                </div>

                <div onclick="aNav('tracking')" style="background: linear-gradient(135deg, rgba(239, 68, 68, 0.95), rgba(220, 38, 38, 0.95)); backdrop-filter: blur(5px); border-radius: 16px; padding: 20px 10px; text-align: center; box-shadow: 0 8px 20px rgba(239, 68, 68, 0.25); border: 1px solid rgba(255,255,255,0.2); aspect-ratio: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; cursor: pointer; color: white;">
                    <div style="width: 50px; height: 50px; background: rgba(255,255,255,0.2); border-radius: 14px; display: flex; align-items: center; justify-content: center; font-size: 24px; margin-bottom: 12px;"><i class="fa-solid fa-location-dot"></i></div>
                    <div style="font-size: 14px; font-weight: 900;">Live Tracking</div>
                    <div style="font-size: 10px; color: rgba(255,255,255,0.8); font-weight: bold; margin-top: 4px;">Radar & Override</div>
                </div>

                <div onclick="aNav('tourist-admin')" style="background: linear-gradient(135deg, rgba(245, 158, 11, 0.95), rgba(217, 119, 6, 0.95)); backdrop-filter: blur(5px); border-radius: 16px; padding: 20px 10px; text-align: center; box-shadow: 0 8px 20px rgba(245, 158, 11, 0.25); border: 1px solid rgba(255,255,255,0.2); aspect-ratio: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; cursor: pointer; color: white;">
                    <div style="width: 50px; height: 50px; background: rgba(255,255,255,0.2); border-radius: 14px; display: flex; align-items: center; justify-content: center; font-size: 24px; margin-bottom: 12px;"><i class="fa-solid fa-suitcase-rolling"></i></div>
                    <div style="font-size: 14px; font-weight: 900;">Tourist Booking</div>
                    <div style="font-size: 10px; color: rgba(255,255,255,0.8); font-weight: bold; margin-top: 4px;">Manage Requests</div>
                </div>

                <div onclick="aNav('analytics')" style="background: linear-gradient(135deg, rgba(139, 92, 246, 0.95), rgba(124, 58, 237, 0.95)); backdrop-filter: blur(5px); border-radius: 16px; padding: 20px 10px; text-align: center; box-shadow: 0 8px 20px rgba(139, 92, 246, 0.25); border: 1px solid rgba(255,255,255,0.2); aspect-ratio: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; cursor: pointer; color: white;">
                    <div style="width: 50px; height: 50px; background: rgba(255,255,255,0.2); border-radius: 14px; display: flex; align-items: center; justify-content: center; font-size: 24px; margin-bottom: 12px;"><i class="fa-solid fa-chart-pie"></i></div>
                    <div style="font-size: 14px; font-weight: 900;">Analytics</div>
                    <div style="font-size: 10px; color: rgba(255,255,255,0.8); font-weight: bold; margin-top: 4px;">Revenue & Ledgers</div>
                </div>

                <div onclick="aNav('staff')" style="background: linear-gradient(135deg, rgba(16, 185, 129, 0.95), rgba(5, 150, 105, 0.95)); backdrop-filter: blur(5px); border-radius: 16px; padding: 20px 10px; text-align: center; box-shadow: 0 8px 20px rgba(16, 185, 129, 0.25); border: 1px solid rgba(255,255,255,0.2); aspect-ratio: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; cursor: pointer; color: white;">
                    <div style="width: 50px; height: 50px; background: rgba(255,255,255,0.2); border-radius: 14px; display: flex; align-items: center; justify-content: center; font-size: 24px; margin-bottom: 12px;"><i class="fa-solid fa-id-badge"></i></div>
                    <div style="font-size: 14px; font-weight: 900;">Staff & Crew</div>
                    <div style="font-size: 10px; color: rgba(255,255,255,0.8); font-weight: bold; margin-top: 4px;">Ops Hub</div>
                </div>

                <div onclick="aNav('passengers')" style="background: linear-gradient(135deg, rgba(236, 72, 153, 0.95), rgba(219, 39, 119, 0.95)); backdrop-filter: blur(5px); border-radius: 16px; padding: 20px 10px; text-align: center; box-shadow: 0 8px 20px rgba(236, 72, 153, 0.25); border: 1px solid rgba(255,255,255,0.2); aspect-ratio: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; cursor: pointer; color: white;">
                    <div style="width: 50px; height: 50px; background: rgba(255,255,255,0.2); border-radius: 14px; display: flex; align-items: center; justify-content: center; font-size: 24px; margin-bottom: 12px;"><i class="fa-solid fa-users"></i></div>
                    <div style="font-size: 14px; font-weight: 900;">Passengers</div>
                    <div style="font-size: 10px; color: rgba(255,255,255,0.8); font-weight: bold; margin-top: 4px;">User Directory</div>
                </div>

                <div onclick="aNav('timetable')" style="background: linear-gradient(135deg, rgba(6, 182, 212, 0.95), rgba(8, 145, 178, 0.95)); backdrop-filter: blur(5px); border-radius: 16px; padding: 20px 10px; text-align: center; box-shadow: 0 8px 20px rgba(6, 182, 212, 0.25); border: 1px solid rgba(255,255,255,0.2); aspect-ratio: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; cursor: pointer; color: white;">
                    <div style="width: 50px; height: 50px; background: rgba(255,255,255,0.2); border-radius: 14px; display: flex; align-items: center; justify-content: center; font-size: 24px; margin-bottom: 12px;"><i class="fa-solid fa-calendar-days"></i></div>
                    <div style="font-size: 14px; font-weight: 900;">Timetable</div>
                    <div style="font-size: 10px; color: rgba(255,255,255,0.8); font-weight: bold; margin-top: 4px;">Schedule Manager</div>
                </div>

                <div onclick="aNav('support')" style="background: linear-gradient(135deg, rgba(100, 116, 139, 0.95), rgba(71, 85, 105, 0.95)); backdrop-filter: blur(5px); border-radius: 16px; padding: 20px 10px; text-align: center; box-shadow: 0 8px 20px rgba(100, 116, 139, 0.25); border: 1px solid rgba(255,255,255,0.2); aspect-ratio: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; cursor: pointer; color: white;">
                    <div style="width: 50px; height: 50px; background: rgba(255,255,255,0.2); border-radius: 14px; display: flex; align-items: center; justify-content: center; font-size: 24px; margin-bottom: 12px;"><i class="fa-solid fa-headset"></i></div>
                    <div style="font-size: 14px; font-weight: 900;">Support</div>
                    <div style="font-size: 10px; color: rgba(255,255,255,0.8); font-weight: bold; margin-top: 4px;">User Feedback</div>
                </div>

                <div onclick="location.reload()" style="grid-column: span 2; background: linear-gradient(135deg, rgba(15, 23, 42, 0.95), rgba(2, 6, 23, 0.95)); backdrop-filter: blur(5px); border-radius: 16px; padding: 20px; display: flex; align-items: center; justify-content: space-between; color: white; cursor: pointer; box-shadow: 0 8px 20px rgba(15, 23, 42, 0.25); border: 1px solid rgba(255,255,255,0.1);">
                    <div style="display: flex; align-items: center; gap: 15px;">
                        <div style="width: 50px; height: 50px; background: rgba(239, 68, 68, 0.2); border-radius: 14px; display: flex; align-items: center; justify-content: center; font-size: 24px; color: #f87171;"><i class="fa-solid fa-right-from-bracket"></i></div>
                        <div>
                            <div style="font-size: 16px; font-weight: 900; letter-spacing: 0.5px;">Logout Admin</div>
                            <div style="font-size: 11px; color: rgba(255,255,255,0.6); font-weight: bold;">Exit secure dashboard</div>
                        </div>
                    </div>
                    <i class="fa-solid fa-chevron-right" style="color: rgba(255,255,255,0.4);"></i>
                </div>

            </div>
        `;
    } 
 
    else if(tab === 'tourist-admin') {
        const touristReqs = getDB('db_v2_tourist').reverse();
        const buses = getDB('db_v2_buses');
        
        let busOptions = '<option value="" disabled selected>Select Bus to Allot...</option>';
        buses.forEach(b => {
            busOptions += `<option value="${b.num}">Bus ${b.num} (Capacity: ${b.cap})</option>`;
        });

        let reqHtml = touristReqs.map(c => {
            let actionArea = '';
            
            if(c.status === 'Pending') {
                actionArea = `
                    <div style="background:#f8fafc; padding:15px; border-radius:8px; border:1px solid #e2e8f0; margin-top:15px;">
                        <label style="font-size:11px; font-weight:800; color:#64748b; letter-spacing: 0.5px;">ALLOT BUS & SET PRICE</label>
                        <select id="allot-bus-${c.id}" style="width:100%; padding:12px; margin:8px 0; border-radius:8px; border:1px solid #cbd5e1; outline:none;">
                            ${busOptions}
                        </select>
                        <input type="number" id="allot-cost-${c.id}" placeholder="Total Cost (₹)" style="width:100%; padding:12px; margin:0 0 12px 0; border-radius:8px; border:1px solid #cbd5e1; outline:none;">
                        <button class="primary-btn" onclick="approveTourist('${c.id}')" style="width:100%; padding:14px; background:#10b981; border-radius:8px; font-size: 15px;">Approve & Send Quote</button>
                    </div>
                `;
            } else if (c.status === 'Approved') {
                actionArea = `<div style="margin-top:15px; padding:12px; background:#fef3c7; color:#b45309; border-radius:8px; font-weight:bold; text-align:center; border: 1px dashed #f59e0b;">Waiting for Passenger Payment<br><span style="font-size:12px;">Quoted: ₹${c.cost} | Allotted: Bus ${c.busNum}</span></div>`;
            } else if (c.status === 'Paid') {
                actionArea = `<div style="margin-top:15px; padding:12px; background:#dcfce7; color:#166534; border-radius:8px; font-weight:bold; text-align:center; border: 1px dashed #10b981;">Fully Paid (ONLINE) & Confirmed<br><span style="font-size:12px;">Bus ${c.busNum} Dispatched</span></div>`;
            } else if (c.status === 'Confirmed (Cash)') {
                actionArea = `<div style="margin-top:15px; padding:12px; background:#fdf2f8; color:#be185d; border-radius:8px; font-weight:bold; text-align:center; border: 1px dashed #fbcfe8;">Confirmed - Cash Pending<br><span style="font-size:12px;">Bus ${c.busNum} Dispatched. Collect ₹${c.cost} after trip.</span></div>`;
            }

            return `
                <div class="card" style="margin-bottom:20px; border-top: 4px solid ${(c.status === 'Paid' || c.status === 'Confirmed (Cash)') ? '#10b981' : (c.status==='Approved' ? '#3b82f6' : '#f59e0b')}; box-shadow: 0 4px 10px rgba(0,0,0,0.03);">
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:15px;">
                        <div>
                            <h3 style="margin:0; font-size:18px; color:#0f172a;">${c.purpose}</h3>
                            <p style="margin:4px 0 0 0; font-size:13px; color:#3b82f6; font-weight: bold;">User: ${c.user}</p>
                        </div>
                        <span style="font-size:11px; font-weight:900; background:#e2e8f0; color: #475569; padding:4px 8px; border-radius:6px; text-transform: uppercase;">${c.status}</span>
                    </div>
                    <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px; font-size:13px; color:#475569; background: #f8fafc; padding: 12px; border-radius: 8px;">
                        <div><i class="fa-solid fa-map-pin" style="color:#94a3b8;"></i> <b>From:</b> ${c.from}</div>
                        <div><i class="fa-solid fa-flag-checkered" style="color:#94a3b8;"></i> <b>To:</b> ${c.to}</div>
                        
                        <div style="grid-column: span 2;"><i class="fa-solid fa-calendar-days" style="color:#94a3b8;"></i> <b>Dates:</b> ${c.startDate || c.date} to ${c.endDate || c.date}</div>
                        
                        <div><i class="fa-solid fa-users" style="color:#94a3b8;"></i> <b>Pax:</b> ${c.pax}</div>
                    </div>
                    ${actionArea}
                </div>
            `;
        }).join('');

        if(!reqHtml) reqHtml = `<div class="card" style="text-align:center; padding:40px;"><h1 style="margin:0; font-size: 40px;">📅</h1><p style="color:#64748b; font-weight: bold;">No tourist requests pending.</p></div>`;

        content.innerHTML = `
            ${backBtn}
            <div style="margin-bottom: 20px;">
                <h2 style="margin-bottom: 5px;"><i class="fa-solid fa-suitcase-rolling" style="color:var(--primary); margin-right:8px;"></i> Tourist Bookings</h2>
                <p style="color:#64748b; margin-top:0; font-size:14px;">Review tourist requests, allot buses, and send quotes to users.</p>
            </div>
            ${reqHtml}
        `;
    }
    else if(tab === 'bus-route') {
        const touristReqs = getDB('db_v2_tourist');
        const todayObj = new Date();
        const yyyy = todayObj.getFullYear();
        const mm = String(todayObj.getMonth() + 1).padStart(2, '0');
        const dd = String(todayObj.getDate()).padStart(2, '0');
        const todayFormatted = `${yyyy}-${mm}-${dd}`;

        content.innerHTML = `
            ${backBtn}
            <h2><i class="fa-solid fa-bus" style="color:var(--primary); margin-right:8px;"></i> Bus & Route Management</h2>
            <div class="grid-cards">
                <div class="card">
                    <h3>1. Register Bus</h3>
                    <input type="text" id="a-bnum" placeholder="Bus No." class="form-group" style="padding:10px; width:100%; margin-bottom:5px;">
                    <input type="number" id="a-bcap" placeholder="Capacity" class="form-group" style="padding:10px; width:100%; margin-bottom:5px;">
                    <input type="text" id="a-bcid" placeholder="Conductor ID (e.g. C101)" class="form-group" style="padding:10px; width:100%; margin-bottom:5px;">
                    <button class="action-btn mt-10" onclick="addBus()" style="width:100%;">Save Bus</button>
                </div>
                
                <div class="card">
                    <h3>2. Create Route</h3>
                    <input type="text" id="a-rname" placeholder="Route Name" class="form-group" style="padding:10px; width:100%; margin-bottom:5px;">
                    
                    <label style="font-size:12px; font-weight:bold; color:#64748b;">ROUTE STOPS (MANUAL GPS PICKER)</label>
                    <div style="display:flex; gap:10px; margin-bottom:10px; margin-top:5px;">
                        <input type="text" id="a-rstops" placeholder="Tap button to pick on map ➔" style="padding:10px; width:100%; background:#f1f5f9; border:1px solid #cbd5e1; border-radius:6px;" readonly>
                        <button onclick="openMapPicker()" style="background:#2563eb; color:white; border:none; padding:10px 15px; border-radius:6px; cursor:pointer; font-weight:bold; white-space:nowrap; box-shadow:0 4px 6px rgba(37,99,235,0.3);">
                            <i class="fa-solid fa-map"></i> Draw Map
                        </button>
                    </div>

                    <div style="display:flex; gap:10px; margin-bottom:5px;">
                        <input type="number" id="a-rdist" placeholder="Dist(km)" style="padding:10px; width:100%;">
                        <input type="number" id="a-rprice" placeholder="Fare" style="padding:10px; width:100%;">
                    </div>
                    <button class="action-btn mt-10" onclick="addRoute()" style="width:100%;">Save Route</button>
                </div>

                
                <div class="card">
                    <h3>3. Add to Daily Routine</h3>
                    <select id="a-selb" class="form-group" style="padding:10px; width:100%; margin-bottom:5px;"><option disabled selected>Select Bus...</option>${buses.map(b=>`<option value="${b.num}">${b.num}</option>`).join('')}</select>
                    <select id="a-selr" class="form-group" style="padding:10px; width:100%; margin-bottom:5px;"><option disabled selected>Select Route...</option>${routes.map(r=>`<option value="${r.name}">${r.name}</option>`).join('')}</select>
                    <input type="time" id="a-time" class="form-group" style="padding:10px; width:100%; margin-bottom:5px;">
                    <button class="primary-btn mt-10" onclick="assignBus()" style="width:100%;">Add to Routine</button>
                </div>
            </div>
            
            <h3 class="mt-10">Manage Routes</h3>
            <div class="card" style="overflow-x:auto;">
                <table>
                    <tr><th>Name</th><th>Stops</th><th>Pricing</th><th>Actions</th></tr>
                    ${routes.length > 0 ? routes.map((r, index) => `
                        <tr>
                            <td><b>${r.name}</b></td>
                            <td>${r.stops.join(' ➔ ')}</td>
                            <td>${r.dist}km<br><span style="color:#10b981;">₹${r.price||15}/stop</span></td>
                            <td>
                                <button class="action-btn" style="padding:6px 10px; margin-right:5px;" onclick="editRoute(${index})">Edit</button> 
                                <button class="danger-btn" style="padding:6px 10px;" onclick="deleteRoute(${index})">Del</button>
                            </td>
                        </tr>
                    `).join('') : '<tr><td colspan="4">No routes found.</td></tr>'}
                </table>
            </div>

            <h3 class="mt-10">Live Fleet Routine</h3>
            <div class="card" style="overflow-x:auto;">
                <table>
                    <tr><th>Bus & Cap</th><th>Daily Schedule</th><th>Status</th></tr>
                    ${buses.length > 0 ? buses.map(b => {
                        
                        const isOnTouristDuty = touristReqs.some(tr => 
                            tr.busNum === String(b.num) && 
                            tr.date === todayFormatted && 
                            (tr.status === 'Paid' || tr.status === 'Confirmed (Cash)')
                        );

                        let scheduleHtml = isOnTouristDuty 
                            ? '<span style="color:#ef4444; font-weight:bold;">🚫 Cancelled (On Tourist Trip)</span>' 
                            : (b.assignedRoutes && b.assignedRoutes.length > 0 ? b.assignedRoutes.map(r => `<span style="color:#2563eb; font-weight:bold;">${r.time}</span> - ${r.route}`).join('<hr style="margin:4px 0; border-top:1px dashed #cbd5e1;">') : 'No Routine Assigned');

                        let statusHtml = isOnTouristDuty
                            ? '<span style="background:#fee2e2; color:#b91c1c; padding:4px 8px; border-radius:6px; font-weight:bold; font-size:11px;">Tourist Trip</span>'
                            : `<select onchange="updateBusStatus('${b.num}', this.value)" style="padding:4px; font-size:12px; border-radius:4px;">
                                    <option value="${b.status}" selected disabled>${b.status}</option>
                                    <option value="Running">Running</option>
                                    <option value="Idle">Idle</option>
                                    <option value="Cancelled">Cancelled</option>
                                </select>`;

                        return `
                        <tr>
                            <td>
                                <b>${b.num}</b><br>
                                <span style="font-size:12px; color:#64748b;">Cap: ${b.cap}</span><br>
                                <div style="display:flex; align-items:center; gap:5px; margin-top:2px;">
                                    <span style="font-size:12px; color:#f59e0b; font-weight:bold;">Cond: ${b.conductor || 'None'}</span>
                                    <button onclick="editConductor('${b.num}', '${b.conductor || ''}')" style="background:transparent; border:none; cursor:pointer; color:#3b82f6; font-size:12px; padding:0;" title="Edit Conductor">✏️</button>
                                </div>
                            </td>
                            <td style="font-size:13px;">${scheduleHtml}</td>
                            <td>${statusHtml}</td>
                        </tr>
                        `;
                    }).join('') : '<tr><td colspan="3">No buses registered.</td></tr>'}
                </table>
            </div>
        `;
    }
    else if(tab === 'tracking') {
        var trackingRows = '';
        

        var trackingBuses = (typeof getDB === 'function' ? getDB('db_v2_buses') : []) || [];
        var trackingRoutes = (typeof getDB === 'function' ? getDB('db_v2_routes') : []) || [];
        
        trackingBuses.filter(function(b) { return b.assignedRoutes && b.assignedRoutes.length > 0; }).forEach(function(b) {
            var activeIdx = b.activeRouteIndex || 0;
            if (activeIdx >= b.assignedRoutes.length) activeIdx = 0;
            var activeRoutine = b.assignedRoutes[activeIdx];
            var routeObj = trackingRoutes.find(function(r) { return r.name === activeRoutine.route; });
            
            if(routeObj && routeObj.stops && routeObj.stops.length > 0) {
                var routineOptions = b.assignedRoutes.map(function(ar, i) { 
                    return `<option value="${i}" ${activeIdx == i ? 'selected' : ''}>${ar.time} - ${ar.route}</option>`; 
                }).join('');
                
                var stopOptions = routeObj.stops.map(function(stop, i) { 
                    return `<option value="${i}" ${b.currentStopIndex == i ? 'selected' : ''}>${stop}</option>`; 
                }).join('');
                
                var etaInputs = routeObj.stops.map(function(stop, i) {
                    var t = (b.stopTimes && b.stopTimes[i]) ? b.stopTimes[i] : '';
                    return `
                        <div style="display: flex; justify-content: space-between; align-items: center; padding: 12px 0; border-bottom: 1px dashed #cbd5e1;">
                            <span style="font-size: 15px; color: #334155; font-weight: 600; display: flex; align-items: center; gap: 10px;">
                                <span style="display:inline-block; width:10px; height:10px; border-radius:50%; background:#94a3b8; border: 2px solid white; box-shadow: 0 0 0 1px #cbd5e1;"></span>
                                ${stop}
                            </span>
                            <input type="time" id="eta-${b.num}-${i}" value="${t}" style="padding: 8px 12px; border-radius: 8px; border: 1px solid #cbd5e1; font-family: monospace; font-size: 15px; width: 140px; background: white; outline: none;">
                        </div>
                    `;
                }).join('');

                trackingRows += `
                    <div style="background: white; margin-bottom: 25px; border-radius: 16px; box-shadow: 0 10px 30px rgba(0,0,0,0.08); overflow: hidden; border: 1px solid #f1f5f9;">
                        <div style="background: linear-gradient(135deg, var(--primary), #3b82f6); padding: 20px; color: white;">
                            <div style="display: flex; justify-content: space-between; align-items: center;">
                                <h3 style="margin: 0; font-size: 24px; font-weight: 800;">🚍 Bus ${b.num}</h3>
                                <span style="background: rgba(255,255,255,0.2); padding: 5px 12px; border-radius: 20px; font-size: 12px; font-weight: bold; border: 1px solid rgba(255,255,255,0.4);">📡 LIVE OVERRIDE</span>
                            </div>
                        </div>
                        
                        <div style="padding: 25px 20px;">
                            <div style="margin-bottom: 25px; border-left: 4px solid var(--primary); padding-left: 10px;">
                                <label style="display: block; font-size: 12px; font-weight: 800; color: #64748b; text-transform: uppercase; margin-bottom: 8px;">🔄 1. Select Active Trip</label>
                                <select id="routine-${b.num}" onchange="switchBusRoutine('${b.num}', this.value)" style="width: 100%; padding: 12px; border-radius: 8px; border: 2px solid #e2e8f0; font-size: 16px; font-weight: bold; color: var(--primary); background: #eff6ff; outline: none; cursor: pointer;">
                                    ${routineOptions}
                                </select>
                            </div>
                            <div style="margin-bottom: 25px;">
                                <label style="display: block; font-size: 12px; font-weight: 800; color: #64748b; text-transform: uppercase; margin-bottom: 8px;">📍 2. Update Current Stop</label>
                                <select id="loc-${b.num}" style="width: 100%; padding: 14px; border-radius: 10px; border: 2px solid #e2e8f0; font-size: 16px; font-weight: 600; color: #0f172a; background: #f8fafc; outline: none; cursor: pointer;">
                                    ${stopOptions}
                                </select>
                            </div>
                            <div style="background: #f8fafc; border-radius: 12px; padding: 20px; border: 1px solid #e2e8f0;">
                                <label style="display: block; font-size: 12px; font-weight: 800; color: #64748b; text-transform: uppercase; margin-bottom: 15px;">🕒 3. Set Arrival Times</label>
                                <div style="max-height: 280px; overflow-y: auto; padding-right: 10px;">
                                    ${etaInputs}
                                </div>
                            </div>
                            <button class="primary-btn" style="width: 100%; padding: 16px; font-size: 16px; font-weight: 800; border-radius: 12px; margin-top: 25px; background: linear-gradient(135deg, #10b981, #059669); box-shadow: 0 8px 15px rgba(16,185,129,0.3);" onclick="updateBusLocation('${b.num}', ${routeObj.stops.length})">
                                💾 Broadcast Updates
                            </button>
                        </div>
                    </div>
                `;
            }
        });
        
                content.innerHTML = `
            ${backBtn}
            <div style="margin-bottom: 20px; background: white; padding: 15px; border-radius: 12px; box-shadow: 0 4px 10px rgba(0,0,0,0.05); border: 1px solid #f1f5f9;">
                <h2 style="margin: 0; font-size: 18px;">🌍 BUS Tracking Radar</h2>
            </div>

            <div style="margin-bottom: 15px; border-top: 2px dashed #cbd5e1; padding-top: 20px;">
                <h2 style="margin-bottom: 5px;">📍 Manual Hardware Override</h2>
                <p style="color:#64748b; margin-top:0; font-size:15px;">Force-update fleet positions if conductor ETM hardware fails.</p>
            </div>
            
            ${trackingRows || '<div class="card" style="text-align:center; padding: 40px;"><h1 style="font-size:40px; margin:0;">📭</h1><h3 style="color:#64748b;">No active buses on routes.</h3></div>'}
        `;
    }

    else if(tab === 'timetable') {
        let scheduleRows = '';
        let selectOptions = '<option disabled selected>Select bus & route...</option>';
        buses.forEach(b => {
            if(b.assignedRoutes) b.assignedRoutes.forEach(ar => {
                selectOptions += `<option value="${b.num}|${ar.route}">${b.num} (${ar.route})</option>`;
                scheduleRows += `<tr><td><b>${b.num}</b></td><td>${ar.route}</td><td>🕒 ${ar.time || 'Not Configured'}</td></tr>`;
            });
        });
        content.innerHTML = `${backBtn} <h2>📅 Timetable Management</h2><div class="card"><select id="t-bus" class="form-group">${selectOptions}</select><input type="time" id="t-time" class="form-group"><button class="action-btn" onclick="updateTimetable()">Update Time</button></div><div class="card" style="overflow-x:auto; margin-top:20px;"><table><tr><th>Bus</th><th>Route</th><th>Time</th></tr>${scheduleRows || '<tr><td colspan="3">No schedules found.</td></tr>'}</table></div>`;
    }
    else if (tab === 'passengers') {
        // --- 1. Fetch Users and Tickets ---
        var usersDb = (typeof getDB === 'function' ? getDB('db_v2_users') : []) || JSON.parse(localStorage.getItem('db_v2_users') || '[]');
        var ticketsDb = (typeof getDB === 'function' ? getDB('db_v2_tickets') : []) || JSON.parse(localStorage.getItem('db_v2_tickets') || '[]');

        // --- 2. Generate the User Cards ---
        var usersHtml = '';
        if (usersDb.length === 0) {
            usersHtml = `<div style="text-align:center; padding: 30px; color: #64748b; background: white; border-radius: 12px; border: 1px dashed #cbd5e1;">No registered passengers found.</div>`;
        } else {
            usersHtml = usersDb.map(function(u, index) {

                var userTickets = ticketsDb.filter(function(t) { return t.user === u.email; }).reverse();
                

                var totalSpent = userTickets.reduce(function(sum, t) { 
                    return sum + (t.status !== 'Cancelled' ? Number(t.fare || 0) : 0); 
                }, 0);
                

                var historyRows = '';
                if (userTickets.length === 0) {
                    historyRows = `<p style="font-size: 12px; color: #94a3b8; text-align: center; margin: 15px 0;">No trips booked yet.</p>`;
                } else {
                    historyRows = userTickets.map(function(t) {
                        var statusColor = t.status === 'Cancelled' ? '#ef4444' : '#10b981';
                        return `
                            <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px 0; border-bottom: 1px dashed #e2e8f0;">
                                <div>
                                    <p style="margin: 0; font-size: 13px; font-weight: bold; color: #334155;">${t.route}</p>
                                    <p style="margin: 2px 0 0 0; font-size: 11px; color: #64748b;">${t.date} • Seat ${t.seat || 'Any'}</p>
                                </div>
                                <div style="text-align: right;">
                                    <p style="margin: 0; font-size: 13px; font-weight: bold; color: #0f172a;">₹${t.fare}</p>
                                    <p style="margin: 2px 0 0 0; font-size: 9px; font-weight: bold; color: ${statusColor}; text-transform: uppercase;">${t.status}</p>
                                </div>
                            </div>
                        `;
                    }).join('');
                }


                var avatarHtml = u.profilePic 
                    ? `<img src="${u.profilePic}" style="width: 100%; height: 100%; object-fit: cover; border-radius: 50%;">`
                    : `${(u.name || 'U').charAt(0).toUpperCase()}`;


                return `
                    <div style="background: white; border: 1px solid #e2e8f0; border-radius: 14px; margin-bottom: 15px; box-shadow: 0 4px 10px rgba(0,0,0,0.02); overflow: hidden;">
                        
                        <div style="padding: 15px; display: flex; justify-content: space-between; align-items: flex-start;">
                            <div style="display: flex; gap: 12px; align-items: center;">
                                <div style="background: linear-gradient(135deg, #3b82f6, #2563eb); color: white; min-width: 48px; height: 48px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 20px; font-weight: bold; overflow: hidden; border: 2px solid #e2e8f0; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
                                    ${avatarHtml}
                                </div>
                                <div>
                                    <h3 style="margin: 0; color: #0f172a; font-size: 16px;">${u.name || 'Passenger'}</h3>
                                    <p style="margin: 2px 0 0 0; color: #3b82f6; font-size: 12px; font-weight: bold;">${u.email}</p>
                                    
                                    <p style="margin: 6px 0 0 0; color: #64748b; font-size: 11px;"><i class="fa-solid fa-phone" style="color: #94a3b8; width: 12px;"></i> ${u.phone || 'No phone'}</p>
                                    <p style="margin: 2px 0 0 0; color: #64748b; font-size: 11px;"><i class="fa-solid fa-map-pin" style="color: #94a3b8; width: 12px;"></i> ${u.address || 'No address'}</p>
                                </div>
                            </div>
                            <div style="text-align: right; min-width: 70px;">
                                <p style="margin: 0; font-size: 10px; color: #64748b; font-weight: bold; text-transform: uppercase;">Lifetime Value</p>
                                <h3 style="margin: 0; color: #10b981; font-size: 16px;">₹${totalSpent.toLocaleString()}</h3>
                            </div>
                        </div>
                        
                        <div style="background: #f8fafc; padding: 10px 15px; border-top: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: center;">
                            <span style="font-size: 12px; font-weight: bold; color: #475569;"><i class="fa-solid fa-ticket" style="color: #3b82f6;"></i> ${userTickets.length} Total Trips</span>
                            
                            <button onclick="var hist = document.getElementById('user-hist-${index}'); if(hist.style.display==='none'){hist.style.display='block'; this.innerHTML='Hide History'; this.style.background='#bfdbfe';}else{hist.style.display='none'; this.innerHTML='View History'; this.style.background='transparent';}" style="background: transparent; color: #1d4ed8; border: 1px solid #bfdbfe; padding: 6px 12px; border-radius: 6px; font-weight: bold; font-size: 11px; cursor: pointer; transition: 0.2s;">
                                View History
                            </button>
                        </div>

                        <div id="user-hist-${index}" style="display: none; padding: 0 15px 15px 15px; background: #f8fafc;">
                            <h4 style="margin: 10px 0; font-size: 11px; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.5px;">Ticket Log</h4>
                            ${historyRows}
                        </div>
                    </div>
                `;
            }).join('');
        }

        // --- 3. Render the Screen ---
        content.innerHTML = `
            ${backBtn}
            <div style="margin-bottom: 20px;">
                <h2 style="margin-bottom: 5px;">👥 Passenger Directory</h2>
                <p style="color:#64748b; margin-top:0; font-size:14px;">View registered users, updated profiles, and travel history.</p>
            </div>

            <div style="background: #1a1b21; padding: 20px; border-radius: 16px; margin-bottom: 25px; display: flex; align-items: center; justify-content: space-between; border-left: 4px solid #3b82f6; box-shadow: 0 10px 20px rgba(0,0,0,0.1);">
                <div>
                    <p style="color: #94a3b8; margin: 0 0 5px 0; font-size: 12px; font-weight: 600; text-transform: uppercase;">Total Registered</p>
                    <h2 style="color: white; margin: 0; font-size: 28px;">${usersDb.length} <span style="font-size: 14px; color: #64748b;">Users</span></h2>
                </div>
                <div style="background: rgba(59, 130, 246, 0.2); width: 50px; height: 50px; border-radius: 50%; display: flex; align-items: center; justify-content: center;">
                    <i class="fa-solid fa-users" style="color: #60a5fa; font-size: 22px;"></i>
                </div>
            </div>

            <div style="padding-bottom: 40px;">
                ${usersHtml}
            </div>
        `;
    }
    else if (tab === 'staff') {
 
        var fleetBuses = getDB('db_v2_buses');
     var condTickets = getDB('db_v2_tickets');

var maintLogs = getDB('db_v2_maintenance');
var staffDb = getDB('db_v2_staff');


        // --- 2. MODULE 1: CONDUCTOR LOGIC ---
        var activeBuses = fleetBuses.filter(function(b) { return b.assignedRoutes && b.assignedRoutes.length > 0; });
        var selectedBusNum = window.currentConductorBus || (activeBuses.length > 0 ? activeBuses[0].num : null);

        var busSelectorHtml = `<select onchange="window.currentConductorBus = this.value; aNav('staff');" style="width: 100%; padding: 12px; border-radius: 8px; border: 2px solid #f97316; margin-bottom: 15px; outline: none; font-weight: bold; background: white; color: #f97316; cursor: pointer;">`;
        if (activeBuses.length === 0) busSelectorHtml += `<option value="">No active buses found</option>`;
        else {
            activeBuses.forEach(function(b) {
                var isSel = (b.num === selectedBusNum) ? 'selected' : '';
                busSelectorHtml += `<option value="${b.num}" ${isSel}>Bus ${b.num}</option>`;
            });
        }
        busSelectorHtml += `</select>`;

        var passengerHtml = '';
        var tripInfoHtml = '';

        if (selectedBusNum) {
            var myBus = activeBuses.find(function(b) { return b.num === selectedBusNum; });
            var activeRouteIdx = myBus.activeRouteIndex || 0;
            if (activeRouteIdx >= myBus.assignedRoutes.length) activeRouteIdx = 0;
            var activeTrip = myBus.assignedRoutes[activeRouteIdx];

            tripInfoHtml = `
                <div style="background: #fff8f1; border-left: 4px solid #f97316; padding: 12px; border-radius: 8px; margin-bottom: 15px;">
                    <p style="margin: 0; color: #f97316; font-size: 11px; font-weight: 800; text-transform: uppercase;">Active Trip</p>
                    <h3 style="margin: 3px 0 0 0; color: #0f172a; font-size: 16px;">${activeTrip.route} <span style="font-size: 13px; color:#64748b;">(${activeTrip.time})</span></h3>
                </div>
            `;

            // 3-Key Lock for Passengers
            var validPassengers = condTickets.filter(function(t) {
                return t.busNum === myBus.num && t.route === activeTrip.route && t.time === activeTrip.time && (t.status === 'Booked' || t.status === 'Onboard');
            });

            if (validPassengers.length === 0) {
                passengerHtml = `<div style="text-align:center; padding: 15px; color: #64748b; background: white; border-radius: 8px; border: 1px dashed #cbd5e1; font-size:13px;">No passengers booked yet.</div>`;
            } else {
                passengerHtml = validPassengers.map(function(t) {
                    var isOnboard = t.status === 'Onboard';
                    var statusColor = isOnboard ? '#10b981' : '#f59e0b'; 
                    var btnHtml = isOnboard 
                        ? `<button disabled style="background: #f1f5f9; color: #94a3b8; border: none; padding: 6px 10px; border-radius: 6px; font-weight: bold; font-size:12px;"><i class="fa-solid fa-check-double"></i> Boarded</button>`
                        : `<button class="primary-btn" onclick="checkInPassenger('${t.id}')" style="padding: 6px 10px; border-radius: 6px; font-weight: bold; cursor: pointer; font-size:12px;"><i class="fa-solid fa-qrcode"></i> Check In</button>`;

                    return `
                        <div style="background: white; border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px; margin-bottom: 8px; display: flex; justify-content: space-between; align-items: center;">
                            <div>
                                <h4 style="margin: 0; color: #0f172a; font-size: 14px;">${t.name || 'Passenger'} <span style="font-size: 9px; background: ${statusColor}20; color: ${statusColor}; padding: 2px 4px; border-radius: 4px;">${t.status}</span></h4>
                                <p style="margin: 2px 0 0 0; color: #64748b; font-size: 11px;">Seat: <b style="color: #f97316;">${t.seatNum || 'Any'}</b></p>
                            </div>
                            <div>${btnHtml}</div>
                        </div>
                    `;
                }).join('');
            }
        }

        // --- 3. MODULE 2: STAFF & CREW LOGIC ---
        var staffHtml = staffDb.map(function(s) {
            var iconHtml = s.role === 'Driver' ? '<i class="fa-solid fa-steering-wheel" style="color: #3b82f6;"></i>' : '<i class="fa-solid fa-ticket" style="color: #f97316;"></i>';
            var badgeHtml = (s.badges || '').split(',').filter(function(b){return b.trim() !== '';}).map(function(b) {
                return `<span style="background: rgba(16, 185, 129, 0.1); color: #10b981; border: 1px solid #10b981; padding: 2px 6px; border-radius: 10px; font-size: 9px; font-weight: bold; margin-right: 4px;"><i class="fa-solid fa-medal"></i> ${b.trim()}</span>`;
            }).join('');
            if(!badgeHtml) badgeHtml = `<span style="color: #94a3b8; font-size: 10px;">No badges</span>`;

            var complaints = Number(s.complaints || 0);
            var compHtml = complaints > 0 ? `<span style="color: #ef4444; font-size: 11px; font-weight: bold;"><i class="fa-solid fa-triangle-exclamation"></i> ${complaints} Issues</span>` : `<span style="color: #10b981; font-size: 11px; font-weight: bold;"><i class="fa-solid fa-shield-check"></i> Clean</span>`;

            return `
                <div style="background: white; border: 1px solid #e2e8f0; border-radius: 12px; padding: 12px; margin-bottom: 10px; box-shadow: 0 2px 5px rgba(0,0,0,0.02);">
                    <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 8px;">
                        <div style="display: flex; gap: 10px; align-items: center;">
                            <div style="background: #f8fafc; border-radius: 50%; width: 35px; height: 35px; display: flex; align-items: center; justify-content: center; font-size: 16px; border: 1px solid #e2e8f0;">${iconHtml}</div>
                            <div>
                                <h3 style="margin: 0; color: #0f172a; font-size: 15px;">${s.name}</h3>
                                <p style="margin: 0; color: #64748b; font-size: 11px; font-weight: bold;">${s.role} • ${s.experience} Yrs Exp</p>
                            </div>
                        </div>
                        <div style="text-align: right;">
                            <p style="margin: 0; color: #64748b; font-size: 9px; text-transform: uppercase;">Salary</p>
                            <h3 style="margin: 0; color: #0f172a; font-size: 14px;">₹${Number(s.salary).toLocaleString()}</h3>
                        </div>
                    </div>
                    <div style="margin-bottom: 8px;">${badgeHtml}</div>
                    <div style="display: flex; justify-content: space-between; align-items: center; border-top: 1px dashed #e2e8f0; padding-top: 8px;">
                        ${compHtml}
                        <button onclick="addComplaint('${s.id}')" style="background: white; color: #ef4444; border: 1px solid #fca5a5; padding: 4px 8px; border-radius: 4px; font-size: 10px; font-weight: bold; cursor: pointer;">Report</button>
                    </div>
                </div>
            `;
        }).join('');
        if(!staffHtml) staffHtml = `<div style="text-align:center; padding: 15px; color: #64748b; background: white; border-radius: 8px; border: 1px dashed #cbd5e1; font-size: 13px;">No crew added yet.</div>`;

        // --- 4. MODULE 3: MAINTENANCE LOGIC ---
        var totalMaintCost = maintLogs.reduce(function(sum, log) { return sum + Number(log.cost || 0); }, 0);
        var busOptionsMaint = fleetBuses.map(function(b) { return `<option value="${b.num}">Bus ${b.num}</option>`; }).join('');
        if(!busOptionsMaint) busOptionsMaint = `<option value="">No buses</option>`;

        var logRows = maintLogs.slice().reverse().map(function(log) {
            var icon = log.type === 'Fuel' ? 'fa-gas-pump' : (log.type === 'Repair' ? 'fa-wrench' : 'fa-clipboard-check');
            return `
                <div style="background: white; border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px; margin-bottom: 8px; display: flex; justify-content: space-between; align-items: center;">
                    <div style="display: flex; gap: 8px; align-items: center;">
                        <div style="background: #f8fafc; border-radius: 50%; width: 28px; height: 28px; display: flex; align-items: center; justify-content: center; border: 1px solid #e2e8f0;"><i class="fa-solid ${icon}" style="color: #64748b; font-size: 12px;"></i></div>
                        <div>
                            <h4 style="margin: 0; color: #0f172a; font-size: 13px;">Bus ${log.bus} - ${log.type}</h4>
                            <p style="margin: 0; color: #94a3b8; font-size: 10px;">${log.date}</p>
                        </div>
                    </div>
                    <h3 style="margin: 0; color: #ef4444; font-size: 13px;">-₹${Number(log.cost).toLocaleString()}</h3>
                </div>
            `;
        }).join('');
        if(!logRows) logRows = `<div style="text-align:center; padding: 15px; color: #64748b; background: white; border-radius: 8px; border: 1px dashed #cbd5e1; font-size: 13px;">No logs.</div>`;

        // --- 5. RENDER THE MEGA HUB ---
        content.innerHTML = `
            ${backBtn}
            <div style="margin-bottom: 20px;">
                <h2 style="margin-bottom: 5px;">🚌 Operations Hub</h2>
                <p style="color:#64748b; margin-top:0; font-size:14px;">Manage passengers, crew, and expenses.</p>
            </div>
             <div style="background: #f8fafc; padding: 15px; border-radius: 16px; border: 1px solid #e2e8f0; margin-bottom: 20px;">
                <h3 style="margin-top: 0; margin-bottom: 12px; font-size: 16px; color: #0f172a;"><i class="fa-solid fa-lock" style="color: #ef4444;"></i> System Security (Logins)</h3>
                
                <div style="background: white; border-radius: 12px; padding: 15px; border: 1px solid #cbd5e1; margin-bottom: 15px;">
                    <h4 style="margin: 0 0 10px 0; color: #334155; font-size: 14px;">Admin Credentials</h4>
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 10px;">
                        <div>
                            <label style="font-size: 11px; font-weight: 800; color: #64748b;">ADMIN USERNAME</label>
                            <input type="text" id="sec-admin-user" value="${(getDB('db_v2_settings') && getDB('db_v2_settings').adminUser) ? getDB('db_v2_settings').adminUser : 'admin'}" style="width: 100%; padding: 10px; border-radius: 6px; border: 1px solid #cbd5e1; box-sizing: border-box; background: #f8fafc;">
                        </div>
                        <div>
                            <label style="font-size: 11px; font-weight: 800; color: #64748b;">ADMIN PASSWORD</label>
                            <div style="position: relative;">
                                <input type="password" id="sec-admin-pass" value="${(getDB('db_v2_settings') && getDB('db_v2_settings').adminPass) ? getDB('db_v2_settings').adminPass : '1234'}" style="width: 100%; padding: 10px; padding-right: 35px; border-radius: 6px; border: 1px solid #cbd5e1; box-sizing: border-box; background: #f8fafc;">
                                <i class="fa-solid fa-eye" onclick="let pwd = document.getElementById('sec-admin-pass'); if(pwd.type === 'password') { pwd.type = 'text'; this.className = 'fa-solid fa-eye-slash'; } else { pwd.type = 'password'; this.className = 'fa-solid fa-eye'; }" style="position:absolute; right:12px; top:50%; transform:translateY(-50%); color:#94a3b8; cursor:pointer; font-size:14px; transition: 0.2s;"></i>
                            </div>
                        </div>
                    </div>

                    <h4 style="margin: 15px 0 10px 0; color: #334155; font-size: 14px;">Fleet Credentials</h4>
                    <div style="margin-bottom: 15px;">
                        <label style="font-size: 11px; font-weight: 800; color: #64748b;">GLOBAL CONDUCTOR PASSWORD</label>
                        <div style="position: relative;">
                            <input type="password" id="sec-cond-pass" value="${(getDB('db_v2_settings') && getDB('db_v2_settings').conductorPass) ? getDB('db_v2_settings').conductorPass : '1234'}" style="width: 100%; padding: 10px; padding-right: 35px; border-radius: 6px; border: 1px solid #cbd5e1; box-sizing: border-box; background: #f8fafc;">
                            <i class="fa-solid fa-eye" onclick="let pwd = document.getElementById('sec-cond-pass'); if(pwd.type === 'password') { pwd.type = 'text'; this.className = 'fa-solid fa-eye-slash'; } else { pwd.type = 'password'; this.className = 'fa-solid fa-eye'; }" style="position:absolute; right:12px; top:50%; transform:translateY(-50%); color:#94a3b8; cursor:pointer; font-size:14px; transition: 0.2s;"></i>
                        </div>
                        <p style="margin: 4px 0 0 0; font-size: 10px; color: #94a3b8;">This password is shared by all conductors to log into their ETM terminals.</p>
                    </div>

                    <button onclick="saveSecuritySettings()" style="width: 100%; padding: 12px; background: #ef4444; color: white; border: none; border-radius: 8px; font-weight: 900; cursor: pointer; box-shadow: 0 4px 10px rgba(239, 68, 68, 0.2);">
                        💾 Update Passwords
                    </button>
                </div>
            </div>


            <div style="background: #f8fafc; padding: 15px; border-radius: 16px; border: 1px solid #e2e8f0; margin-bottom: 20px;">
                <h3 style="margin-top: 0; margin-bottom: 12px; font-size: 16px; color: #0f172a;"><i class="fa-solid fa-clipboard-user" style="color: #f97316;"></i> Passenger Check-in</h3>
                ${busSelectorHtml}
                ${tripInfoHtml}
                <div style="max-height: 250px; overflow-y: auto;">${passengerHtml}</div>
            </div>

            <div style="background: #f8fafc; padding: 15px; border-radius: 16px; border: 1px solid #e2e8f0; margin-bottom: 20px;">
                <h3 style="margin-top: 0; margin-bottom: 12px; font-size: 16px; color: #0f172a;"><i class="fa-solid fa-id-badge" style="color: #f97316;"></i> Staff & Crew</h3>
                
                <div style="background: #1a1b21; border-radius: 12px; padding: 15px; margin-bottom: 15px;">
                    <h4 style="margin: 0 0 10px 0; color: white; font-size: 14px;">➕ Register Crew</h4>
                    <input type="text" id="staff-name" placeholder="Full Name" style="width: 100%; box-sizing: border-box; padding: 10px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.1); margin-bottom: 8px; background: #0f1014; color: white; font-size: 13px;">
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 8px;">
                        <select id="staff-role" style="padding: 10px; border-radius: 6px; background: #0f1014; color: white; border: 1px solid rgba(255,255,255,0.1); font-size: 13px;">
                            <option value="Conductor">🎟️ Conductor</option>
                            <option value="Driver">🚍 Driver</option>
                        </select>
                        <input type="number" id="staff-exp" placeholder="Years Exp." style="padding: 10px; border-radius: 6px; background: #0f1014; color: white; border: 1px solid rgba(255,255,255,0.1); font-size: 13px;">
                    </div>
                    <input type="number" id="staff-salary" placeholder="Monthly Salary (₹)" style="width: 100%; box-sizing: border-box; padding: 10px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.1); margin-bottom: 8px; background: #0f1014; color: white; font-size: 13px;">
                    <input type="text" id="staff-badges" placeholder="Badges (Honest, Fast)" style="width: 100%; box-sizing: border-box; padding: 10px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.1); margin-bottom: 12px; background: #0f1014; color: white; font-size: 13px;">
                    <button class="primary-btn" onclick="saveStaffProfile()" style="width: 100%; padding: 12px; border-radius: 6px; font-weight: bold; cursor: pointer; font-size: 13px;">💾 Save Crew Member</button>
                </div>
                
                <div style="max-height: 250px; overflow-y: auto;">${staffHtml}</div>
            </div>

            <div style="background: #f8fafc; padding: 15px; border-radius: 16px; border: 1px solid #e2e8f0; margin-bottom: 40px;">
                <h3 style="margin-top: 0; margin-bottom: 12px; font-size: 16px; color: #0f172a;"><i class="fa-solid fa-wrench" style="color: #f97316;"></i> Fleet Expenses</h3>
                
                <div style="background: #1a1b21; padding: 15px; border-radius: 12px; margin-bottom: 15px; border-left: 4px solid #ef4444;">
                    <p style="color: #94a3b8; margin: 0; font-size: 11px; font-weight: 600;">Total Expenses</p>
                    <h2 style="color: white; margin: 0; font-size: 20px;">₹${totalMaintCost.toLocaleString()}</h2>
                </div>

                <div style="background: white; border-radius: 12px; padding: 12px; border: 1px solid #cbd5e1; margin-bottom: 15px;">
                    <h4 style="margin: 0 0 10px 0; color: #334155; font-size: 14px;">➕ Log Expense</h4>
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 8px;">
                        <select id="maint-bus" style="padding: 10px; border-radius: 6px; border: 1px solid #cbd5e1; background: #f8fafc; font-size: 13px;">${busOptionsMaint}</select>
                        <select id="maint-type" style="padding: 10px; border-radius: 6px; border: 1px solid #cbd5e1; background: #f8fafc; font-size: 13px;">
                            <option value="Fuel">⛽ Fuel</option>
                            <option value="Repair">🔧 Repair</option>
                            <option value="Service">🧰 Service</option>
                            <option value="Cleaning">🧼 Cleaning</option>
                        </select>
                    </div>
                    <input type="number" id="maint-cost" placeholder="Amount (₹)" style="width: 100%; box-sizing: border-box; padding: 10px; border-radius: 6px; border: 1px solid #cbd5e1; margin-bottom: 8px; background: #f8fafc; font-size: 13px;">
                    <input type="text" id="maint-notes" placeholder="Notes..." style="width: 100%; box-sizing: border-box; padding: 10px; border-radius: 6px; border: 1px solid #cbd5e1; margin-bottom: 12px; background: #f8fafc; font-size: 13px;">
                    <button class="primary-btn" onclick="saveMaintenanceRecord()" style="width: 100%; padding: 12px; border-radius: 6px; font-weight: bold; cursor: pointer; font-size: 13px;">💾 Save Record</button>
                </div>
                
                <div style="max-height: 250px; overflow-y: auto;">${logRows}</div>
            </div>
        `;
    }
    else if(tab === 'analytics') {
        const tickets = getDB('db_v2_tickets').filter(t => t.status === 'Booked');
        const buses = getDB('db_v2_buses');
        

        let totalSystemPax = 0;
        let totalRev = 0;
        let onlineRev = 0;
        let etmRev = 0;

        tickets.forEach(t => {
            totalRev += t.fare;
            totalSystemPax += (t.totalPax || 1); 
            
            if (t.user === 'Offline Passenger') {
                etmRev += t.fare;
            } else {
                onlineRev += t.fare;
            }
        });

               // 1. Calculate Revenue by Route
        const routeData = {};
        tickets.forEach(t => { 
            let routeName = t.route;
            

            if (!routeName && t.busNum && t.tripIndex !== undefined) {
                const busObj = buses.find(b => String(b.num) === String(t.busNum));
                if (busObj && busObj.assignedRoutes && busObj.assignedRoutes[t.tripIndex]) {
                    routeName = busObj.assignedRoutes[t.tripIndex].route;
                }
            }
            
            
            routeName = routeName || 'ETM Direct / Unknown Route'; 
            
            routeData[routeName] = (routeData[routeName] || 0) + t.fare; 
        });

        
        let routeTableRows = '';
        if(Object.keys(routeData).length > 0) {
            for (const [routeName, routeRev] of Object.entries(routeData)) {
                routeTableRows += `
                    <tr>
                        <td style="padding: 12px 8px; border-bottom: 1px solid #e2e8f0; font-size: 14px;"><b>${routeName}</b></td>
                        <td style="padding: 12px 8px; border-bottom: 1px solid #e2e8f0; color:#10b981; font-weight:900; font-size: 15px;">₹${routeRev.toLocaleString()}</td>
                    </tr>`;
            }
        }

        // 2. Calculate Bus-wise Passengers & Revenue
        const busLabels = [];
        const busPassData = [];
        let mostRushBus = "N/A";
        let maxPass = -1;
        let busTableRows = '';

        buses.forEach(b => {

            const busTickets = tickets.filter(t => String(t.busNum) === String(b.num));
            
            let passCount = 0;
            let busRev = 0;
            busTickets.forEach(t => {
                passCount += (t.totalPax || 1); 
                busRev += t.fare;
            });


            let tripCount = (b.assignedRoutes && b.assignedRoutes.length > 0) ? b.assignedRoutes.length : 1;
            let totalDailyCap = b.cap * tripCount;
            
            let occupancy = totalDailyCap > 0 ? Math.round((passCount / totalDailyCap) * 100) : 0;
            if (occupancy > 100) occupancy = 100; 

            busLabels.push(b.num);
            busPassData.push(passCount);

            if(passCount > maxPass && passCount > 0) { 
                maxPass = passCount; 
                mostRushBus = b.num; 
            }

            let barColor = occupancy > 80 ? '#ef4444' : (occupancy > 50 ? '#f59e0b' : '#10b981');
            
            busTableRows += `
                <tr>
                    <td><b>${b.num}</b></td>
                    <td>${totalDailyCap} Seats<br><span style="font-size:10px; color:#64748b;">(${b.cap} seats × ${tripCount} trips)</span></td>
                    <td style="color:#2563eb; font-weight:bold; font-size:16px;">${passCount}</td>
                    <td style="color:#10b981; font-weight:900; font-size:16px;">₹${busRev.toLocaleString()}</td>
                    <td>
                        <div style="background:#e2e8f0; border-radius:10px; height:8px; width:100%; overflow:hidden; margin-bottom:4px;">
                            <div style="background:${barColor}; height:100%; width:${occupancy}%;"></div>
                        </div>
                        <span style="font-size:11px; color:#64748b; font-weight:bold;">${occupancy}% Full Today</span>
                    </td>
                </tr>`;
        });

        
        const etmTickets = tickets.filter(t => t.user === 'Offline Passenger').reverse();
        let etmTableRows = etmTickets.map(t => {
            let rName = t.route;
            if (!rName && t.busNum && t.tripIndex !== undefined) {
                const bObj = buses.find(b => String(b.num) === String(t.busNum));
                if (bObj && bObj.assignedRoutes && bObj.assignedRoutes[t.tripIndex]) {
                    rName = bObj.assignedRoutes[t.tripIndex].route;
                }
            }
            rName = rName || 'Unknown Route';
            
            return `
            <tr style="border-bottom: 1px solid #f1f5f9;">
                <td style="padding: 12px 8px; font-size: 13px;"><b>${t.id.replace('KSRTC-','').replace('TKT-','')}</b><br><span style="font-size:10px; color:#94a3b8;">${t.date} ${t.time || ''}</span></td>
                <td style="padding: 12px 8px; font-size: 13px;"><b>Bus ${t.busNum}</b><br><span style="font-size:10px; color:#3b82f6;">${rName.substring(0,15)}</span></td>
                <td style="padding: 12px 8px; font-size: 13px;">${t.from && t.to ? t.from.substring(0,8) + ' ➔ ' + t.to.substring(0,8) : 'N/A'}<br><span style="font-size:10px; font-weight:bold; color:#64748b;">${t.totalPax || 1} Pax</span></td>
                <td style="padding: 12px 8px; text-align:center; font-size: 13px; font-weight:bold;">${t.payment || 'Cash'}</td>
                <td style="padding: 12px 8px; text-align:right; font-size: 14px; font-weight:900; color:#10b981;">₹${t.fare}</td>
            </tr>`;
        }).join('');

        if (!etmTableRows) etmTableRows = '<tr><td colspan="5" style="text-align:center; padding:20px; color:#64748b;">No ETM tickets issued by conductors yet.</td></tr>';

        content.innerHTML = `
            ${backBtn}
            <h2><i class="fa-solid fa-chart-line" style="color:var(--primary); margin-right:8px;"></i> Advanced Analytics</h2>
            
            <div class="grid-cards" style="margin-bottom: 20px;">
                <div class="card" style="border-top: 4px solid #10b981;">
                    <h3 style="color:#64748b; margin-top:0;">Total Revenue</h3>
                    <h2 style="font-size: 28px; margin:0; color:#0f172a;">₹${totalRev.toLocaleString()}</h2>
                    <div style="margin-top:12px; font-size:12px; font-weight:bold; display:flex; justify-content:space-between; background:#f8fafc; padding:8px; border-radius:8px; border:1px solid #e2e8f0;">
                        <span style="color:#2563eb;">📱 Online: ₹${onlineRev.toLocaleString()}</span>
                        <span style="color:#be185d;">🎟️ ETM: ₹${etmRev.toLocaleString()}</span>
                    </div>
                </div>
                <div class="card" style="border-top: 4px solid #3b82f6;">
                    <h3 style="color:#64748b; margin-top:0;">Total Passengers</h3>
                    <h2 style="font-size: 28px; margin:0; color:#0f172a;">${totalSystemPax}</h2>
                </div>
                <div class="card" style="border-top: 4px solid #f59e0b; background: linear-gradient(135deg, rgba(254,243,199,0.5), transparent);">
                    <h3 style="color:#854d0e; margin-top:0;">🔥 Most Rush Bus</h3>
                    <h2 style="font-size: 28px; margin:0; color:#b45309;">${mostRushBus}</h2>
                    <p style="margin:0; font-size:12px; color:#92400e; font-weight:bold;">${maxPass > 0 ? maxPass + ' Total Passengers' : 'No bookings yet'}</p>
                </div>
            </div>
            
            <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 15px; margin-bottom: 20px;">
                
                <div class="card" style="max-height: 280px; overflow-y: auto; padding: 0;">
                    <div style="padding: 15px 20px; background: #f8fafc; border-bottom: 2px solid #e2e8f0; position: sticky; top: 0; z-index: 2;">
                        <h3 style="margin:0;">Revenue by Route</h3>
                    </div>
                    <table style="width: 100%; border-collapse: collapse; text-align: left;">
                        ${routeTableRows || '<tr><td colspan="2" style="padding: 20px; text-align: center; color: #64748b;">No route revenue data available.</td></tr>'}
                    </table>
                </div>

                <div class="card">
                    <h3 style="margin-top:0;">Passengers per Bus</h3>
                    <div style="position: relative; height: 200px;"><canvas id="busChart"></canvas></div>
                </div>
            </div>

            <div class="card" style="overflow-x:auto; margin-bottom:20px;">
                <h3 style="margin-top:0;">Fleet Performance & Collection</h3>
                <table>
                    <tr><th>Bus No.</th><th>Daily Capacity</th><th>Passengers</th><th>Revenue</th><th>Occupancy Rate</th></tr>
                    ${busTableRows || '<tr><td colspan="5">No fleet data available.</td></tr>'}
                </table>
            </div>

            <div class="card" style="overflow-x:auto; border-top: 4px solid #be185d;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:15px;">
                    <h3 style="margin:0; color:#9d174d;"><i class="fa-solid fa-ticket" style="margin-right:8px;"></i> Conductor ETM Transactions</h3>
                    <span style="background:#fce7f3; color:#be185d; font-weight:bold; font-size:11px; padding:4px 8px; border-radius:6px;">Offline Ledger</span>
                </div>
                <table style="width: 100%; border-collapse: collapse; text-align: left;">
                    <tr style="background:#f8fafc; font-size: 11px; color: #64748b; border-bottom: 1px solid #cbd5e1;">
                        <th style="padding: 8px;">TICKET ID</th>
                        <th style="padding: 8px;">BUS & ROUTE</th>
                        <th style="padding: 8px;">JOURNEY</th>
                        <th style="padding: 8px; text-align:center;">MODE</th>
                        <th style="padding: 8px; text-align:right;">FARE</th>
                    </tr>
                    ${etmTableRows}
                </table>
            </div>
        `;

        setTimeout(() => {
            let hasPassengerData = busPassData.some(v => v > 0);
            const ctx = document.getElementById('busChart').getContext('2d');
            new Chart(ctx, {
                type: 'doughnut',
                data: {
                    labels: busLabels.length > 0 ? busLabels : ['No Data'],
                    datasets: [{ 
                        data: hasPassengerData ? busPassData : [1], 
                        backgroundColor: ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4'], 
                        borderWidth: 2, 
                        borderColor: '#ffffff' 
                    }]
                },
                options: { 
                    responsive: true, 
                    maintainAspectRatio: false, 
                    cutout: '65%', 
                    plugins: { legend: { position: 'right' } } 
                }
            });
        }, 150);
    }
    else if(tab === 'support') {
        const feedback = getDB('db_v2_feedback');
        
        content.innerHTML = `
        ${backBtn}
        <h2>🎧 Customer Support</h2>
        <div class="card" style="overflow-x:auto;">
            <table style="width: 100%; text-align: left;">
                <tr>
                    <th>User</th>
                    <th>Type</th>
                    <th>Message</th>
                    <th>Status</th>
                    <th>Action</th>
                </tr>
                ${feedback.length > 0 ? feedback.reverse().map(item => `
                <tr>
                    <td>${item.user}</td>
                    <td>${item.type}</td>
                    <td>${item.text}</td>
                    <td><b style="color: ${item.status === 'Resolved' ? '#10b981' : '#f59e0b'};">${item.status || 'Pending'}</b></td>
                    <td>
                        ${item.status !== 'Resolved' 
                            ? `<button class="action-btn" onclick="resolveFeedback('${item.id}')" style="background: #10b981;">Resolve</button>` 
                            : '<b style="color: #10b981;">✔ Done</b>'}
                    </td>
                </tr>`).join('') : '<tr><td colspan="5" style="text-align:center; padding:20px;">No feedback found.</td></tr>'}
            </table>
        </div>`;
    }
}

function editConductor(busNum, currentCid) {

    const newCid = prompt(`Assign new Conductor ID for Bus ${busNum}:`, currentCid);
    

    if (newCid !== null) {
        const buses = getDB('db_v2_buses');
        const idx = buses.findIndex(b => b.num === busNum);
        
        if (idx > -1) {
            buses[idx].conductor = newCid.trim() || 'Unassigned';
            setDB('db_v2_buses', buses,true);
            alert(`✅ Bus ${busNum} is now assigned to Conductor: ${buses[idx].conductor}`);
            aNav('bus-route'); 
        }
    }
}




function assignBus() { 
    const bnum = document.getElementById('a-selb').value;
    const rname = document.getElementById('a-selr').value;
    const time = document.getElementById('a-time').value;
    
    if(!bnum || !rname || !time) return alert("Please select a bus, a route, and a departure time."); 
    
    const buses = getDB('db_v2_buses');
    const idx = buses.findIndex(b => b.num === bnum); 
    
    if(!buses[idx].assignedRoutes) buses[idx].assignedRoutes = []; 
    

    buses[idx].assignedRoutes.push({ route: rname, time: time }); 
    

    buses[idx].assignedRoutes.sort((a, b) => a.time.localeCompare(b.time));
    buses[idx].status = 'Running';
    
    setDB('db_v2_buses', buses,true); 
    alert(`Added ${rname} at ${time} to Bus ${bnum}'s daily routine!`); 
    aNav('bus-route'); 
}



function editRoute(index) {
    const routes = getDB('db_v2_routes');
    const route = routes[index];
    document.getElementById('edit-rname').value = route.name;
    document.getElementById('edit-rdist').value = route.dist;
    document.getElementById('edit-rprice').value = route.price || 15; 
    document.getElementById('edit-rstops').value = route.stops.join(', '); 
    document.getElementById('edit-rindex').value = index; 
    document.getElementById('edit-modal').classList.remove('hidden');
}

// Save the changes from the menu
function saveEditedRoute() {
    const index = document.getElementById('edit-rindex').value;
    const newName = document.getElementById('edit-rname').value.trim();
    const newDist = document.getElementById('edit-rdist').value;
    const newPrice = document.getElementById('edit-rprice').value;
    const newStopsInput = document.getElementById('edit-rstops').value;
    
    if(!newName || !newDist || !newPrice || !newStopsInput) return alert("All fields are required!");
    const newStopsArray = newStopsInput.split(',').map(s => s.trim()).filter(s => s !== "");
    if(newStopsArray.length < 2) return alert("A route must have at least 2 stops!");
    
    const routes = getDB('db_v2_routes');
    
const oldGeometry = routes[index].geometry || [];
const oldCoords = routes[index].coords || [];

routes[index] = {
    name: newName,
    dist: parseFloat(newDist),
    price: parseFloat(newPrice),
    stops: newStopsArray,
    geometry: oldGeometry, 
    coords: oldCoords    
};

setDB('db_v2_routes', routes,true);

    alert("Route successfully updated!");
    closeEditModal();
    aNav('bus-route');
}


function closeEditModal() {
    document.getElementById('edit-modal').classList.add('hidden');
}


function deleteRoute(index) {
    if(confirm("Delete this route permanently?")) {
        const routes = getDB('db_v2_routes');
        routes.splice(index, 1);
        setDB('db_v2_routes', routes,true);
        aNav('bus-route');
    }
}
function switchBusRoutine(busNum, routineIdx) {
    const buses = getDB('db_v2_buses');
    const idx = buses.findIndex(b => b.num === busNum);
    if(idx > -1) {
        buses[idx].activeRouteIndex = parseInt(routineIdx);
        buses[idx].currentStopIndex = 0;
        buses[idx].stopTimes = [];     
        setDB('db_v2_buses', buses,true);
        aNav('tracking'); 
    }
}

function updateBusStatus(bnum, status) {
    const buses = getDB('db_v2_buses');
    const idx = buses.findIndex(b => b.num === bnum);
    buses[idx].status = status;
    setDB('db_v2_buses', buses,true);
    aNav('bus-route');
}

function updateBusLocation(busNum, stopCount) {
    const stopIndex = document.getElementById(`loc-${busNum}`).value;
    const buses = getDB('db_v2_buses');
    const idx = buses.findIndex(b => b.num === busNum);
    
    if(idx > -1) {
        buses[idx].currentStopIndex = parseInt(stopIndex);
        
        
        if(stopCount) {
            buses[idx].stopTimes = [];
            for(let i = 0; i < stopCount; i++) {
                let etaInput = document.getElementById(`eta-${busNum}-${i}`);
                if(etaInput) buses[idx].stopTimes.push(etaInput.value);
            }
        }
        
        setDB('db_v2_buses', buses,true);
        alert(`Bus location and ETAs updated successfully!`);
        aNav('tracking'); 
    }
}

function updateTimetable() {
    const selection = document.getElementById('t-bus').value;
    const newTime = document.getElementById('t-time').value;
    if(!selection || !newTime) return alert("Select instance and time!");
    const [bnum, rname] = selection.split('|');
    const buses = getDB('db_v2_buses');
    const bIdx = buses.findIndex(b => b.num === bnum);
    const rIdx = buses[bIdx].assignedRoutes.findIndex(r => r.route === rname);
    buses[bIdx].assignedRoutes[rIdx].time = newTime;
    setDB('db_v2_buses', buses,true);
    alert("Timetable updated.");
    aNav('timetable'); 
}

function logMaintenance() {
    const busNum = document.getElementById('m-bus').value;
    const cost = document.getElementById('m-cost').value;
    const fuel = document.getElementById('m-fuel').value;
    const mileage = document.getElementById('m-mileage').value;
    if(!busNum || !cost || !fuel || !mileage) return alert("All fields required.");
    const logs = getDB('db_v2_maintenance');
    logs.push({ date: new Date().toLocaleDateString(), busNum, cost, fuel, mileage });
    setDB('db_v2_maintenance', logs,true);
    alert("Logged securely.");
    aNav('staff');
}





function exportData() {
    const masterData = JSON.stringify({
        buses: getDB('db_v2_buses'), 
        routes: getDB('db_v2_routes'), 
        tickets: getDB('db_v2_tickets'),
        feedback: getDB('db_v2_feedback'), 
        maintenance: getDB('db_v2_maintenance'),

        staff: getDB('db_v2_staff'),
        tourist: getDB('db_v2_tourist'),
        announcements: getDB('db_v2_announcements'),
        users: getDB('db_v2_users')
    }, null, 2);

    const blob = new Blob([masterData], {type: 'application/json'});
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `MLT_Backup_${new Date().toLocaleDateString()}.json`;
    a.click();
}


// ==========================================
// 7. NOTIFICATIONS & ALERTS LOGIC
// ==========================================
function broadcastAnnouncement() {
    const msg = document.getElementById('admin-msg').value.trim();
    if(!msg) return alert("Please type a message first!");
    
    const ann = getDB('db_v2_announcements');
    ann.push({ id: Date.now(), text: msg, date: new Date().toLocaleString() });
    setDB('db_v2_announcements', ann,true);
    
    alert("Broadcast Sent! All passengers will see this instantly.");
    document.getElementById('admin-msg').value = '';
}


function checkNotifications() {
    const ann = getDB('db_v2_announcements');
    const lastRead = localStorage.getItem('last_read_announcement') || 0;
    

    const hasNew = ann.some(a => a.id > lastRead);
    const badge = document.getElementById('notif-badge');
    
    if(badge) {
        badge.style.display = hasNew ? 'inline-block' : 'none';
    }
}


function showNotifications() {
    const ann = getDB('db_v2_announcements');
    const list = document.getElementById('notif-list');
    
    if(!list) return;

    if(ann.length === 0) {
        list.innerHTML = `<div style="text-align:center; padding:20px; color:#94a3b8;">No new announcements.</div>`;
    } else {

        const sorted = ann.sort((a,b) => b.id - a.id).slice(0, 3);
        
        list.innerHTML = sorted.map(a => `
            <div style="background:#f8fafc; padding:12px; margin-bottom:8px; border-left:3px solid #3b82f6; border-radius:6px;">
                <div style="font-size:10px; color:#94a3b8; margin-bottom:4px;">${a.date}</div>
                <div style="font-size:13px; color:#1e293b;">${a.text}</div>
            </div>
        `).join('');
        

        localStorage.setItem('last_read_announcement', ann[0].id);
        checkNotifications(); 
    }
    

    document.getElementById('notif-modal').classList.remove('hidden');
}


function closeNotifModal() {
    document.getElementById('notif-modal').classList.add('hidden');
}

function toggleMenu(role) {
    const menu = document.getElementById(role + '-fab-menu');
    const btn = document.getElementById(role + '-fab-btn');
    
    menu.classList.toggle('open');
    btn.classList.toggle('open');
}

function refreshLiveTracker() {
    const trackerContainer = document.querySelector('.tracker-container');
    if (!trackerContainer) return;

    const buses = getDB('db_v2_buses');
    if (buses.length > 0) {
        const activeBus = buses[0]; 
        trackerContainer.innerHTML = `
            <div class="track-stop passed">
                <span class="stop-name">Origin Station</span>
                <span class="time-label">Departed</span>
            </div>
            <div class="track-stop current">
                <span class="stop-name">${activeBus.number} - En Route</span>
                <span class="time-label">Arriving Soon</span>
            </div>
            <div class="track-stop">
                <span class="stop-name">${activeBus.route}</span>
                <span class="time-label">Destination</span>
            </div>
        `;
    }
}

// ==========================================
// 8. CONDUCTOR MODULE (Fully Automated)
// ==========================================
function cNav() {
    const content = document.getElementById('c-content');

    
    if (!window.currentUser) {
        const session = localStorage.getItem('activeSession');
        if (session) {
            window.currentUser = JSON.parse(session);
        }
    }

    if (!window.currentUser || !window.currentUser.conductorId) {
        console.error("Auth missing in cNav");
        return; 
    }


    const buses = (typeof getDB === 'function' ? getDB('db_v2_buses') : []) || [];
    const routes = (typeof getDB === 'function' ? getDB('db_v2_routes') : []) || [];
    const tickets = (typeof getDB === 'function' ? getDB('db_v2_tickets') : []) || [];
    const touristReqs = (typeof getDB === 'function' ? getDB('db_v2_tourist') : []) || [];

    const myBus = buses.find(b => b.conductor === window.currentUser.conductorId);

    if (!myBus) {
        return content.innerHTML = `
            <div class="card" style="text-align:center; padding: 40px 20px;">
                <h2 style="color:#ef4444;"><i class="fa-solid fa-triangle-exclamation"></i> No Bus Assigned</h2>
                <p>Please ask Admin to assign a bus to Conductor ID: <b>${window.currentUser.conductorId}</b></p>
            </div>`;
    }

    // START DUTY SCREEN LOGIC
    const todayObj = new Date();
    const yyyy = todayObj.getFullYear();
    const mm = String(todayObj.getMonth() + 1).padStart(2, '0');
    const dd = String(todayObj.getDate()).padStart(2, '0');
    const todayFormatted = `${yyyy}-${mm}-${dd}`;

   
    const dutyKey = 'duty_' + window.currentUser.conductorId + '_' + todayFormatted;
    const shiftStartTime = localStorage.getItem(dutyKey + '_start');
    const isDutyActive = !!shiftStartTime && localStorage.getItem(dutyKey) !== 'ended';

    if (!isDutyActive) {
        return content.innerHTML = `
            <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; height:60vh; padding: 20px;">
                <div style="width:80px; height:80px; background:#dcfce7; color:#10b981; border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:40px; margin-bottom:20px; box-shadow: 0 10px 20px rgba(16,185,129,0.2);">
                    <i class="fa-solid fa-bus"></i>
                </div>
                <h2 style="margin:0 0 10px 0; color:#0f172a; font-size:24px;">Welcome, Conductor ${window.currentUser.conductorId}</h2>
                <p style="text-align:center; color:#64748b; font-size:15px; margin-bottom:30px;">Bus ${myBus.num} is ready for duty. Please initiate your trip to access the ETM and GPS panel.</p>
                <button onclick="startConductorDuty('${dutyKey}')" style="width:100%; max-width:300px; padding:16px; border-radius:12px; border:none; background:#10b981; color:white; font-weight:900; font-size:16px; cursor:pointer; box-shadow: 0 10px 20px rgba(16,185,129,0.3);">
                    <i class="fa-solid fa-power-off" style="margin-right:8px;"></i> START DUTY
                </button>
            </div>
        `;
    }


    todayObj.setHours(0,0,0,0);
    const activeTouristTrip = touristReqs.find(tr => {
        if (tr.busNum !== String(myBus.num) || (tr.status !== 'Paid' && tr.status !== 'Confirmed (Cash)')) return false;
        
        let start = new Date(tr.startDate || tr.date); start.setHours(0,0,0,0);
        let end = new Date(tr.endDate || tr.date); end.setHours(23,59,59,999);
        
        return todayObj >= start && todayObj <= end;
    });

    if (activeTouristTrip) {
        content.innerHTML = `
            <div style="background: linear-gradient(135deg, #be185d, #db2777); color: white; padding: 20px; border-radius: 16px; margin-bottom: 20px; box-shadow: 0 10px 20px rgba(190, 24, 93, 0.2);">
                <h2 style="margin:0; font-size: 22px;">🚍 Bus ${myBus.num}</h2>
                <p style="margin:5px 0 0 0; opacity:0.9; font-size:13px; font-weight:bold;"><i class="fa-solid fa-id-badge"></i> Conductor: ${window.currentUser.conductorId}</p>
            </div>

            <div class="card" style="border-top: 4px solid #db2777; text-align: center; padding: 30px 20px;">
                <h2 style="margin-top:0; color:#be185d; font-size:24px;"><i class="fa-solid fa-suitcase-rolling"></i> TOURIST TRIP ACTIVE</h2>
                <p style="color:#64748b; font-size:14px; margin-bottom: 25px;">This bus is reserved for a private booking today. Standard routing and ETM ticketing are disabled.</p>
                
                <div style="background: #fdf2f8; border: 1px solid #fbcfe8; border-radius: 12px; padding: 20px; text-align: left;">
                    <h3 style="margin:0 0 15px 0; color:#9d174d; font-size:18px; border-bottom: 1px dashed #f9a8d4; padding-bottom: 10px;">Event: ${activeTouristTrip.purpose}</h3>
                    <div style="display:grid; grid-template-columns: 1fr 1fr; gap:15px; font-size:14px; color:#831843;">
                        <div><b><i class="fa-solid fa-map-pin" style="color:#be185d;"></i> From:</b><br>${activeTouristTrip.from}</div>
                        <div><b><i class="fa-solid fa-flag-checkered" style="color:#be185d;"></i> To:</b><br>${activeTouristTrip.to}</div>
                        <div><b><i class="fa-solid fa-users" style="color:#be185d;"></i> Guests:</b><br>${activeTouristTrip.pax} Passengers</div>
                        <div>
                            <b><i class="fa-solid fa-money-bill-wave" style="color:#be185d;"></i> Payment:</b><br>
                            <span style="${activeTouristTrip.status === 'Paid' ? 'color:#10b981;' : 'color:#ef4444;'} font-weight:bold;">
                                ${activeTouristTrip.status === 'Paid' ? 'FULLY PAID' : 'COLLECT CASH: ₹' + activeTouristTrip.cost}
                            </span>
                        </div>
                    </div>
                    <div style="display:flex; gap:10px; margin-top:25px; border-top: 1px dashed #fbcfe8; padding-top: 20px;">
                        <button onclick="updateTouristTripStage('${activeTouristTrip.id}', 'pickup')" 
                            style="flex:1; padding:12px; border-radius:8px; font-weight:900; font-size:13px; border:none; 
                            ${activeTouristTrip.tripStage === 'Picked Up' ? 'background:#fbcfe8; color:#9d174d;' : 'background:#db2777; color:white; cursor:pointer; box-shadow: 0 4px 6px rgba(219,39,119,0.2);'}">
                            <i class="fa-solid fa-users"></i> ${activeTouristTrip.tripStage === 'Picked Up' ? 'PICKED UP' : 'PICKUP PAX'}
                        </button>
                        
                        <button onclick="updateTouristTripStage('${activeTouristTrip.id}', 'complete')" 
                            style="flex:1; padding:12px; border-radius:8px; font-weight:900; font-size:13px; border:none; background:#10b981; color:white; cursor:pointer; box-shadow: 0 4px 6px rgba(16,185,129,0.2);">
                            <i class="fa-solid fa-flag-checkered"></i> COMPLETE TRIP
                        </button>
                    </div>
                </div>
            </div>
            
            <button onclick="showEndDutySummary('${myBus.num}', '${dutyKey}');" style="width:100%; background:#ef4444; color:white; padding:16px; border-radius:12px; font-size:16px; font-weight:900; margin-top:10px; box-shadow: 0 4px 10px rgba(239,68,68,0.2); border:none; cursor:pointer;">
                <i class="fa-solid fa-power-off" style="margin-right:8px;"></i> END DUTY & CLOSE TRIP
            </button>
        `;
        return; 
    }

    const activeIdx = myBus.activeRouteIndex || 0;
    const activeRoutine = myBus.assignedRoutes && myBus.assignedRoutes.length > 0 ? myBus.assignedRoutes[activeIdx] : null;
    const routeObj = activeRoutine ? routes.find(r => r.name === activeRoutine.route) : null;

    // --- 1. SCHEDULE HTML ---
    let scheduleHtml = '';
    if (myBus.assignedRoutes && myBus.assignedRoutes.length > 0) {
        let activeHtml = '';
        let hiddenHtml = '';
        
        myBus.assignedRoutes.forEach((ar, idx) => {    
            let rowHtml = `
                <div style="display:flex; justify-content:space-between; align-items:center; padding: 12px; border-bottom: 1px solid #e2e8f0; ${activeIdx === idx ? 'background:#eff6ff; border-left: 4px solid #3b82f6;' : ''}">
                    <div><span style="font-size:14px;">🕒 ${ar.time} - <b>${ar.route}</b></span></div>
                    <div>
                        ${activeIdx === idx 
                            ? '<span style="color:#3b82f6; font-weight:bold; font-size:11px; padding:4px 8px; background:#dbeafe; border-radius:12px; border:1px solid #bfdbfe;">📍 ACTIVE</span>' 
                            : `<button onclick="conductorStartRoute('${myBus.num}', ${idx});" style="background:#10b981; color:white; border:none; padding:6px 12px; border-radius:6px; font-weight:bold; font-size:12px; cursor:pointer; box-shadow:0 2px 4px rgba(16,185,129,0.2);">▶ START</button>`
                        }
                    </div>
                </div>`;
            if (activeIdx === idx) activeHtml += rowHtml; 
            else hiddenHtml += rowHtml; 
        });

        scheduleHtml = activeHtml; 
        if (hiddenHtml !== '') {
            scheduleHtml += `
                <div id="extra-routes-container" style="display:none;">${hiddenHtml}</div>
                <button onclick="toggleExtraRoutes(${myBus.assignedRoutes.length - 1});" id="toggle-routes-btn" style="width: 100%; padding: 10px; background: #f8fafc; color: #64748b; border: none; font-weight: bold; cursor: pointer; font-size: 11px; letter-spacing: 1px;">
                    ▼ SHOW OTHER ROUTES (${myBus.assignedRoutes.length - 1})
                </button>
            `;
        }
    } else {
        scheduleHtml = '<p style="padding:15px; color:#64748b; text-align:center;">No routes assigned by Admin.</p>';
    }

    // --- 2. GPS HTML ---
    let liveHtml = '';
    if (myBus.status === 'Running' && routeObj) {
        const currentIndex = myBus.currentStopIndex || 0;
        const curr = routeObj.stops[currentIndex];
        const next = routeObj.stops[currentIndex + 1] || "Final Destination";

        liveHtml = `
            <div style="padding:15px; background:#f8fafc; border-radius:8px;">
                <p style="font-size:12px; margin:0; color:#64748b; font-weight:bold; letter-spacing:1px;">CURRENT LOCATION</p>
                <h3 style="margin:5px 0 20px 0; font-size:24px; color:#0f172a;">📍 ${curr}</h3>
                <button class="primary-btn" style="width:100%; background:#10b981; padding:14px; font-size:16px; font-weight:bold; box-shadow: 0 4px 10px rgba(16, 185, 129, 0.3);" 
                    onclick="manualAdvanceBus('${myBus.num}');" ${next === 'Final Destination' ? 'disabled' : ''}>
                    ${next === 'Final Destination' ? '🏁 Trip Completed' : '✅ ADVANCE TO NEXT STOP'}
                </button>
                <div style="display: flex; gap: 10px; margin-top: 15px;">
                    <button onclick="reportBusDelay()" style="flex: 1; padding: 12px; border-radius: 8px; font-weight: bold; background: #fee2e2; color: #dc2626; border: 2px solid #fca5a5; cursor: pointer; box-shadow: 0 4px 6px rgba(220,38,38,0.2);">
                        ⚠️ Report Delay
                    </button>
                    <button onclick="clearBusDelay()" style="flex: 1; padding: 12px; border-radius: 8px; font-weight: bold; background: #dcfce7; color: #16a34a; border: 2px solid #86efac; cursor: pointer; box-shadow: 0 4px 6px rgba(22,163,74,0.2);">
                        ✅ Back on Time
                    </button>
                </div>
            </div>`;
    } else {
        liveHtml = '<p style="padding:15px; color:#64748b; text-align:center;">Start the bus to see GPS controls.</p>';
    }

    // --- 3. REVENUE & STATS 
    let sessionStart = parseInt(localStorage.getItem(dutyKey + '_start')) || 0;
    let totalCollection = 0; 
    let totalPaxForTrip = 0;

    let safeTickets = (typeof getDB === 'function' ? getDB('db_v2_tickets') : []) || [];
    if (window.mltCache && window.mltCache['db_v2_tickets']) {
        let merged = [...safeTickets, ...window.mltCache['db_v2_tickets']];
        safeTickets = Array.from(new Map(merged.map(item => [item.id, item])).values());
    }

    safeTickets.forEach(t => {
        if (!t) return;
        
        const cleanMyBus = String(myBus.num).replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
        const cleanTktBus = String(t.busNum || '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
        const busMatch = cleanTktBus.includes(cleanMyBus) || cleanMyBus.includes(cleanTktBus);

        const tIssuedAt = parseInt(t.issuedAt) || 0;
        const isCurrentShift = (sessionStart > 0) && (tIssuedAt >= sessionStart);

        if (busMatch && t.status !== 'Cancelled' && isCurrentShift) {
            totalCollection += parseFloat(t.fare || 0);
            totalPaxForTrip += parseInt(t.totalPax || 1);
        }
    });

    // --- 4. RENDER FULL DASHBOARD ---
    content.innerHTML = `
        <div style="background: linear-gradient(135deg, var(--primary), var(--primary-light)); color: white; padding: 20px; border-radius: 16px; margin-bottom: 20px; box-shadow: 0 10px 20px rgba(37,99,235,0.2);">
            <h2 style="margin:0; font-size: 22px;">🚍 Bus ${myBus.num}</h2>
            <p style="margin:5px 0 0 0; opacity:0.9; font-size:13px; font-weight:bold;"><i class="fa-solid fa-id-badge"></i> Conductor: ${window.currentUser.conductorId}</p>
        </div>

        <h3 style="margin-bottom:10px; color:#1e293b;"><i class="fa-solid fa-clock"></i> Today's Schedule</h3>
        <div class="card" style="padding:0; overflow:hidden; margin-bottom:20px;">${scheduleHtml}</div>

        <h3 style="margin-bottom:10px; color:#1e293b;"><i class="fa-solid fa-location-dot"></i> GPS Control</h3>
        <div class="card" style="padding:0; margin-bottom:20px; border-top: 4px solid #f59e0b;">${liveHtml}</div>
        
        <h3 style="margin-bottom:15px; color:#0f172a; font-weight: 900; letter-spacing: 0.5px;"><i class="fa-solid fa-cash-register" style="color:#3b82f6; margin-right:8px;"></i> ISSUE TICKET</h3>
        <div class="card" style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 20px; padding: 25px; margin-bottom:25px; box-shadow: 0 10px 25px -5px rgba(0,0,0,0.05); position: relative; overflow: hidden;">
            
            <div style="position: absolute; top: -50px; right: -50px; width: 150px; height: 150px; background: radial-gradient(circle, rgba(59,130,246,0.1) 0%, transparent 70%); border-radius: 50%;"></div>

            <div style="background: #f8fafc; border-radius: 16px; padding: 20px; margin-bottom: 20px; border: 1px solid #f1f5f9; position: relative;">
                <div style="position:absolute; left: 27px; top: 35px; bottom: 35px; width: 2px; background: #cbd5e1; border-left: 2px dashed #94a3b8; z-index: 1;"></div>
                
                <div style="display:flex; align-items:center; margin-bottom: 15px; position: relative; z-index: 2;">
                    <div style="width: 16px; height: 16px; background: #10b981; border-radius: 50%; margin-right: 15px; border: 4px solid #dcfce7; box-shadow: 0 0 0 1px #10b981;"></div>
                    <div style="flex:1; background: white; border: 1px solid #e2e8f0; border-radius: 10px; padding: 8px 12px; display:flex; flex-direction:column; box-shadow: 0 2px 4px rgba(0,0,0,0.02);">
                        <span style="font-size:10px; font-weight:800; color:#64748b; text-transform:uppercase;">Boarding Point</span>
                        <select id="etm-from" style="border:none; background:transparent; font-weight:900; color:#0f172a; outline:none; font-size:15px; pointer-events:none; padding:0; margin-top:2px; -webkit-appearance:none; appearance:none;">
                            ${routeObj ? `<option value="${routeObj.stops[myBus.currentStopIndex || 0]}">${routeObj.stops[myBus.currentStopIndex || 0]}</option>` : '<option>No Route</option>'}
                        </select>
                    </div>
                </div>
                
                <div style="display:flex; align-items:center; position: relative; z-index: 2;">
                    <div style="width: 16px; height: 16px; background: #ef4444; border-radius: 50%; margin-right: 15px; border: 4px solid #fee2e2; box-shadow: 0 0 0 1px #ef4444;"></div>
                    <div style="flex:1; background: white; border: 1px solid #bfdbfe; border-radius: 10px; padding: 8px 12px; display:flex; flex-direction:column; box-shadow: 0 4px 6px rgba(37,99,235,0.05);">
                        <span style="font-size:10px; font-weight:800; color:#3b82f6; text-transform:uppercase;">Drop Point</span>
                        <div style="position:relative;">
                            <select id="etm-to" style="width:100%; border:none; background:transparent; font-weight:900; color:#1e40af; outline:none; cursor:pointer; font-size:15px; padding:0; margin-top:2px; -webkit-appearance:none; appearance:none;">
                                ${routeObj && routeObj.stops.length > (myBus.currentStopIndex || 0) + 1 
                                    ? routeObj.stops.slice((myBus.currentStopIndex || 0) + 1).map(s => `<option value="${s}">${s}</option>`).join('') 
                                    : '<option disabled>End of Route</option>'}
                            </select>
                            <i class="fa-solid fa-chevron-down" style="position:absolute; right:5px; top:50%; transform:translateY(-50%); font-size:10px; color:#3b82f6; pointer-events:none;"></i>
                        </div>
                    </div>
                </div>
            </div>

            <div style="display:flex; gap:15px; margin-bottom: 20px;">
                <div style="flex:1; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 16px; padding: 15px; text-align:center;">
                    <p style="margin:0 0 10px 0; font-size:12px; font-weight:800; color:#475569; text-transform:uppercase;"><i class="fa-solid fa-user"></i> Adult</p>
                    <div style="display:flex; align-items:center; justify-content:space-between; background:white; border:1px solid #cbd5e1; border-radius:12px; padding:4px; box-shadow: inset 0 2px 4px rgba(0,0,0,0.02);">
                        <button onclick="updatePax('adults', -1);" style="width:36px; height:36px; border-radius:8px; background:#fee2e2; border:none; color:#ef4444; font-weight:900; font-size:18px; cursor:pointer; display:flex; align-items:center; justify-content:center; transition:0.2s;"><i class="fa-solid fa-minus"></i></button>
                        <input type="text" id="etm-adults" value="1" readonly style="width:30px; text-align:center; border:none; font-weight:900; font-size:20px; outline:none; color:#0f172a; background:transparent;">
                        <button onclick="updatePax('adults', 1);" style="width:36px; height:36px; border-radius:8px; background:#dcfce7; border:none; color:#10b981; font-weight:900; font-size:18px; cursor:pointer; display:flex; align-items:center; justify-content:center; transition:0.2s;"><i class="fa-solid fa-plus"></i></button>
                    </div>
                </div>
                
                <div style="flex:1; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 16px; padding: 15px; text-align:center;">
                    <p style="margin:0 0 10px 0; font-size:12px; font-weight:800; color:#475569; text-transform:uppercase;"><i class="fa-solid fa-child"></i> Child</p>
                    <div style="display:flex; align-items:center; justify-content:space-between; background:white; border:1px solid #cbd5e1; border-radius:12px; padding:4px; box-shadow: inset 0 2px 4px rgba(0,0,0,0.02);">
                        <button onclick="updatePax('children', -1);" style="width:36px; height:36px; border-radius:8px; background:#fee2e2; border:none; color:#ef4444; font-weight:900; font-size:18px; cursor:pointer; display:flex; align-items:center; justify-content:center; transition:0.2s;"><i class="fa-solid fa-minus"></i></button>
                        <input type="text" id="etm-children" value="0" readonly style="width:30px; text-align:center; border:none; font-weight:900; font-size:20px; outline:none; color:#0f172a; background:transparent;">
                        <button onclick="updatePax('children', 1);" style="width:36px; height:36px; border-radius:8px; background:#dcfce7; border:none; color:#10b981; font-weight:900; font-size:18px; cursor:pointer; display:flex; align-items:center; justify-content:center; transition:0.2s;"><i class="fa-solid fa-plus"></i></button>
                    </div>
                </div>
            </div>
            
            <div style="margin-bottom: 20px;">
                <label style="font-size: 11px; font-weight: 800; color: #64748b; text-transform: uppercase; margin-bottom:8px; display:block;">Passenger Category</label>
                <div style="display:flex; gap:8px;">
                    <label style="flex:1; cursor:pointer;">
                        <input type="radio" name="etm-category" value="Normal" checked style="display:none;" onchange="updateCatUI()">
                        <div id="cat-Normal" style="background:#eff6ff; border:2px solid #3b82f6; border-radius:10px; padding:8px 4px; text-align:center; transition:0.2s; height: 100%; display: flex; flex-direction: column; justify-content: center;">
                            <div style="font-size:18px; margin-bottom:2px;">🧑</div>
                            <div style="font-size:11px; font-weight:900; color:#1e40af;">Normal</div>
                        </div>
                    </label>
                    <label style="flex:1; cursor:pointer;">
                        <input type="radio" name="etm-category" value="Student" style="display:none;" onchange="updateCatUI()">
                        <div id="cat-Student" style="background:#f8fafc; border:2px solid #e2e8f0; border-radius:10px; padding:8px 4px; text-align:center; transition:0.2s; height: 100%; display: flex; flex-direction: column; justify-content: center;">
                            <div style="font-size:18px; margin-bottom:2px;">🎓</div>
                            <div style="font-size:11px; font-weight:900; color:#64748b; line-height:1.2;">Student<br><span style="font-size:9px; color:#ef4444;">-50%</span></div>
                        </div>
                    </label>
                    <label style="flex:1; cursor:pointer;">
                        <input type="radio" name="etm-category" value="Regular" style="display:none;" onchange="updateCatUI()">
                        <div id="cat-Regular" style="background:#f8fafc; border:2px solid #e2e8f0; border-radius:10px; padding:8px 4px; text-align:center; transition:0.2s; height: 100%; display: flex; flex-direction: column; justify-content: center;">
                            <div style="font-size:18px; margin-bottom:2px;">⭐</div>
                            <div style="font-size:11px; font-weight:900; color:#64748b; line-height:1.2;">Regular<br><span style="font-size:9px; color:#10b981;">-10%</span></div>
                        </div>
                    </label>
                </div>
            </div>

            <button style="width:100%; padding:18px; background: #0f172a; color:white; border:none; border-radius:14px; font-size:16px; font-weight:900; letter-spacing:1px; cursor:pointer; box-shadow: 0 10px 20px -5px rgba(15, 23, 42, 0.4);" 
                onclick="previewETMTicket('${myBus.num}', ${routeObj ? routeObj.price : 15});" ${!routeObj ? 'disabled' : ''}>
                <i class="fa-solid fa-eye" style="margin-right: 8px;"></i> PREVIEW TICKET
            </button>
        </div>

        <h3 style="margin-bottom:10px; color:#1e293b;"><i class="fa-solid fa-wallet"></i> Collection & Inspection</h3>
        <div class="card" style="border-top: 4px solid #10b981; text-align:center; padding: 20px;">
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px; margin-bottom:15px;">
                <div style="background:#f0fdf4; padding:15px 10px; border-radius:12px; border:1px solid #dcfce7;">
                    <span style="font-size:11px; color:#166534; font-weight:bold;">PASSENGERS</span><br>
                    <b style="font-size:26px; color:#16a34a;">${totalPaxForTrip}</b>
                </div>
                <div style="background:#f0fdf4; padding:15px 10px; border-radius:12px; border:1px solid #dcfce7;">
                    <span style="font-size:11px; color:#166534; font-weight:bold;">REVENUE</span><br>
                    <b style="font-size:26px; color:#16a34a;">₹${totalCollection.toLocaleString()}</b>
                </div>
            </div>
            <button class="action-btn" onclick="showInspectorReport('${myBus.num}');" style="width:100%; background:#0f172a; color:white; padding:14px; border-radius:10px; font-size:14px; font-weight:bold; box-shadow: 0 4px 10px rgba(0,0,0,0.2);">
                <i class="fa-solid fa-clipboard-check" style="margin-right:8px;"></i> INSPECTOR TRIP SHEET
            </button>

            <button onclick="showEndDutySummary('${myBus.num}', '${dutyKey}');" style="width:100%; background:#ef4444; color:white; padding:14px; border-radius:10px; font-size:14px; font-weight:bold; margin-top:10px; box-shadow: 0 4px 10px rgba(239,68,68,0.2); border:none; cursor:pointer;">
                <i class="fa-solid fa-power-off" style="margin-right:8px;"></i> END DUTY & CLOSE TRIP
            </button>
        </div>
    `;
}

function updatePax(type, change) {
    const input = document.getElementById(`etm-${type}`);
    let val = parseInt(input.value) || 0;
    val += change;
    if (val < 0) val = 0;
    
    const otherType = type === 'adults' ? 'children' : 'adults';
    const otherVal = parseInt(document.getElementById(`etm-${otherType}`).value) || 0;
    

    if (val + otherVal > 10) return alert("Hardware Limit: Maximum 10 passengers total.");
    input.value = val;
}


window.updateCatUI = function() {
    const cat = document.querySelector('input[name="etm-category"]:checked').value;
    ['Normal', 'Student', 'Regular'].forEach(c => {
        const div = document.getElementById('cat-' + c);
        if (c === cat) {
            div.style.background = '#eff6ff';
            div.style.borderColor = '#3b82f6';
        } else {
            div.style.background = '#f8fafc';
            div.style.borderColor = '#e2e8f0';
        }
    });
}
function previewETMTicket(busNum, farePerStop) {
    const from = document.getElementById('etm-from').value;
    const to = document.getElementById('etm-to').value;
    const adults = parseInt(document.getElementById('etm-adults').value);
    const children = parseInt(document.getElementById('etm-children').value);
    const category = document.querySelector('input[name="etm-category"]:checked').value;
    const totalPax = adults + children;

    if (from === to) return alert("Error: Source and Destination match!");
    if (totalPax === 0) return alert("Error: Please select at least 1 passenger!");
    
    // Security checks
    if (category === 'Student' && totalPax > 1) return alert("Student Concession (50% OFF) can only be issued for 1 passenger at a time.");
    if (totalPax > 5) return alert("Tickets allow a maximum of 5 passengers per print.");

    const routes = getDB('db_v2_routes');
    const buses = getDB('db_v2_buses');
    const bus = buses.find(b => b.num === busNum);
    const activeIdx = bus.activeRouteIndex || 0; 
    const activeRoute = bus.assignedRoutes[activeIdx].route;
    const routeObj = routes.find(r => r.name === activeRoute);
    
    const stopsTraveled = Math.abs(routeObj.stops.indexOf(to) - routeObj.stops.indexOf(from));
    const baseFarePerPerson = stopsTraveled * farePerStop;
    
    let rawFare = (adults * baseFarePerPerson) + (children * baseFarePerPerson * 0.5);
    let finalFare = 0;

    // Apply the chosen discount
    if (category === 'Student') finalFare = Math.ceil(rawFare * 0.50);
    else if (category === 'Regular') finalFare = Math.ceil(rawFare * 0.90);
    else finalFare = Math.ceil(rawFare);


    window.tempETMData = {
        busNum, from, to, fare: finalFare, route: activeRoute,
        tripIndex: activeIdx, baseFare: baseFarePerPerson,
        adults, children, totalPax, category, rawFare,
        time: new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}),
        date: new Date().toLocaleDateString()
    };


    let paxTextArray = [];
    if (adults > 0) paxTextArray.push(adults + (adults > 1 ? ' Adults' : ' Adult'));
    if (children > 0) paxTextArray.push(children + (children > 1 ? ' Children' : ' Child'));
    let cleanPaxDisplay = paxTextArray.join(', ');

    // Build the beautiful Preview Modal
    if(document.getElementById('preview-modal')) document.getElementById('preview-modal').remove();
    
    const modal = document.createElement('div');
    modal.id = "preview-modal";
    modal.style = "position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(15, 23, 42, 0.85); backdrop-filter:blur(5px); z-index:20000; display:flex; align-items:center; justify-content:center; padding:20px; animation: fadeIn 0.2s ease-out;";
    
    modal.innerHTML = `
        <div class="card" style="width:100%; max-width:350px; background:white; border-radius:24px; padding:0; overflow:hidden; box-shadow:0 25px 50px -12px rgba(0,0,0,0.5);">
            <div style="background:#f8fafc; padding:20px; text-align:center; border-bottom:1px dashed #cbd5e1;">
                <h2 style="margin:0; font-size:20px; color:#0f172a;"><i class="fa-solid fa-receipt" style="color:#3b82f6;"></i> Ticket Preview</h2>
                <p style="margin:5px 0 0 0; font-size:12px; color:#64748b; font-weight:bold; text-transform:uppercase;">${category} Category</p>
            </div>
            
            <div style="padding:25px 20px;">
                <div style="display:flex; justify-content:space-between; margin-bottom:15px; font-size:14px; font-weight:bold; color:#334155;">
                    <div style="text-align:left;">
                        <span style="font-size:10px; color:#94a3b8; display:block;">BOARDING</span>
                        ${from.substring(0,12)}
                    </div>
                    <i class="fa-solid fa-arrow-right" style="color:#cbd5e1; margin-top:10px;"></i>
                    <div style="text-align:right;">
                        <span style="font-size:10px; color:#94a3b8; display:block;">DROP</span>
                        ${to.substring(0,12)}
                    </div>
                </div>
                
                <div style="background:#f1f5f9; border-radius:12px; padding:15px; display:flex; justify-content:space-between; align-items:center; margin-bottom:25px;">
                    <div>
                        <span style="font-size:10px; font-weight:800; color:#64748b;">PASSENGERS</span>
                        <div style="font-size:15px; font-weight:900; color:#0f172a;">${cleanPaxDisplay}</div>
                    </div>
                    <div style="text-align:right;">
                        <span style="font-size:10px; font-weight:800; color:#64748b;">TOTAL FARE</span>
                        <div style="font-size:26px; font-weight:900; color:#10b981;">₹${finalFare}</div>
                    </div>
                </div>

                <p style="text-align:center; font-size:11px; font-weight:800; color:#94a3b8; text-transform:uppercase; margin-bottom:10px;">Select Payment Method</p>
                
                <div style="display:grid; grid-template-columns: 1fr 1fr; gap:12px;">
                    <button onclick="executePayment('Cash')" style="padding:16px 10px; border-radius:14px; border:none; background:#10b981; color:white; font-weight:900; font-size:14px; cursor:pointer; box-shadow:0 4px 6px rgba(16,185,129,0.3); display:flex; flex-direction:column; align-items:center; gap:5px;">
                        <i class="fa-solid fa-money-bill-wave" style="font-size:20px;"></i> CASH PAY
                    </button>
                    
                    <button onclick="executePayment('UPI')" style="padding:16px 10px; border-radius:14px; border:none; background:#3b82f6; color:white; font-weight:900; font-size:14px; cursor:pointer; box-shadow:0 4px 6px rgba(59,130,246,0.3); display:flex; flex-direction:column; align-items:center; gap:5px;">
                        <i class="fa-brands fa-google-pay" style="font-size:20px;"></i> UPI PAY
                    </button>
                </div>
                
                <button onclick="document.getElementById('preview-modal').remove()" style="width:100%; margin-top:15px; padding:12px; border-radius:10px; border:none; background:transparent; color:#64748b; font-weight:bold; cursor:pointer;">Cancel Edit</button>
            </div>
        </div>
    `;
    document.body.appendChild(modal);
}


function executePayment(method) {
    document.getElementById('preview-modal').remove();
    

    window.tempETMData.payment = method; 
    

    if (method === 'UPI') {
        showModernQRModal(window.tempETMData.fare);
    } else {
        finalizeModernTicket('Cash');
    }
}

// ==========================================
// UPI / QR PAYMENT MODAL 
// ==========================================
function showModernQRModal(amount) {
    
    const myUPI = "Vijesh21kb-1@okicici"; 
    

    const payeeName = " Bus Service"; 

    const upiString = `upi://pay?pa=${myUPI}&pn=${payeeName}&am=${amount}&cu=INR`;
    
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(upiString)}`;

    if (document.getElementById('qr-modal')) document.getElementById('qr-modal').remove();

    const modal = document.createElement('div');
    modal.id = "qr-modal";
    modal.style = "position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(15, 23, 42, 0.85); backdrop-filter:blur(5px); z-index:20000; display:flex; align-items:center; justify-content:center; padding:20px; animation: fadeIn 0.3s ease-out;";
    
    modal.innerHTML = `
        <div class="card" style="width:100%; max-width:350px; text-align:center; padding:30px; border-radius:24px; box-shadow:0 25px 50px -12px rgba(0,0,0,0.5); background: white;">
            
            <div style="display:flex; justify-content:center; align-items:center; gap:10px; margin-bottom: 20px;">
                <i class="fa-brands fa-google-pay" style="font-size:36px; color:#1e40af;"></i>
                <h2 style="margin:0; color:#0f172a; font-size:22px;">Scan to Pay</h2>
            </div>
            
            <p style="margin:0 0 15px 0; color:#64748b; font-size:14px; font-weight:bold;">Ask passenger to scan this QR code.</p>
            
            <div style="background:#f8fafc; padding:20px; border-radius:16px; border:2px dashed #cbd5e1; margin-bottom:20px; display:flex; justify-content:center;">
                <img src="${qrUrl}" alt="UPI QR Code" style="width:200px; height:200px; border-radius:8px; mix-blend-mode: multiply;">
            </div>
            
            <div style="font-size:38px; font-weight:900; color:#10b981; margin-bottom: 5px; letter-spacing:-1px;">₹${amount}</div>
            <div style="font-size:12px; font-weight:bold; color:#64748b; margin-bottom: 25px; padding: 6px 12px; background: #f1f5f9; border-radius: 8px; display: inline-block;">
                UPI ID: ${myUPI}
            </div>
            
            <button onclick="document.getElementById('qr-modal').remove(); finalizeModernTicket('UPI');" style="width:100%; padding:16px; margin-bottom:12px; border-radius:14px; border:none; background: linear-gradient(135deg, #10b981, #059669); color:white; font-weight:900; font-size:16px; cursor:pointer; box-shadow:0 10px 20px -5px rgba(16,185,129,0.4);">
                <i class="fa-solid fa-check-circle" style="margin-right:8px;"></i> PAYMENT RECEIVED
            </button>
            <button onclick="document.getElementById('qr-modal').remove()" style="width:100%; padding:14px; border-radius:14px; border:none; background:#f1f5f9; color:#475569; font-weight:bold; font-size:14px; cursor:pointer;">Cancel Transaction</button>
        </div>
    `;
    document.body.appendChild(modal);
}

function finalizeModernTicket(method) {
    const data = window.tempETMData;
    const tickets = (typeof getDB === 'function' ? getDB('db_v2_tickets') : []) || [];
    const buses = (typeof getDB === 'function' ? getDB('db_v2_buses') : []) || [];
    
    // MLT Branding
    const tktId = 'MLT-' + Math.random().toString(36).substr(2, 6).toUpperCase();

    // 1. SAVE TICKET
    tickets.push({
        id: tktId, user: 'Offline Passenger', busNum: data.busNum,
        tripIndex: data.tripIndex, from: data.from, to: data.to, fare: data.fare,
        adults: data.adults, children: data.children, totalPax: data.totalPax,
        category: data.category,  
        status: 'Booked', payment: method, date: data.date,
        time: data.time || new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}),

        issuedAt: new Date().getTime()
    });
    setDB('db_v2_tickets', tickets,true);

    // 2. UPDATE BUS CAPACITY
    const bIdx = buses.findIndex(b => b.num === data.busNum);
    if (bIdx > -1) {
        buses[bIdx].booked = (buses[bIdx].booked || 0) + data.totalPax;
        setDB('db_v2_buses', buses,true);
    }

    // 3. Remove any open modals
    if(document.getElementById('qr-modal')) document.getElementById('qr-modal').remove();
    if(document.getElementById('preview-modal')) document.getElementById('preview-modal').remove();
    if(document.getElementById('print-modal')) document.getElementById('print-modal').remove();

    // 4. Clean up strings
    const dateObj = new Date();
    const shortDate = `${dateObj.getDate().toString().padStart(2,'0')}/${(dateObj.getMonth()+1).toString().padStart(2,'0')}/${dateObj.getFullYear().toString().slice(-2)}`;
    const ticketTime = (data.time || '').replace(' PM','').replace(' AM','');
    
    let paxString = [];
    if (data.adults > 0) paxString.push(`${data.adults} Adult`);
    if (data.children > 0) paxString.push(`${data.children} Child`);

    // LOGO URL 
    const logoUrl = "logo.png"; 

    // 5. Build the E-Ticket UI
    const modal = document.createElement('div');
    modal.id = "print-modal";
    modal.style = "position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(15, 23, 42, 0.9); backdrop-filter:blur(5px); z-index:30000; display:flex; flex-direction:column; align-items:center; justify-content:center; padding:20px; animation: fadeIn 0.3s ease-out;";

    modal.innerHTML = `
        <div id="printable-ticket" style="background:#fffaf0; width:100%; max-width:280px; padding:20px 15px; position:relative; box-shadow:0 10px 25px rgba(0,0,0,0.5); font-family:'Courier New', Courier, monospace; color:#000; line-height: 1.4;">
            
            <div style="position:absolute; top:-6px; left:0; width:100%; height:8px; background-image: radial-gradient(#fffaf0 4px, transparent 4px); background-size: 12px 10px; background-position: -6px -2px; z-index: 5;"></div>

            <div style="position:absolute; top:50%; left:50%; transform:translate(-50%, -50%); opacity:0.1; z-index:0; pointer-events:none;">
                <img src="${logoUrl}" style="width:160px; filter:grayscale(100%);">
            </div>

            <div style="position:relative; z-index:1;">
                
                <div style="text-align:center; margin-bottom:10px;">
                    <h2 style="margin:0; font-size:24px; font-weight:normal; color:#000; line-height:1.2;">𝓜𝓪𝓱𝓪𝓵𝓲𝓷𝓰𝓮𝓼𝓱𝔀𝓪𝓻𝓪</h2>
                    <p style="margin:2px 0 0 0; font-size:10px; font-weight:bold; color:#000; letter-spacing:1px; text-transform:uppercase;">TOURS& TRAVELS</p>
                </div>
                
                <div style="border-top:1px dashed #000; border-bottom:1px dashed #000; padding:8px 0; margin-bottom:10px; font-size:10px; font-weight:900;">
                    <div style="display:flex; justify-content:space-between; margin-bottom:3px;"><span>TICKET NO:</span> <span>${tktId}</span></div>
                    <div style="display:flex; justify-content:space-between; margin-bottom:3px;"><span>DATE:</span> <span>${shortDate}</span></div>
                    <div style="display:flex; justify-content:space-between; margin-bottom:3px;"><span>TIME:</span> <span>${ticketTime}</span></div>
                    <div style="display:flex; justify-content:space-between;"><span>BUS NO:</span> <span>${data.busNum}</span></div>
                </div>

                <div style="margin-bottom:10px; text-align:center;">
                    <div style="font-size:15px; font-weight:900; text-transform:uppercase;">${data.from.substring(0, 15)}</div>
                    <div style="font-size:10px; margin:2px 0;">TO</div>
                    <div style="font-size:15px; font-weight:900; text-transform:uppercase;">${data.to.substring(0, 15)}</div>
                </div>

                <div style="border-top:1px dashed #000; padding:8px 0; margin-bottom:10px; font-size:10px; font-weight:900;">
                    <div style="display:flex; justify-content:space-between; margin-bottom:3px;"><span>PASSENGERS:</span> <b>${paxString.join(', ')}</b></div>
                    <div style="display:flex; justify-content:space-between; margin-bottom:3px;"><span>CATEGORY:</span> <b>${data.category.toUpperCase()}</b></div>
                    <div style="display:flex; justify-content:space-between;"><span>PAYMENT:</span> <b>${method.toUpperCase()}</b></div>
                </div>

                <div style="border-top:1px dashed #000; padding:8px 0; font-size:10px; font-weight:900;">
                    ${data.adults > 0 ? `
                    <div style="display:flex; justify-content:space-between; margin-bottom:3px;">
                        <span>ADULT: ${data.adults} x ₹${data.baseFare}</span>
                        <span>₹${data.adults * data.baseFare}</span>
                    </div>` : ''}
                    
                    ${data.children > 0 ? `
                    <div style="display:flex; justify-content:space-between; margin-bottom:3px;">
                        <span>CHILD: ${data.children} x ₹${data.baseFare * 0.5}</span>
                        <span>₹${data.children * data.baseFare * 0.5}</span>
                    </div>` : ''}
                    
                    ${data.category === 'Student' || data.category === 'Regular' ? `
                    <div style="display:flex; justify-content:space-between; margin-top:4px; padding-top:4px; border-top:1px dotted #000;">
                        <span>DISCOUNT (${data.category.toUpperCase()}):</span>
                        <span>- ₹${data.rawFare - data.fare}</span>
                    </div>` : ''}
                </div>

                <div style="border-top:2px solid #000; border-bottom:2px solid #000; padding:8px 0; display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                    <span style="font-size:12px; font-weight:900;">TOTAL FARE</span>
                    <span style="font-size:22px; font-weight:900;">₹${data.fare}</span>
                </div>
                
                <p style="text-align:center; font-size:10px; color:#000; margin:0; font-weight:bold;">HAVE A SAFE JOURNEY</p>
            </div>

            <div style="position:absolute; bottom:-6px; left:0; width:100%; height:8px; background-image: radial-gradient(transparent 4px, #fffaf0 4px); background-size: 12px 10px; background-position: -6px -2px; z-index: 5;"></div>
        </div>

        <div class="no-print" style="display:flex; gap:10px; width:100%; max-width:280px; margin-top:20px;">
            <button onclick="printThermalTicket()" style="flex:1; padding:14px; background:#10b981; color:white; border:none; border-radius:10px; font-weight:900; font-size:14px; cursor:pointer;"><i class="fa-solid fa-download" style="margin-right:5px;"></i> PRINT</button>
            <button onclick="closeTicketAndRefresh()" style="flex:1; padding:14px; background:white; color:#0f172a; border:none; border-radius:10px; font-weight:900; font-size:14px; cursor:pointer;"><i class="fa-solid fa-check" style="margin-right:5px;"></i> DONE</button>
        </div>
    `;
    document.body.appendChild(modal);
}



// ==========================================
// 🖨️ THERMAL PRINTER SYSTEM (ULTIMATE VERSION)
// ==========================================

function printThermalTicket() {
    const printContent = document.getElementById('printable-ticket').innerHTML;
    const originalContent = document.body.innerHTML;
    

    document.body.innerHTML = `
        <div style="display:flex; justify-content:center; align-items:flex-start; padding-top:10px; background:white;">
            <div style="width:280px; font-family:'Courier New', monospace; color:black;">
                ${printContent}
            </div>
        </div>
    `;
    
    window.print();
    
    
    document.body.innerHTML = originalContent;
    
   
    if (typeof cNav === 'function') cNav(); 
}

function closeTicketAndRefresh() {
    const modal = document.getElementById('print-modal');
    if (modal) modal.remove();
    

    if (typeof cNav === 'function') cNav(); 
}

// --- CONDUCTOR ROUTE SELECTION ---
function conductorStartRoute(busNum, routeIndex) {
    if(confirm("Are you ready to start this route? This will reset your GPS map to the first stop.")) {
        const buses = getDB('db_v2_buses');
        const idx = buses.findIndex(b => b.num === busNum);
        
        if(idx > -1) {

            buses[idx].activeRouteIndex = parseInt(routeIndex);
            

            buses[idx].currentStopIndex = 0; 
            

            buses[idx].status = 'Running'; 
            
            setDB('db_v2_buses', buses,true);
            

            cNav(); 
        }
    }
}
// --- CONDUCTOR UI TOGGLES ---
function toggleExtraRoutes(extraCount) {
    const container = document.getElementById('extra-routes-container');
    const btn = document.getElementById('toggle-routes-btn');
    
    if (container.style.display === 'none') {
        container.style.display = 'block';
        btn.innerHTML = '▲ HIDE OTHER ROUTES';
        btn.style.background = '#e2e8f0';
    } else {
        container.style.display = 'none';
        btn.innerHTML = `▼ SHOW OTHER ROUTES (${extraCount})`;
        btn.style.background = '#f8fafc';
    }
}


// ===========================================
// 📍 ADMIN: PREMIUM MAP PICKER 
// ==========================================

window.adminDrawMode = 'stop'; 

function setAdminMapMode(mode) {
    window.adminDrawMode = mode;
    const btnStop = document.getElementById('btn-mode-stop');
    const btnCurve = document.getElementById('btn-mode-curve');
    if(btnStop) {
        btnStop.style.background = mode === 'stop' ? '#10b981' : 'white';
        btnStop.style.color = mode === 'stop' ? 'white' : '#64748b';
    }
    if(btnCurve) {
        btnCurve.style.background = mode === 'curve' ? '#3b82f6' : 'white';
        btnCurve.style.color = mode === 'curve' ? 'white' : '#64748b';
    }
}

function openMapPicker() {
    if(document.getElementById('admin-map-modal')) document.getElementById('admin-map-modal').remove();

    const modal = document.createElement('div');
    modal.id = "admin-map-modal";
    modal.style = "position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(15, 23, 42, 0.9); backdrop-filter:blur(5px); z-index:20000; display:flex; flex-direction:column; padding:20px;";

    modal.innerHTML = `
        <div style="background: white; border-radius: 12px; overflow: hidden; display: flex; flex-direction: column; height: 100%; position:relative;">
            <div style="background: #0f172a; color: white; padding: 15px; display: flex; justify-content: space-between; align-items: center;">
                <h3 style="margin:0;"><i class="fa-solid fa-pen-nib"></i> Trace Custom Route</h3>
                <button onclick="document.getElementById('admin-map-modal').remove()" style="background: #ef4444; color: white; border: none; padding: 8px 15px; border-radius: 6px; cursor:pointer; font-weight:bold;">Cancel</button>
            </div>
            
            <div style="display:flex; justify-content:center; gap:10px; padding:10px; background:#f1f5f9; border-bottom:1px solid #cbd5e1;">
                <button id="btn-mode-stop" onclick="setAdminMapMode('stop')" style="padding:10px 20px; border-radius:20px; border:2px solid #10b981; font-weight:bold; cursor:pointer; background:#10b981; color:white; transition:0.2s;">
                    📍 Official Stop (Auto-Curves)
                </button>
                <button id="btn-mode-curve" onclick="setAdminMapMode('curve')" style="padding:10px 20px; border-radius:20px; border:2px solid #3b82f6; font-weight:bold; cursor:pointer; background:white; color:#64748b; transition:0.2s;">
                    〰️ Freehand Trace
                </button>
            </div>

            <div id="admin-picker-map" style="flex: 1; width: 100%; background: #e2e8f0; z-index:1;"></div>
            
            <div style="padding: 15px; background: white; border-top: 1px solid #e2e8f0; z-index:2;">
                <p id="admin-stops-list" style="margin: 0 0 10px 0; font-family: monospace; color: #2563eb; font-weight: bold; word-wrap: break-word;">Stops: (None picked yet)</p>
                <button onclick="saveAdminStops()" style="width: 100%; padding: 15px; background: #0f172a; color: white; border: none; border-radius: 8px; font-weight: 900; font-size: 16px; cursor:pointer;">
                    ✅ SAVE EXACT TRACED ROUTE
                </button>
            </div>
        </div>
    `;
    document.body.appendChild(modal);

    window.adminTempStops = [];     
    window.adminRouteGeometry = [];  

    setTimeout(() => {
        
        window.adminMap = L.map('admin-picker-map').setView([12.9716, 77.5946], 12);
        

        L.tileLayer('https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}', { maxZoom: 19 }).addTo(window.adminMap);
        
        window.adminMapLayer = L.layerGroup().addTo(window.adminMap);


        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(pos => {
                window.adminMap.setView([pos.coords.latitude, pos.coords.longitude], 15);
            }, err => {
                console.log("Admin GPS denied, staying in default location.");
            });
        }

        // Map Click Engine
        window.adminMap.on('click', async function(e) {
            const lat = e.latlng.lat;
            const lng = e.latlng.lng;

            if (window.adminDrawMode === 'stop') {
                let stopName = prompt("Enter Official Bus Stop Name:");
                if(stopName) {
                    stopName = stopName.trim();
                    const newPoint = { name: stopName, lat: lat, lng: lng };
                    
                    L.marker([lat, lng]).addTo(window.adminMapLayer).bindPopup(`<b>${stopName}</b>`).openPopup();


                    if (window.adminTempStops.length > 0) {
                        const lastPoint = window.adminTempStops[window.adminTempStops.length - 1];
                        try {
let res = await fetch(`https://routing.openstreetmap.de/routed-car/route/v1/driving/${lastPoint.lng},${lastPoint.lat};${newPoint.lng},${newPoint.lat}?overview=full&geometries=geojson`);

                            let data = await res.json();
                            if (data.routes && data.routes.length > 0) {
                                let curvedRoadCoords = data.routes[0].geometry.coordinates.map(c => [c[1], c[0]]);
                                window.adminRouteGeometry.push(...curvedRoadCoords);
                            } else {
                                window.adminRouteGeometry.push([lat, lng]); 
                            }
                        } catch (err) {
                            window.adminRouteGeometry.push([lat, lng]); 
                        }
                    } else {
                        window.adminRouteGeometry.push([lat, lng]);
                    }
                    
                    window.adminTempStops.push(newPoint);
                    document.getElementById('admin-stops-list').innerText = "Stops: " + window.adminTempStops.map(s => s.name).join(' ➔ ');
                }
            } else if (window.adminDrawMode === 'curve') {
                L.circleMarker([lat, lng], {radius: 5, color: '#3b82f6', fillOpacity: 1}).addTo(window.adminMapLayer);
                window.adminRouteGeometry.push([lat, lng]);
            }

            if(window.adminRouteLine) window.adminMapLayer.removeLayer(window.adminRouteLine);
            window.adminRouteLine = L.polyline(window.adminRouteGeometry, {color: '#ef4444', weight: 5}).addTo(window.adminMapLayer);
        });
    }, 300);
}

function saveAdminStops() {
    if(window.adminTempStops.length < 2) return alert("You must tap at least 2 Official Stops!");

    document.getElementById('a-rstops').value = window.adminTempStops.map(s => s.name).join(', ');


    let geoCache = getDB('db_v4_geo_cache');
    if (Array.isArray(geoCache)) {
        geoCache = {}; 
    }

    window.adminTempStops.forEach(s => { 

        geoCache[s.name] = { lat: Number(s.lat), lng: Number(s.lng) }; 
    });
    

    setDB('db_v4_geo_cache', geoCache,true); 

    window.tempSavedGeometry = window.adminRouteGeometry;
    window.tempSavedCoords = window.adminTempStops;

    document.getElementById('admin-map-modal').remove();
    alert("📍 Custom Route Traced! Now enter Distance & Fare, and click 'Save Route'.");
}


function addRoute() {
    const name = document.getElementById('a-rname').value.trim();
    const stopsInput = document.getElementById('a-rstops').value.trim();
    const dist = parseFloat(document.getElementById('a-rdist').value) || 0;
    const price = parseFloat(document.getElementById('a-rprice').value) || 0; 
    
    if(!name || !stopsInput) return alert("Route Name and Stops are required!");
    const stops = stopsInput.split(',').map(s => s.trim()).filter(s => s !== "");
    if(stops.length < 2) return alert("Route needs at least 2 stops.");
    
    // 1. Format the NEW route's geometry
    let safeGeometry = [];
    if (window.tempSavedGeometry && Array.isArray(window.tempSavedGeometry)) {
        for (let i = 0; i < window.tempSavedGeometry.length; i++) {
            let c = window.tempSavedGeometry[i];
            let lat = Array.isArray(c) ? c[0] : (c.lat || 0);
            let lng = Array.isArray(c) ? c[1] : (c.lng || 0);
            safeGeometry.push({ lat: Number(lat), lng: Number(lng) });
        }
    }

    // 2. Format the NEW route's pins
    let safeCoords = [];
    if (window.tempSavedCoords && Array.isArray(window.tempSavedCoords)) {
        for (let i = 0; i < window.tempSavedCoords.length; i++) {
            let c = window.tempSavedCoords[i];
            safeCoords.push({ name: String(c.name || 'Stop'), lat: Number(c.lat || 0), lng: Number(c.lng || 0) });
        }
    }


    let rawRoutes = getDB('db_v2_routes');
    if (!Array.isArray(rawRoutes)) rawRoutes = [];

    let cleanRoutes = [];
    for (let i = 0; i < rawRoutes.length; i++) {
        let r = rawRoutes[i];
        if (!r || !r.name) continue; 

        let cleanR = {
            name: String(r.name || ''),
            dist: Number(r.dist || 0),
            price: Number(r.price || 0),
            stops: Array.isArray(r.stops) ? r.stops.map(s => String(s)) : [],
            geometry: [],
            coords: []
        };


        if (Array.isArray(r.geometry)) {
            for (let j = 0; j < r.geometry.length; j++) {
                let gc = r.geometry[j];
                if (gc) {
                    let glat = Array.isArray(gc) ? gc[0] : gc.lat;
                    let glng = Array.isArray(gc) ? gc[1] : gc.lng;
                    cleanR.geometry.push({ lat: Number(glat || 0), lng: Number(glng || 0) });
                }
            }
        }


        if (Array.isArray(r.coords)) {
            for (let j = 0; j < r.coords.length; j++) {
                let cc = r.coords[j];
                if (cc) {
                    cleanR.coords.push({ name: String(cc.name || ''), lat: Number(cc.lat || 0), lng: Number(cc.lng || 0) });
                }
            }
        }
        cleanRoutes.push(cleanR);
    }

    cleanRoutes = cleanRoutes.filter(r => r.name.toLowerCase() !== name.toLowerCase());


    // 4. Add the NEW route to the squeaky-clean list
    cleanRoutes.push({
        name: String(name),
        dist: dist,
        price: price,
        stops: stops,
        geometry: safeGeometry,
        coords: safeCoords
    });


    const finalPayload = JSON.parse(JSON.stringify(cleanRoutes));

    // 6. Send to Firebase!
    setDB('db_v2_routes', finalPayload,true);


    window.tempSavedGeometry = null; 
    window.tempSavedCoords = null;

    alert("📍 Success! Route saved and old data repaired in Firebase!");
    aNav('bus-route');
}



// ==========================================
// 🎫 PASSENGER CHECK-IN LOGIC (ULTIMATE VERSION)
// ==========================================
function checkInPassenger(ticketId) {

let tickets = getDB('db_v2_tickets');
    
    let ticketIndex = tickets.findIndex(t => t.id === ticketId);

    if (ticketIndex > -1) {

        tickets[ticketIndex].status = 'Onboard';
        
        
        setDB('db_v2_tickets', tickets,true);
        
        
        if (window.currentUser && window.currentUser.role === 'admin') {
            if (typeof aNav === 'function') aNav('staff'); 
        } else if (window.currentUser && window.currentUser.role === 'conductor') {
            if (typeof cNav === 'function') cNav(); 
        }
        
    } else {
        alert("❌ Error: Ticket not found!");
    }
}


function saveMaintenanceRecord() {
    var bus = document.getElementById('maint-bus').value;
    var type = document.getElementById('maint-type').value;
    var cost = document.getElementById('maint-cost').value;
    var notes = document.getElementById('maint-notes').value;
    
    // 1. Superior Validation
    if (!bus || !cost || cost <= 0) {
        alert("Please select a bus and enter a valid cost!");
        return;
    }
    
    // 2. Safe Database Fetch
    var maintLogs = (typeof getDB === 'function' ? getDB('db_v2_maintenance') : []) || [];
    
    var newRecord = {
        id: 'maint_' + Date.now(),
        bus: bus,
        type: type,
        cost: Number(cost),
        notes: notes || 'No description provided.',
        date: new Date().toLocaleDateString('en-IN')
    };
    
    maintLogs.push(newRecord);
    
    // 3. Safe Database Save
    if(typeof setDB === 'function') {
        setDB('db_v2_maintenance', maintLogs, true);
    }
    
    // 4. Good UX Feedback
    alert("Record Saved Successfully!");
    

    if(typeof aNav === 'function') {
        aNav('staff'); 
    }
}

function saveStaffProfile() {
    var name = document.getElementById('staff-name').value;
    var role = document.getElementById('staff-role').value;
    var exp = document.getElementById('staff-exp').value;
    var salary = document.getElementById('staff-salary').value;
    var badges = document.getElementById('staff-badges').value;
    if (!name || !salary || !exp) return alert("Please fill Name, Exp, and Salary!");
    var staffDb = getDB('db_v2_staff');
    staffDb.push({ id: 'staff_' + Date.now(), name: name, role: role, experience: exp, salary: salary, badges: badges, complaints: 0 });
    setDB('db_v2_staff', staffDb,true);

alert("Crew member " + name + " saved and synced to cloud!");
    if(typeof aNav === 'function') aNav('staff');
}

function addComplaint(staffId) {
    if (confirm("Log a complaint against this crew member?")) {
        var staffDb = getDB('db_v2_staff');
        var index = staffDb.findIndex(function(s) { return s.id === staffId; });
        if (index > -1) {
            staffDb[index].complaints = Number(staffDb[index].complaints || 0) + 1;
 setDB('db_v2_staff', staffDb,true);
            if(typeof aNav === 'function') aNav('staff');
        }
    }
}
// ==========================================
// SUBMIT FEEDBACK & COMPLAINTS
// ==========================================
function submitFeedback() {
    var type = document.getElementById('f-type').value;
    var text = document.getElementById('f-text').value;

    if (!text || text.trim() === '') {
        alert("Please write a description before submitting!");
        return;
    }

    var userEmail = typeof currentUser !== 'undefined' && currentUser ? currentUser.email : 'Passenger';
    var feedbackDb = getDB('db_v2_feedback');



    feedbackDb.push({
        id: 'fb_' + Date.now(),
        user: userEmail,
        type: type,
        text: text,
        date: new Date().toLocaleDateString('en-IN'),
        status: 'Pending' 
    });

    setDB('db_v2_feedback', feedbackDb,true);

    alert("Report submitted! You can track its status in your Past Reports.");
    

    if(typeof pNav === 'function') pNav('support');
}
// ==========================================
// 📥 ADMIN: RESOLVE PASSENGER FEEDBACK
// ==========================================
function resolveFeedback(feedbackId) {
    var confirmResolve = confirm("Mark this passenger's issue as resolved?");
    if (!confirmResolve) return;

    // Fetch the database
    var feedbackDb = getDB('db_v2_feedback');
    
    // Find the exact message
    var index = feedbackDb.findIndex(function(f) { return f.id === feedbackId; });
    
    if (index > -1) {
        // Change status to Resolved
        feedbackDb[index].status = 'Resolved';
        
        // Save back to database
        setDB('db_v2_feedback', feedbackDb,true);
        

        if(typeof aNav === 'function') aNav('support'); 
    }
}

// ==========================================
// CREATE PASSENGER ACCOUNT (SMART SYNC VERSION)
// ==========================================
async function createAccount(event) {

    if (event) event.preventDefault();

    var nameBox = document.getElementById('reg-name');
    var emailBox = document.getElementById('reg-email');
    var passBox = document.getElementById('reg-pass');

    if (!nameBox || !emailBox || !passBox) {
        alert("System Error: Check if your HTML IDs are exactly 'reg-name', 'reg-email', and 'reg-pass'");
        return;
    }

    var nameVal = nameBox.value.trim();
    var emailVal = emailBox.value.trim();
    var passVal = passBox.value.trim();

    if (!nameVal || !emailVal || !passVal) {
        alert("Please fill in all details to create an account!");
        return;
    }


    let usersDb = (typeof getDB === 'function' ? getDB('db_v2_users') : []) || [];

    var existingUser = usersDb.find(function(u) { 
        var savedEmail = u.email ? u.email.toLowerCase() : ''; 
        return savedEmail === emailVal.toLowerCase(); 
    });

    if (existingUser) {
        alert("This email is already registered! Please go to Login.");
        return;
    }


    usersDb.push({
        id: emailVal.split('@')[0], 
        name: nameVal,
        email: emailVal,
        pass: passVal,             
        password: passVal,          
        role: 'passenger',         
        dateJoined: new Date().toLocaleDateString('en-IN') 
    });


    if (typeof setDB === 'function') {
        setDB('db_v2_users', usersDb, true);
    } else {
        localStorage.setItem('db_v2_users', JSON.stringify(usersDb));
    }

    alert("Account created successfully! Welcome to SmartBus.");
    
    // Clear the typing boxes
    nameBox.value = '';
    emailBox.value = '';
    passBox.value = '';
}




// ==========================================
// 📸 UPGRADED: AUTO-COMPRESSING IMAGE UPLOADER
// ==========================================
function previewProfilePic(input) {
    if (input.files && input.files[0]) {
        const file = input.files[0];


        const icon = document.getElementById('prof-pic-icon');
        if (icon) {
            icon.className = "fa-solid fa-spinner fa-spin";
            icon.style.color = "#3b82f6";
        }

        const reader = new FileReader();
        reader.onload = function(e) {
            const img = new Image();
            img.onload = function() {
                

                const canvas = document.createElement('canvas');
                const MAX_SIZE = 250; 
                let width = img.width;
                let height = img.height;

                if (width > height) {
                    if (width > MAX_SIZE) { height *= MAX_SIZE / width; width = MAX_SIZE; }
                } else {
                    if (height > MAX_SIZE) { width *= MAX_SIZE / height; height = MAX_SIZE; }
                }

                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);


                const safeMiniBase64 = canvas.toDataURL('image/jpeg', 0.6);


                const preview = document.getElementById('prof-pic-preview');
                if (preview) {
                    preview.src = safeMiniBase64;
                    preview.style.display = 'block';
                }
                if (icon) icon.style.display = 'none';


                window.tempProfilePicBase64 = safeMiniBase64;
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    }
}



function savePassengerProfile() {

    const newId = document.getElementById('edit-p-id').value.trim();
    const newPass = document.getElementById('edit-p-pass').value.trim();
    const newName = document.getElementById('edit-p-name').value.trim();
    const newEmail = document.getElementById('edit-p-email').value.trim();
    const newPhone = document.getElementById('edit-p-phone').value.trim();
    const newAddress = document.getElementById('edit-p-address').value.trim();
    
    if (!newName || !newEmail || !newId || !newPass) {
        return alert("Name, Email, Username, and Password are required to save.");
    }

    // --- 1. FIND IN DATABASE FIRST ---
    let users = getDB('db_v2_users');

    

    if (newId.toLowerCase() !== currentUser.id.toLowerCase()) {
        const isTaken = users.find(u => u.id && u.id.toLowerCase() === newId.toLowerCase());
        if (isTaken) {
            return alert("That Username is already taken! Please choose another.");
        }
    }


    let uIdx = users.findIndex(u => 
        (u.email && currentUser.email && u.email.toLowerCase() === currentUser.email.toLowerCase()) || 
        (u.id && currentUser.id && u.id.toLowerCase() === currentUser.id.toLowerCase())
    );

    // --- 2. SAVE TO PERMANENT DATABASE ---
    if (uIdx > -1) {
        users[uIdx].id = newId;
        users[uIdx].pass = newPass;
        users[uIdx].name = newName;
        users[uIdx].email = newEmail;
        users[uIdx].phone = newPhone;
        users[uIdx].address = newAddress;
        
        if (window.tempProfilePicBase64) {
            users[uIdx].profilePic = window.tempProfilePicBase64;
        }


    if (typeof setDB === 'function') {
        setDB('db_v2_users', users,true);
    } else {

        localStorage.setItem('db_v2_users', JSON.stringify(users));
    }
    
} else {

    users.push({
        id: newId, 
        pass: newPass, 
        name: newName, 
        email: newEmail,
        phone: newPhone, 
        address: newAddress,
        profilePic: window.tempProfilePicBase64 || '',
        role: 'passenger'
    });


    if (typeof setDB === 'function') {
        setDB('db_v2_users', users, true);
    } else {
        localStorage.setItem('db_v2_users', JSON.stringify(users));
    }
}

    // --- 3. SMART TICKET MIGRATION ---

    if (newEmail.toLowerCase() !== currentUser.email.toLowerCase()) {
        let tickets = getDB('db_v2_tickets');
        let tChanged = false;
        tickets.forEach(t => {
            if (t.user && t.user.toLowerCase() === currentUser.email.toLowerCase()) {
                t.user = newEmail;
                tChanged = true;
            }
        });
        if (tChanged) {
setDB('db_v2_tickets', tickets,true);
}
        
        let feedback = getDB('db_v2_feedback');
        let fChanged = false;
        feedback.forEach(f => {
            if (f.user && f.user.toLowerCase() === currentUser.email.toLowerCase()) {
                f.user = newEmail;
                fChanged = true;
            }
        });
        if (fChanged) {
            setDB('db_v2_feedback', feedback,true);
        }
    }

    // --- 4. UPDATE LIVE SESSION ---
    currentUser.id = newId;
    currentUser.pass = newPass;
    currentUser.name = newName;
    currentUser.email = newEmail;
    currentUser.phone = newPhone;
    currentUser.address = newAddress;
    
    if (window.tempProfilePicBase64) {
        currentUser.profilePic = window.tempProfilePicBase64;
        window.tempProfilePicBase64 = null; 
    }
    
   
    localStorage.setItem('activeSession', JSON.stringify(currentUser));

    alert("Profile details and login credentials updated successfully!");
    
    if (typeof pNav === 'function') pNav('profile');
}

// ==========================================
// TOURIST & EVENT BOOKING LOGIC
// ==========================================

function submitTouristRequest() {
    const from = document.getElementById('tr-from').value.trim();
    const to = document.getElementById('tr-to').value.trim();
    const startDate = document.getElementById('tr-start-date').value;
    const endDate = document.getElementById('tr-end-date').value;
    const pax = document.getElementById('tr-pax').value;
    const purpose = document.getElementById('tr-purpose').value.trim();

    if(!from || !to || !startDate || !endDate || !pax || !purpose) {
        return alert("Please fill in all details, including start and end dates.");
    }

    if(new Date(startDate) > new Date(endDate)) {
        return alert("End date cannot be before the start date!");
    }

    const touristReqs = getDB('db_v2_tourist');
    touristReqs.push({
        id: 'TR-' + Math.random().toString(36).substr(2, 6).toUpperCase(),
        user: currentUser.email,
        from: from, to: to, 
        startDate: startDate, 
        endDate: endDate, 
        pax: pax, purpose: purpose,
        status: 'Pending', busNum: '', cost: 0, paymentMethod: ''
    });

    setDB('db_v2_tourist', touristReqs,true);
    alert("Multi-day request sent! Admin will review your itinerary and send a quote.");
    pNav('tourist'); 
}


function approveTourist(reqId) {
    const busNum = document.getElementById(`allot-bus-${reqId}`).value;
    const cost = document.getElementById(`allot-cost-${reqId}`).value;

    if(!busNum || !cost) return alert("Please select a bus and enter a price.");

    const touristReqs = getDB('db_v2_tourist');
    const idx = touristReqs.findIndex(c => c.id === reqId);
    
    if(idx > -1) {
        const newStart = new Date(touristReqs[idx].startDate);
        const newEnd = new Date(touristReqs[idx].endDate);
        
        // 🛑 MULTI-DAY OVERLAP CHECK
        const isAlreadyBooked = touristReqs.some(c => {
            if (c.id === reqId || c.busNum !== busNum || !['Paid', 'Approved', 'Confirmed (Cash)'].includes(c.status)) return false;
            
            const existingStart = new Date(c.startDate);
            const existingEnd = new Date(c.endDate);


            return (newStart <= existingEnd && newEnd >= existingStart);
        });

        if(isAlreadyBooked) {
            return alert(`CONFLICT: Bus ${busNum} is already reserved for another trip during these dates!`);
        }

        touristReqs[idx].busNum = busNum;
        touristReqs[idx].cost = parseInt(cost);
        touristReqs[idx].status = 'Approved';
        setDB('db_v2_tourist', touristReqs,true);
        alert(`Bus ${busNum} allotted for the full duration!`);
        aNav('tourist-admin'); 
    }
}

// ==========================================
// TOURIST BOOKING & PAYMENT LOGIC
// ==========================================

function showTouristPaymentOptions(reqId, cost) {
    if(document.getElementById('tourist-pay-modal')) document.getElementById('tourist-pay-modal').remove();

    const modal = document.createElement('div');
    modal.id = "tourist-pay-modal";
    modal.style = "position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(15, 23, 42, 0.7); backdrop-filter:blur(5px); z-index:20000; display:flex; align-items:center; justify-content:center; padding:20px;";
    
    modal.innerHTML = `
        <div class="card" style="width:100%; max-width:350px; text-align:center; padding:30px; border-radius:20px; box-shadow:0 25px 50px -12px rgba(0,0,0,0.5); background: white;">
            <h2 style="margin:0 0 5px 0; color:#0f172a;"><i class="fa-solid fa-bus-circle-check" style="color:var(--primary);"></i> Confirm Booking</h2>
            <p style="margin:0 0 20px 0; color:#64748b;">Total Cost: <b style="color:#10b981; font-size:22px;">₹${cost}</b></p>
            
            <button onclick="showTouristQRModal('${reqId}', ${cost})" style="width:100%; padding:14px; margin-bottom:12px; border-radius:10px; border:none; background:var(--primary); color:white; font-weight:900; font-size:15px; cursor:pointer; box-shadow:0 4px 6px rgba(37,99,235,0.2);">
                <i class="fa-solid fa-qrcode" style="margin-right:8px;"></i> Pay Online Now (UPI)
            </button>
            
            <button onclick="processTouristPayment('${reqId}', 'CASH')" style="width:100%; padding:14px; margin-bottom:20px; border-radius:10px; border:2px solid #10b981; background:#f0fdf4; color:#166534; font-weight:900; font-size:15px; cursor:pointer;">
                <i class="fa-solid fa-money-bill-wave" style="margin-right:8px;"></i> Pay Cash After Trip
            </button>
            
            <button onclick="document.getElementById('tourist-pay-modal').remove()" style="width:100%; padding:12px; border-radius:10px; border:none; background:#f1f5f9; color:#475569; font-weight:bold; cursor:pointer;">Cancel</button>
        </div>
    `;
    document.body.appendChild(modal);
}

function showTouristQRModal(reqId, cost) {
    // 1. Close the previous selection modal
    if(document.getElementById('tourist-pay-modal')) document.getElementById('tourist-pay-modal').remove();

    // 2. Setup your dynamic UPI QR
    const myUPI = "Vijesh21kb-1@okicici"; 
    const payeeName = "Private Bus Service"; 
    const upiString = `upi://pay?pa=${myUPI}&pn=${payeeName}&am=${cost}&cu=INR`;
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(upiString)}`;

    if (document.getElementById('tourist-qr-modal')) document.getElementById('tourist-qr-modal').remove();

    const modal = document.createElement('div');
    modal.id = "tourist-qr-modal";
    modal.style = "position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(15, 23, 42, 0.85); backdrop-filter:blur(5px); z-index:20000; display:flex; align-items:center; justify-content:center; padding:20px; animation: fadeIn 0.3s ease-out;";
    
    modal.innerHTML = `
        <div class="card" style="width:100%; max-width:350px; text-align:center; padding:30px; border-radius:24px; box-shadow:0 25px 50px -12px rgba(0,0,0,0.5); background: white;">
            
            <div style="display:flex; justify-content:center; align-items:center; gap:10px; margin-bottom: 20px;">
                <i class="fa-brands fa-google-pay" style="font-size:36px; color:#1e40af;"></i>
                <h2 style="margin:0; color:#0f172a; font-size:22px;">Scan to Pay</h2>
            </div>
            
            <p style="margin:0 0 15px 0; color:#64748b; font-size:14px; font-weight:bold;">Scan with GPay, PhonePe, or Paytm</p>
            
            <div style="background:#f8fafc; padding:20px; border-radius:16px; border:2px dashed #cbd5e1; margin-bottom:20px; display:flex; justify-content:center;">
                <img src="${qrUrl}" alt="UPI QR Code" style="width:200px; height:200px; border-radius:8px; mix-blend-mode: multiply;">
            </div>
            
            <div style="font-size:38px; font-weight:900; color:#10b981; margin-bottom: 5px; letter-spacing:-1px;">₹${cost}</div>
            <div style="font-size:12px; font-weight:bold; color:#64748b; margin-bottom: 25px; padding: 6px 12px; background: #f1f5f9; border-radius: 8px; display: inline-block;">
                UPI ID: ${myUPI}
            </div>
            
            <button onclick="processTouristPayment('${reqId}', 'ONLINE')" style="width:100%; padding:16px; margin-bottom:12px; border-radius:14px; border:none; background: linear-gradient(135deg, #10b981, #059669); color:white; font-weight:900; font-size:16px; cursor:pointer; box-shadow:0 10px 20px -5px rgba(16,185,129,0.4);">
                <i class="fa-solid fa-check-circle" style="margin-right:8px;"></i> I HAVE PAID
            </button>
            <button onclick="document.getElementById('tourist-qr-modal').remove()" style="width:100%; padding:14px; border-radius:14px; border:none; background:#f1f5f9; color:#475569; font-weight:bold; font-size:14px; cursor:pointer;">Cancel Transaction</button>
        </div>
    `;
    document.body.appendChild(modal);
}

function processTouristPayment(reqId, method) {
    const touristReqs = getDB('db_v2_tourist');
    const idx = touristReqs.findIndex(c => c.id === reqId);
    
    if(idx > -1) {

        touristReqs[idx].status = (method === 'ONLINE') ? 'Paid' : 'Confirmed (Cash)';
        setDB('db_v2_tourist', touristReqs,true);
        

        if(document.getElementById('tourist-pay-modal')) document.getElementById('tourist-pay-modal').remove();
        if(document.getElementById('tourist-qr-modal')) document.getElementById('tourist-qr-modal').remove();
        
        // Show success message
        if(method === 'ONLINE') {
            alert("Payment Confirmed! Your tourist bus is successfully booked.");
        } else {
            alert("Booking Confirmed! Please pay the cash directly to the driver on the day of the trip.");
        }
        
        // Refresh the tourist tab UI
        pNav('tourist'); 
    }
}

// ==========================================
// CONDUCTOR: TOURIST TRIP CONTROLS
// ==========================================
function updateTouristTripStage(reqId, action) {
    const touristReqs = getDB('db_v2_tourist');
    const idx = touristReqs.findIndex(r => r.id === reqId);
    
    if (idx > -1) {
        if (action === 'pickup') {
            touristReqs[idx].tripStage = 'Picked Up';
            setDB('db_v2_tourist', touristReqs,true);
            alert("✅ Passengers marked as Picked Up!");
            cNav(); // Refresh Conductor UI
        } 
        else if (action === 'complete') {
            if(confirm("Are you sure you want to end this Tourist Trip? This will free up the bus for regular public duties.")) {
                touristReqs[idx].status = 'Completed'; 
                setDB('db_v2_tourist', touristReqs,true);
                alert("🏁 Tourist Trip Completed successfully!");
                cNav(); 
            }
        }
    }
}
// ==========================================
// 🟢 NEW: END DUTY & SUMMARY LOGIC
// ==========================================
function startConductorDuty(dutyKey) {
    localStorage.setItem(dutyKey, 'active');
    

    if (!localStorage.getItem(dutyKey + '_start')) {
        localStorage.setItem(dutyKey + '_start', new Date().getTime());
    }
    
    cNav(); 
}



function showEndDutySummary(busNum, dutyKey) {
    // 1. 🟢 GET SHIFT START TIME
    const sessionStart = parseInt(localStorage.getItem(dutyKey + '_start')) || 0;
    const todayStr = new Date().toLocaleDateString();

    // 2. MERGE TICKETS
    let safeTickets = (typeof getDB === 'function' ? getDB('db_v2_tickets') : []) || [];
    if (window.mltCache && window.mltCache['db_v2_tickets']) {
        let merged = [...safeTickets, ...window.mltCache['db_v2_tickets']];
        safeTickets = Array.from(new Map(merged.map(item => [item.id, item])).values());
    }

    // 3. 🟢 FILTER: CURRENT SHIFT VS OLD DATA
    let curCash = 0, curUpi = 0, curTotal = 0;
    let oldTotal = 0;
    let oldTicketCount = 0;

    const dToday = new Date();
    const dDay = dToday.getDate().toString();
    const dMonth = (dToday.getMonth() + 1).toString();
    const dYear = dToday.getFullYear().toString();

    safeTickets.forEach(t => {
        const tDate = String(t.date || '');
        const dateMatch = tDate.includes(dYear) && (tDate.includes(dDay) || tDate.includes('0'+dDay)) && (tDate.includes(dMonth) || tDate.includes('0'+dMonth));
        
        const cleanMyBus = String(busNum).replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
        const cleanTktBus = String(t.busNum || '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
        const busMatch = cleanTktBus.includes(cleanMyBus) || cleanMyBus.includes(cleanTktBus);

        if (busMatch && dateMatch && t.status !== 'Cancelled') {
            const f = parseFloat(t.fare) || 0;
            const issuedAt = parseInt(t.issuedAt) || 0;

            if (issuedAt >= sessionStart) {

                curTotal += f;
                const pMethod = String(t.payment || '').toUpperCase();
                if(pMethod === 'QR' || pMethod === 'ONLINE' || pMethod === 'UPI' || pMethod === 'GPAY') {
                    curUpi += f;
                } else {
                    curCash += f; 
                }
            } else {

                oldTotal += f;
                oldTicketCount++;
            }
        }
    });

    // 4. 🟢 RENDER UI
    if(document.getElementById('end-duty-modal')) document.getElementById('end-duty-modal').remove();

    const modal = document.createElement('div');
    modal.id = "end-duty-modal";
    modal.style = "position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(15, 23, 42, 0.9); backdrop-filter:blur(10px); z-index:20000; display:flex; align-items:center; justify-content:center; padding:20px; overflow-y:auto;";
    
    modal.innerHTML = `
        <div class="card" style="width:100%; max-width:380px; text-align:center; padding:25px; border-radius:24px; box-shadow:0 25px 50px -12px rgba(0,0,0,0.5); background: white; margin: auto;">
            <div style="width:50px; height:50px; background:#fee2e2; color:#ef4444; border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:24px; margin: 0 auto 15px auto;">
                <i class="fa-solid fa-flag-checkered"></i>
            </div>
            <h2 style="margin:0; color:#0f172a; font-size:20px;">Closing Trip Summary</h2>
            <p style="margin:5px 0 20px 0; color:#64748b; font-size:13px; font-weight:bold;">Bus ${busNum} • ${todayStr}</p>
            
            <div style="background:#f0fdf4; border-radius:16px; padding:15px; margin-bottom:15px; border:1px solid #bbf7d0; text-align:left;">
                <p style="margin:0 0 10px 0; font-size:10px; font-weight:900; color:#166534; letter-spacing:1px;">ACTIVE SHIFT COLLECTION</p>
                <div style="display:flex; justify-content:space-between; margin-bottom:8px; font-size:14px; color:#334155; font-weight:bold;">
                    <span>💵 Cash:</span> <span style="color:#0f172a;">₹${curCash}</span>
                </div>
                <div style="display:flex; justify-content:space-between; margin-bottom:8px; font-size:14px; color:#334155; font-weight:bold;">
                    <span>📱 UPI:</span> <span style="color:#0f172a;">₹${curUpi}</span>
                </div>
                <hr style="border:none; border-top:1px dashed #86efac; margin:10px 0;">
                <div style="display:flex; justify-content:space-between; font-size:18px; color:#0f172a; font-weight:900;">
                    <span>SHIFT TOTAL:</span> <span style="color:#10b981;">₹${curTotal}</span>
                </div>
            </div>

            <div style="background:#f8fafc; border-radius:12px; padding:12px; margin-bottom:25px; border:1px solid #e2e8f0; text-align:left;">
                <div style="display:flex; justify-content:space-between; align-items:center; cursor:pointer;" onclick="let h = document.getElementById('end-old-data'); h.style.display = h.style.display === 'none' ? 'block' : 'none';">
                    <span style="font-size:11px; font-weight:bold; color:#64748b;"><i class="fa-solid fa-clock-rotate-left"></i> Previous Shifts Today</span>
                    <span style="font-size:13px; font-weight:900; color:#475569;">₹${oldTotal}</span>
                </div>
                <div id="end-old-data" style="display:none; margin-top:10px; font-size:11px; color:#94a3b8; border-top:1px solid #e2e8f0; padding-top:8px;">
                    This includes ${oldTicketCount} tickets issued before you clicked "Start Duty" for this session.
                </div>
            </div>
            
            <button onclick="confirmEndDuty('${dutyKey}', '${busNum}')" style="width:100%; padding:16px; margin-bottom:12px; border-radius:12px; border:none; background:#ef4444; color:white; font-weight:900; font-size:15px; cursor:pointer; box-shadow:0 10px 15px -3px rgba(239,68,68,0.3);">
                <i class="fa-solid fa-power-off"></i> LOGOUT & END TRIP
            </button>
            <button onclick="document.getElementById('end-duty-modal').remove()" style="width:100%; padding:12px; border-radius:12px; border:none; background:#f1f5f9; color:#475569; font-weight:bold; cursor:pointer;">Cancel</button>
        </div>
    `;
    document.body.appendChild(modal);
}



function confirmEndDuty(dutyKey, busNum) {
    // 1. Mark duty as ended
    localStorage.setItem(dutyKey, 'ended');
    

    localStorage.removeItem(dutyKey + '_start');
    

    const buses = getDB('db_v2_buses');
    const idx = buses.findIndex(b => b.num === busNum);
    if(idx > -1) {
        buses[idx].status = 'Idle';
        setDB('db_v2_buses', buses,true);
    }

    document.getElementById('end-duty-modal').remove();
    

    logout();
}


// ==========================================
// INSPECTOR TRIP SHEET (Premium Private UI)
// ==========================================
async function showInspectorReport(busNum) {
    // 1. Get Session Data
    const today = new Date();
    const todayStr = today.toLocaleDateString();
    

    const conductorId = (window.currentUser && window.currentUser.conductorId) ? window.currentUser.conductorId : 'unknown';
    const dutyKey = 'duty_' + conductorId + '_' + today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
    

    const sessionStart = parseInt(localStorage.getItem(dutyKey + '_start')) || 0;

    // 2. Load and Merge Tickets
    let tickets = (typeof getDB === 'function' ? getDB('db_v2_tickets') : []) || [];
    if (window.mltCache && window.mltCache['db_v2_tickets']) {
        let merged = [...tickets, ...window.mltCache['db_v2_tickets']];
        tickets = Array.from(new Map(merged.map(item => [item.id, item])).values());
    }

    // 3. Filter Tickets
    const currentShiftTkts = [];
    const oldShiftTkts = [];

    tickets.forEach(t => {
        if (!t) return;
        const tDate = String(t.date || '');
        const dateMatch = tDate.includes(today.getFullYear()); 
        
        const cleanBusInput = String(busNum || '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
        const cleanTktBus = String(t.busNum || '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
        const busMatch = cleanTktBus.includes(cleanBusInput) || cleanBusInput.includes(cleanTktBus);
        
        if(busMatch && dateMatch && t.status !== 'Cancelled') {

            const tIssuedAt = parseInt(t.issuedAt) || 0;
            if(tIssuedAt >= sessionStart) {
                currentShiftTkts.push(t);
            } else {
                oldShiftTkts.push(t);
            }
        }
    });

    let curRev = currentShiftTkts.reduce((sum, t) => sum + parseFloat(t.fare || 0), 0);
    let curPax = currentShiftTkts.reduce((sum, t) => sum + parseInt(t.totalPax || 1), 0);

    if (document.getElementById('inspector-modal')) document.getElementById('inspector-modal').remove();
    const modal = document.createElement('div');
    modal.id = "inspector-modal";
    modal.style = "position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(15, 23, 42, 0.9); backdrop-filter:blur(8px); z-index:20000; overflow-y:auto; padding:20px; display:flex; justify-content:center; align-items:flex-start;";
    
    modal.innerHTML = `
        <div class="card" style="background: white; width: 100%; max-width: 500px; border-radius: 24px; box-shadow: 0 25px 50px rgba(0,0,0,0.5); overflow: hidden; margin-bottom:50px; font-family: sans-serif;">
            <div style="background: #0f172a; padding: 25px; color: white; text-align:center;">
                <h2 style="margin: 0; font-size: 20px; letter-spacing:1px;">TRIP INSPECTION SHEET</h2>
                <p style="margin: 5px 0 0 0; color: #94a3b8; font-size: 12px; font-weight:bold;">BUS: ${busNum} • DATE: ${todayStr}</p>
            </div>

            <div style="padding: 20px; display: grid; grid-template-columns: 1fr 1fr; gap: 15px;">
                <div style="background:#f0fdf4; border: 1px solid #bbf7d0; padding: 15px; border-radius: 16px; text-align:center;">
                    <p style="margin:0; font-size:10px; color:#166534; font-weight:800;">TOTAL PAX</p>
                    <h3 style="margin:5px 0 0 0; font-size:24px; color:#15803d; font-weight:900;">${curPax}</h3>
                </div>
                <div style="background:#eff6ff; border: 1px solid #bfdbfe; padding: 15px; border-radius: 16px; text-align:center;">
                    <p style="margin:0; font-size:10px; color:#1e40af; font-weight:800;">COLLECTION</p>
                    <h3 style="margin:5px 0 0 0; font-size:24px; color:#1d4ed8; font-weight:900;">₹${curRev}</h3>
                </div>
            </div>

            <div style="padding: 0 20px 20px 20px;">
                <h4 style="margin: 0 0 10px 0; font-size: 13px; color:#475569; text-transform: uppercase; letter-spacing:0.5px;">Current Shift Tickets</h4>
                <div style="border: 1px solid #e2e8f0; border-radius: 12px; max-height: 300px; overflow-y:auto; margin-bottom: 15px;">
                    <table style="width:100%; border-collapse:collapse; font-size:11px;">
                        <thead style="background:#f8fafc; position:sticky; top:0; border-bottom:1px solid #e2e8f0;">
                            <tr style="text-align:left; color:#64748b;">
                                <th style="padding:10px;">TKT NO / TYPE</th>
                                <th style="padding:10px;">JOURNEY</th>
                                <th style="padding:10px; text-align:right;">FARE</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${currentShiftTkts.map(t => {
                                let tType = String(t.category || 'Normal');
                                let typeColor = tType === 'Student' ? '#ef4444' : (tType === 'Regular' ? '#3b82f6' : '#64748b');
                                let typeBg = tType === 'Student' ? '#fee2e2' : (tType === 'Regular' ? '#dbeafe' : '#f1f5f9');

                                return `<tr style="border-bottom:1px solid #f1f5f9;">
                                    <td style="padding:10px;">
                                        <b style="color:#0f172a; font-family:monospace; font-size:12px;">${t.id || 'N/A'}</b><br>
                                        <span style="display:inline-block; margin-top:4px; padding:2px 6px; border-radius:4px; background:${typeBg}; color:${typeColor}; font-weight:900; font-size:9px;">${tType.toUpperCase()}</span>
                                    </td>
                                    <td style="padding:10px; color:#475569;">
                                        <b>${String(t.from || 'Start').substring(0,10)}</b><br>➔ ${String(t.to || 'End').substring(0,10)}
                                    </td>
                                    <td style="padding:10px; text-align:right; font-weight:900; color:#10b981; font-size:14px;">₹${t.fare || 0}</td>
                                </tr>`;
                            }).join('') || '<tr><td colspan="3" style="padding:30px; text-align:center; color:#94a3b8;">No active tickets for this shift.</td></tr>'}
                        </tbody>
                    </table>
                </div>

                <div style="background: #f8fafc; border-radius: 12px; border: 1px dashed #cbd5e1; padding: 10px;">
                    <button onclick="let h = document.getElementById('ins-history'); h.style.display = h.style.display === 'none' ? 'block' : 'none';" style="width:100%; background:none; border:none; color:#3b82f6; font-weight:bold; font-size:12px; cursor:pointer;">
                        <i class="fa-solid fa-clock-rotate-left"></i> VIEW PREVIOUS SHIFT HISTORY (${oldShiftTkts.length})
                    </button>
                    <div id="ins-history" style="display:none; margin-top: 10px; border-top: 1px solid #e2e8f0; padding-top:10px;">
                        <table style="width:100%; border-collapse:collapse; font-size:10px; color:#64748b;">
                            ${oldShiftTkts.map(t => `
                                <tr style="border-bottom:1px dotted #e2e8f0;">
                                    <td style="padding:5px;"><b>${t.id || ''}</b><br>${t.category || 'Normal'}</td>
                                    <td>${t.time}</td>
                                    <td style="text-align:right; font-weight:bold;">₹${t.fare}</td>
                                </tr>`).join('')}
                        </table>
                    </div>
                </div>
            </div>

            <div style="padding: 20px; display:flex; gap:10px; background:#f8fafc; border-top:1px solid #e2e8f0;">
                <button onclick="window.print()" style="flex:1; padding:14px; border-radius:12px; border:1px solid #cbd5e1; background:white; font-weight:900; font-size:13px; cursor:pointer;">🖨️ PRINT SHEET</button>
                <button onclick="document.getElementById('inspector-modal').remove()" style="flex:1; padding:14px; border-radius:12px; border:none; background:#0f172a; color:white; font-weight:900; font-size:13px; cursor:pointer;">CLOSE</button>
            </div>
        </div>
    `;
    document.body.appendChild(modal);
}
// ADVANCE BUS GPS
function manualAdvanceBus(busNum) {
    const buses = getDB('db_v2_buses');
    const routes = getDB('db_v2_routes');
    const busIdx = buses.findIndex(b => b.num === busNum);

    if(busIdx > -1) {
        let bus = buses[busIdx];
        let routeObj = routes.find(r => r.name === bus.assignedRoutes[bus.activeRouteIndex || 0].route);

        if (bus.currentStopIndex < routeObj.stops.length - 1) {
            bus.currentStopIndex += 1;
            setDB('db_v2_buses', buses,true);
            cNav(); // Refresh instantly
        }
    }
}
// =========================================
// 🚌 PASSENGER: ULTIMATE TRACKER (With Real Delay Status)
// ==========================================

function viewTracking() {
    const busNum = document.getElementById('track-bnum').value.trim();
    const buses = getDB('db_v2_buses');
    const routes = getDB('db_v2_routes');
    const resultDiv = document.getElementById('tracking-result');
    
    if(!busNum) return alert("Please enter a bus number.");
    
    const bus = buses.find(b => b.num === busNum);

    if(!bus || !bus.assignedRoutes || bus.assignedRoutes.length === 0) {
        resultDiv.removeAttribute('data-active-bus'); 
        return resultDiv.innerHTML = `<div class="card"><p class="text-danger" style="text-align:center; font-weight:bold;">Bus ${busNum} is not currently active.</p></div>`;
    }

    let activeIdx = bus.activeRouteIndex || 0;
    if (activeIdx >= bus.assignedRoutes.length) activeIdx = 0;
    
    const activeRoutine = bus.assignedRoutes[activeIdx];
    const routeObj = routes.find(r => r.name === activeRoutine.route);
    const currentIndex = bus.currentStopIndex || 0;

    if(!routeObj || !routeObj.coords) {
        resultDiv.removeAttribute('data-active-bus'); 
        return resultDiv.innerHTML = `<div class="card"><p style="text-align:center; color:#ef4444; font-weight:bold;">Route Error: Admin did not save map coordinates for this route.</p></div>`;
    }

    let currentRenderedBus = resultDiv.getAttribute('data-active-bus');
    let isNewSearch = (currentRenderedBus !== bus.num);


    let distLeft = "0";
    let estArrival = "--:--";
    
    if (routeObj.dist && routeObj.coords.length > 1) {
        let kmPerStop = routeObj.dist / (routeObj.coords.length - 1);
        let stopsLeft = (routeObj.coords.length - 1) - currentIndex;
        distLeft = (stopsLeft * kmPerStop).toFixed(1);
    }
    
    if (bus.stopTimes && bus.stopTimes[routeObj.coords.length - 1]) {
        estArrival = bus.stopTimes[routeObj.coords.length - 1];
    } else {
        estArrival = "TBA";
    }


    let statusText = bus.rideStatus || "On Time";
    let statusColor = (statusText === "On Time") ? "#10b981" : "#ef4444"; 
    let statusEmoji = (statusText === "On Time") ? "🟢" : "🔴";


    if (isNewSearch) {
        if (window.liveMap) {
            window.liveMap.remove(); 
            window.liveMap = null;
        }
        
        resultDiv.setAttribute('data-active-bus', bus.num);

        resultDiv.innerHTML = `
            <style>
                @keyframes flowRoad { 0% { stroke-dashoffset: 40; } 100% { stroke-dashoffset: 0; } }
                .flowing-road { animation: flowRoad 1s linear infinite; }
            </style>
            <div style="background: white; border-radius: 24px; box-shadow: 0 15px 40px rgba(0,0,0,0.12); overflow: hidden; border: 1px solid #e2e8f0; margin-top: 15px;">
                <div id="track-header" style="padding: 20px; display: flex; justify-content: space-between; align-items: center; background: white;"></div>
                <div id="bus-map" style="height: 320px; width: 100%; position: relative; z-index: 1; background: #e5e7eb; border-top: 1px solid #e2e8f0; border-bottom: 1px solid #e2e8f0;">
                    <p style="text-align:center; padding-top: 140px; color: #64748b; font-weight: 900;"><i class="fa-solid fa-spinner fa-spin"></i> Loading Map Engine...</p>
                </div>
                <div id="track-stats-grid" style="padding: 20px; background: #f8fafc; border-bottom: 1px solid #e2e8f0;"></div>
                <div id="track-timeline" style="padding: 30px 20px; background: white;"></div>
                <div style="padding: 0 20px 25px 20px; background: white;">
                    <button id="sync-btn" onclick="if(typeof forceSyncGPS === 'function') forceSyncGPS(); else viewTracking();" style="width: 100%; padding: 18px; background: #1e3a8a; color: white; border: none; border-radius: 16px; font-size: 16px; font-weight: 900; box-shadow: 0 10px 20px rgba(30,58,138,0.3); display: flex; justify-content: center; align-items: center; gap: 10px; cursor: pointer;">
                        <i class="fa-solid fa-rotate"></i> Sync GPS Location
                    </button>
                </div>
            </div>
        `;
    }

    // 🔄 UPDATE THE DATA EVERY TIME
    let headerEl = document.getElementById('track-header');
    if (headerEl) {
        headerEl.innerHTML = `
            <div>
                <h2 style="margin: 0; font-size: 22px; color: #0f172a; font-weight: 900;">Bus ${bus.num}</h2>
                <p style="margin: 4px 0 0 0; font-size: 13px; color: #64748b; font-weight: 700;">${routeObj.name}</p>
            </div>
            <div style="background: #dc2626; color: white; padding: 6px 14px; border-radius: 20px; font-size: 12px; font-weight: 900; display: flex; align-items: center; gap: 6px; box-shadow: 0 4px 12px rgba(220,38,38,0.3);">
                <span style="width: 8px; height: 8px; background: white; border-radius: 50%; animation: blink 1.5s infinite;"></span> LIVE
            </div>
        `;
    }

    let statsEl = document.getElementById('track-stats-grid');
    if (statsEl) {
        statsEl.innerHTML = `
            <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px;">
                <div style="text-align: center; border-right: 1px solid #e2e8f0;">
                    <div style="font-size: 20px; margin-bottom: 4px;">🛣️</div>
                    <div style="font-size: 9px; color: #64748b; font-weight: 800; text-transform: uppercase;">Dist. Left</div>
                    <div style="font-size: 14px; color: #0f172a; font-weight: 900;">${distLeft}km</div>
                </div>
                <div style="text-align: center; border-right: 1px solid #e2e8f0;">
                    <div style="font-size: 20px; margin-bottom: 4px;">⏳</div>
                    <div style="font-size: 9px; color: #64748b; font-weight: 800; text-transform: uppercase;">Arrival</div>
                    <div style="font-size: 14px; color: #0f172a; font-weight: 900;">${estArrival}</div>
                </div>
                <div style="text-align: center; border-right: 1px solid #e2e8f0;">
                    <div style="font-size: 20px; margin-bottom: 4px;">⚡</div>
                    <div style="font-size: 9px; color: #64748b; font-weight: 800; text-transform: uppercase;">Speed</div>
                    <div style="font-size: 14px; color: #0f172a; font-weight: 900;">52<span style="font-size:10px;">km/h</span></div>
                </div>
                <div style="text-align: center;">
                    <div style="font-size: 20px; margin-bottom: 4px;">${statusEmoji}</div>
                    <div style="font-size: 9px; color: #64748b; font-weight: 800; text-transform: uppercase;">Status</div>
                    <div style="font-size: 14px; color: ${statusColor}; font-weight: 900; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${statusText}">${statusText}</div>
                </div>
            </div>
        `;
    }

    let progressPercent = routeObj.coords.length > 1 ? (currentIndex / (routeObj.coords.length - 1)) * 100 : 0;
    let stopsHtml = '';
    
    routeObj.coords.forEach((c, index) => {
        let isPassed = index < currentIndex;
        let isCurrent = index === currentIndex;
        let time = (bus.stopTimes && bus.stopTimes[index]) ? bus.stopTimes[index] : '--:--';
        
        stopsHtml += `
            <div style="display:flex; align-items:flex-start; gap:20px; margin-bottom:40px; position:relative; z-index:2;">
                <div style="width:36px; height:36px; background:${isPassed ? '#10b981' : (isCurrent ? '#3b82f6' : 'white')}; border:5px solid ${isPassed ? '#dcfce7' : (isCurrent ? '#dbeafe' : '#f1f5f9')}; border-radius:50%; display:flex; align-items:center; justify-content:center; color:white; font-size:${isPassed?'16px':'18px'}; box-shadow:0 4px 10px rgba(0,0,0,0.15); flex-shrink:0;">
                    ${isPassed ? '✓' : (isCurrent ? '🚍' : '')}
                </div>
                <div style="flex:1; display:flex; justify-content:space-between; margin-top:2px;">
                    <div>
                        <div style="font-weight:900; font-size:18px; color:${isPassed ? '#94a3b8' : '#0f172a'}; letter-spacing:-0.5px;">${c.name} ${isCurrent ? '<span style="background:#ef4444; color:white; padding:3px 8px; border-radius:6px; font-size:11px; margin-left:6px; vertical-align:middle; box-shadow:0 2px 4px rgba(239,68,68,0.4);">LIVE</span>' : ''}</div>
                        <div style="font-size:13px; color:${isPassed ? '#10b981' : '#64748b'}; font-weight:bold; margin-top:4px;">${isPassed ? 'Arrived & Departed' : (isCurrent ? 'Arrived Here' : 'Estimated Arrival')}</div>
                    </div>
                    <div style="font-weight:900; color:#1e293b; font-size:16px; background:#f8fafc; padding:6px 12px; border-radius:10px; border:1px solid #e2e8f0; height: fit-content; box-shadow: inset 0 2px 4px rgba(0,0,0,0.02);">
                        ${time}
                    </div>
                </div>
            </div>`;
    });

    let timelineEl = document.getElementById('track-timeline');
    if (timelineEl) {
        timelineEl.innerHTML = `
            <div style="position:relative; padding-top:5px;">
                <div style="position:absolute; left:15px; top:15px; bottom:35px; width:6px; background:#e2e8f0; border-radius:4px;"></div>
                <div style="position:absolute; left:15px; top:15px; height:calc(${progressPercent}% - 20px); width:6px; background:linear-gradient(to bottom, #10b981, #3b82f6); box-shadow: 0 0 12px rgba(59,130,246,0.5); transition: height 1s ease-in-out; border-radius:4px;"></div>
                ${stopsHtml}
            </div>`;
    }

    if (isNewSearch) {
        setTimeout(() => {
            let container = document.getElementById('bus-map');
            if(!container) return;
            try {

let startLat = 12.5561; 
let startLng = 75.3932;


if (routeObj.coords && routeObj.coords.length > 0 && routeObj.coords[0]) {
    startLat = routeObj.coords[0].lat || startLat;
    startLng = routeObj.coords[0].lng || startLng;
}


window.liveMap = L.map('bus-map', { zoomControl: false }).setView([startLat, startLng], 12);

                L.tileLayer('https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}', { maxZoom: 19 }).addTo(window.liveMap);

                window.routeLayer = L.layerGroup().addTo(window.liveMap);
                window.markerLayer = L.layerGroup().addTo(window.liveMap);

                let pathCoords = (routeObj.geometry && routeObj.geometry.length > 1) 
                    ? routeObj.geometry 
                    : routeObj.coords.map(c => [c.lat, c.lng]);

                L.polyline(pathCoords, { color: '#0ea5e9', weight: 8, opacity: 0.7, lineCap: 'round', lineJoin: 'round' }).addTo(window.routeLayer);
                L.polyline(pathCoords, { color: '#ffffff', weight: 3, dashArray: '10, 15', opacity: 0.9 }).addTo(window.routeLayer);
                
                if (routeObj.geometry && routeObj.geometry.length > 1) {
                     let geometryProgressIndex = Math.floor((currentIndex / (routeObj.coords.length - 1)) * routeObj.geometry.length);
                     let progressPath = routeObj.geometry.slice(0, geometryProgressIndex + 1);
                     L.polyline(progressPath, { color: '#3b82f6', weight: 8, opacity: 1, lineCap: 'round', lineJoin: 'round', className: 'flowing-road' }).addTo(window.routeLayer);
                } else {
                     let progressPath = pathCoords.slice(0, currentIndex + 1);
                     L.polyline(progressPath, { color: '#3b82f6', weight: 8, opacity: 1, lineCap: 'round', lineJoin: 'round', className: 'flowing-road' }).addTo(window.routeLayer);
                }
                
                window.liveMap.fitBounds(L.polyline(pathCoords).getBounds(), { padding: [40, 40] });

                if(typeof drawLiveMarkers === 'function') drawLiveMarkers(currentIndex, bus, routeObj.coords);

            } catch(err) { console.error(err); }
        }, 300);
    } else {
        if(typeof drawLiveMarkers === 'function') drawLiveMarkers(currentIndex, bus, routeObj.coords);
    }
}



// =========================================
// 📍 SUB-FUNCTION: DRAW EXACT MAP PINS
// =========================================
window.drawLiveMarkers = function(currentIndex, busObj, exactCoords) {
    if (!window.markerLayer) return;
    window.markerLayer.clearLayers(); 

    let validCoords = (exactCoords && exactCoords.length > 0) ? exactCoords : window.routeCoordsData;
    if (!validCoords || validCoords.length === 0) return;

    let totalStops = validCoords.length;

    // 1. Draw the Compact Stop Pins
    validCoords.forEach((c, index) => {
        let isFirst = (index === 0);
        let isLast = (index === totalStops - 1);
        let isPassed = index < currentIndex;
        let isCurrent = index === currentIndex;
        
        let displayName = c.name || c.stopName || "Stop";
        let htmlContent = '';

        if (isFirst) {
            // 🟢 SMALL START PIN
            htmlContent = `
                <div style="position:relative; top:-35px; left:-14px; display:flex; flex-direction:column; align-items:center; z-index:100;">
                    <div style="background: linear-gradient(135deg, #3b82f6, #1d4ed8); width:28px; height:28px; border-radius:50% 50% 50% 0; transform: rotate(-45deg); display:flex; align-items:center; justify-content:center; border:2px solid white; box-shadow: 0 4px 8px rgba(0,0,0,0.4);">
                        <span style="transform: rotate(45deg); font-size:12px;">🚩</span>
                    </div>
                    <div style="background: rgba(255,255,255,0.95); padding: 2px 6px; border-radius: 6px; font-weight:900; font-size:10px; color:#1e3a8a; white-space:nowrap; border: 1px solid #3b82f6; margin-top:4px; box-shadow: 0 2px 5px rgba(0,0,0,0.2);">
                        START: ${displayName}
                    </div>
                </div>`;
        } 
        else if (isLast) {
            // 🔴 SMALL END PIN
            htmlContent = `
                <div style="position:relative; top:-35px; left:-14px; display:flex; flex-direction:column; align-items:center; z-index:100;">
                    <div style="background: linear-gradient(135deg, #ef4444, #b91c1c); width:28px; height:28px; border-radius:50% 50% 50% 0; transform: rotate(-45deg); display:flex; align-items:center; justify-content:center; border:2px solid white; box-shadow: 0 4px 8px rgba(0,0,0,0.4);">
                        <span style="transform: rotate(45deg); font-size:12px;">🏁</span>
                    </div>
                    <div style="background: rgba(255,255,255,0.95); padding: 2px 6px; border-radius: 6px; font-weight:900; font-size:10px; color:#991b1b; white-space:nowrap; border: 1px solid #ef4444; margin-top:4px; box-shadow: 0 2px 5px rgba(0,0,0,0.2);">
                        DEST: ${displayName}
                    </div>
                </div>`;
        } 
        else if (isPassed) {
            // ✓ SMALL PASSED STOPS
            htmlContent = `
                <div style="position:relative; top:-25px; left:-8px; display:flex; flex-direction:column; align-items:center; opacity: 0.85;">
                    <div style="background:#10b981; color:white; width:16px; height:16px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:8px; border:2px solid white; box-shadow:0 2px 4px rgba(0,0,0,0.3);">✓</div>
                    <div style="width:2px; height:6px; background:white; margin-top:-1px;"></div>
                    <div style="background: rgba(255,255,255,0.95); padding: 2px 4px; border-radius: 4px; font-weight:900; font-size:9px; color:#0f172a; white-space:nowrap; border: 1px solid #cbd5e1; margin-top:2px;">${displayName}</div>
                </div>`;
        } 
        else if (!isCurrent) {
            // 🔵 SMALL UPCOMING STOPS
            htmlContent = `
                <div style="position:relative; top:-6px; left:-6px; display:flex; flex-direction:column; align-items:center;">
                    <div style="width:12px; height:12px; background:white; border:3px solid #3b82f6; border-radius:50%; box-shadow: 0 0 8px rgba(59,130,246,0.6);"></div>
                    <div style="background: rgba(255,255,255,0.95); padding: 2px 4px; border-radius: 4px; font-weight:900; font-size:9px; color:#475569; white-space:nowrap; border: 1px solid #cbd5e1; margin-top:3px; box-shadow: 0 1px 3px rgba(0,0,0,0.2);">
                        ${displayName}
                    </div>
                </div>`;
        }

        if (htmlContent) {
            let zIndex = (isFirst || isLast) ? 500 : (isPassed ? 100 : 200);
            let customIcon = L.divIcon({ className: 'custom-icon', html: htmlContent, iconSize: [0, 0] });
            L.marker([c.lat, c.lng], { icon: customIcon, zIndexOffset: zIndex }).addTo(window.markerLayer);
        }
    });

    // 2. 🚌 DRAW COMPACT LIVE MOVING BUS PIN
    let currentStop = validCoords[currentIndex];
    let busLat = busObj && busObj.liveLat ? busObj.liveLat : (currentStop ? currentStop.lat : null);
    let busLng = busObj && busObj.liveLng ? busObj.liveLng : (currentStop ? currentStop.lng : null);
    let currentDisplayName = currentStop ? (currentStop.name || currentStop.stopName) : 'Transit';

    if (busLat && busLng) {
        let busHtml = `
            <div style="position:relative; top:-35px; left:-25px; display:flex; align-items:flex-end; gap:6px; z-index:2000;">
                
                <div style="display:flex; flex-direction:column; align-items:center;">
                    <div style="font-size:28px; filter: drop-shadow(0 4px 6px rgba(0,0,0,0.4)); animation: floatBounce 1.5s infinite ease-in-out;">🚍</div>
                    <div style="width: 18px; height: 4px; background: rgba(0,0,0,0.4); border-radius: 50%; filter: blur(1.5px); margin-top: 2px;"></div>
                </div>

                <div style="margin-bottom:8px; display:flex; flex-direction:column; align-items:flex-start;">
                    <div style="background:white; padding:2px 6px; border-radius:6px; font-weight:900; font-size:11px; color:#0f172a; box-shadow:0 4px 8px rgba(0,0,0,0.2); white-space:nowrap; border: 1px solid #3b82f6;">
                        📍 ${currentDisplayName}
                    </div>
                    <div style="background: linear-gradient(135deg, #ef4444, #b91c1c); color:white; padding:2px 6px; border-radius:4px; font-weight:900; font-size:9px; margin-top:3px; display:flex; align-items:center; gap:4px; box-shadow:0 3px 6px rgba(239,68,68,0.4); letter-spacing:0.5px; border: 1px solid #fca5a5;">
                        <span style="display:inline-block; width:5px; height:5px; background:white; border-radius:50%; animation: blink 1s infinite;"></span> LIVE
                    </div>
                </div>

            </div>`;
            
        let busIcon = L.divIcon({ className: 'custom-icon', html: busHtml, iconSize: [0, 0] });
        L.marker([busLat, busLng], { icon: busIcon, zIndexOffset: 2000 }).addTo(window.markerLayer);
    }
};




// ===========================================
// 📡 SUB-FUNCTION 2: PASSENGER GPS & RADAR
// ===========================================
function showPassengerLocation() {
    if (navigator.geolocation && window.liveMap) {
        navigator.geolocation.getCurrentPosition(function(position) {
            window.passengerLat = position.coords.latitude;
            window.passengerLng = position.coords.longitude;

            if (window.userMarker) window.liveMap.removeLayer(window.userMarker);

            const userHtml = `<div style="width:16px;height:16px;background:#3b82f6;border:3px solid white;border-radius:50%;box-shadow:0 0 10px rgba(59,130,246,0.8);position:relative;top:-8px;left:-8px;"></div>`;
            const userIcon = L.divIcon({ className: 'custom-user-icon', html: userHtml, iconSize: [0, 0] });
            
            window.userMarker = L.marker([window.passengerLat, window.passengerLng], { icon: userIcon, zIndexOffset: 2000 }).addTo(window.liveMap);
            window.userMarker.bindPopup('<b>📍 You Are Here</b>');
            
            updateDistanceDisplay();
        }, function(err) {
            console.log("GPS denied.");
        }, { enableHighAccuracy: true });
    }
}

function updateDistanceDisplay() {
    const distEl = document.getElementById('distance-display');
    if(!distEl) return;
    
    if(!window.passengerLat || !window.currentBusLat) {
        distEl.innerHTML = `<div style="padding:10px; background:#f1f5f9; border-radius:8px; font-size:12px; font-weight:bold; color:#64748b; text-align:center; margin-top:15px;">📡 Locating your phone...</div>`;
        return;
    }
    
    
    const R = 6371; 
    const dLat = (window.currentBusLat - window.passengerLat) * Math.PI / 180;
    const dLon = (window.currentBusLng - window.passengerLng) * Math.PI / 180;
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) + Math.cos(window.passengerLat * Math.PI / 180) * Math.cos(window.currentBusLat * Math.PI / 180) * Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    const distKm = (R * c).toFixed(1); 
    
    distEl.innerHTML = `
        <div style="background: #10b981; color: white; padding: 15px; border-radius: 12px; margin-top: 15px; display: flex; align-items: center; gap: 15px; box-shadow: 0 4px 10px rgba(16,185,129,0.3);">
            <div style="font-size: 24px;">📍</div>
            <div>
                <div style="font-size: 11px; font-weight: 900; text-transform: uppercase;">Live Distance Radar</div>
                <div style="font-size: 16px; font-weight: 900;">Bus is <span style="font-size:22px; color:#a7f3d0;">${distKm}</span> km away</div>
            </div>
        </div>
    `;
}

// ============================================================================
// 🔄 SUB-FUNCTION 3: SYNC BUTTON ANIMATION
// ============================================================================
function forceSyncGPS() {
    const btn = document.getElementById('sync-btn');
    if (btn) {
        btn.innerHTML = 'Fetching Satellites...';
        btn.style.opacity = '0.7';
    }
    
    viewTracking(); 
    
    setTimeout(() => {
        const updatedBtn = document.getElementById('sync-btn');
        if (updatedBtn) {
            updatedBtn.innerHTML = '✅ Synced Successfully';
            updatedBtn.style.opacity = '1';
            updatedBtn.style.background = '#10b981'; 
            
            // Re-center map slightly
            if (window.liveMap && window.currentBusLat && window.currentBusLng) {
                window.liveMap.setView([window.currentBusLat, window.currentBusLng], 14, { animate: true });
            }
            
            setTimeout(() => {
                if (document.getElementById('sync-btn')) {
                    document.getElementById('sync-btn').innerHTML = '↻ Refresh Live Status';
                    document.getElementById('sync-btn').style.background = ''; 
                }
            }, 2000);
        }
    }, 800); 
}

// ==========================================
// 🔐 UPDATE ADMIN & CONDUCTOR PASSWORDS
// ==========================================
window.saveSecuritySettings = function() {
    const aUser = document.getElementById('sec-admin-user').value.trim();
    const aPass = document.getElementById('sec-admin-pass').value.trim();
    const cPass = document.getElementById('sec-cond-pass').value.trim();

    if (!aUser || !aPass || !cPass) {
        return alert("All fields are required to update security settings!");
    }

    const settings = {
        adminUser: aUser,
        adminPass: aPass,
        conductorPass: cPass
    };


    setDB('db_v2_settings', settings,true);
    

    if (window.mltCache) {
        window.mltCache['db_v2_settings'] = settings;
    }


    if (window.currentUser && window.currentUser.role === 'admin') {
        window.currentUser.id = aUser;
        localStorage.setItem('activeSession', JSON.stringify(window.currentUser));
    }

    alert("Security Settings Updated Successfully! Conductors must use the new password on their next login.");
};

// ==========================================
// 🚨 CONDUCTOR: REPORT & CLEAR DELAYS
// ==========================================

window.reportBusDelay = function() {

    let activeUser = window.currentUser || JSON.parse(localStorage.getItem('activeSession'));
    if (!activeUser || !activeUser.conductorId) return alert("Auth Error: Please log out and log in again.");

    
    let reason = prompt("Enter delay reason (e.g., Heavy Traffic, Breakdown):");
    if(!reason || reason.trim() === '') return;

let buses = getDB('db_v2_buses');

    
    let myBusIdx = buses.findIndex(b => 
        b.conductor && 
        b.conductor.toUpperCase() === activeUser.conductorId.toUpperCase() && 
        b.status === 'Running'
    );
    
    if (myBusIdx > -1) {
        buses[myBusIdx].rideStatus = reason.trim(); 
        

        setDB('db_v2_buses', buses,true);
        
        alert(`⚠️ Alert Sent! Passengers tracking this bus will now see: "${reason}" in Red.`);
        if(typeof cNav === 'function') cNav(); 
    } else {
        alert("❌ Action Denied: You must click '▶ START' on a route before reporting a delay.");
    }
};

window.clearBusDelay = function() {
    let activeUser = window.currentUser || JSON.parse(localStorage.getItem('activeSession'));
    if (!activeUser || !activeUser.conductorId) return;

let buses = getDB('db_v2_buses');
    
    let myBusIdx = buses.findIndex(b => 
        b.conductor && 
        b.conductor.toUpperCase() === activeUser.conductorId.toUpperCase() && 
        b.status === 'Running'
    );
    
    if (myBusIdx > -1) {
        buses[myBusIdx].rideStatus = "On Time"; 
        
setDB('db_v2_buses', buses,true);
        
        alert("✅ Status reset to 'On Time'.");
        if(typeof cNav === 'function') cNav(); // Refresh UI instantly
    }
};

// ==========================================
// 🔄 UNIVERSAL FLOATING SYNC BUTTON (GLOBAL HARD REFRESH)
// ==========================================
window.createFloatingSyncButton = function() {
    if (!window.currentUser) {
        let oldBtn = document.getElementById('magic-sync-btn');
        if (oldBtn) oldBtn.remove();
        return;
    }

    if (document.getElementById('magic-sync-btn')) return;

    const btn = document.createElement('button');
    btn.id = 'magic-sync-btn'; 
    btn.innerHTML = '<i class="fa-solid fa-rotate-right"></i> Sync';
    
    btn.style.cssText = `
        position: fixed; bottom: 20px; right: 20px; background: #10b981; 
        color: white; border: none; padding: 12px 20px; border-radius: 50px; 
        font-weight: 900; font-size: 14px; cursor: pointer; 
        box-shadow: 0 4px 15px rgba(16,185,129,0.4); z-index: 99999; 
        display: flex; align-items: center; gap: 8px; transition: 0.3s;
    `;
    
       btn.onclick = function() {

        let originalText = btn.innerHTML;
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Syncing...';
        

        window.downloadEverything(true).then(() => {

            btn.innerHTML = originalText;
            

            if (currentUser.role === 'admin') {
                aNav(window.currentAppTab || 'dashboard');
            } else if (currentUser.role === 'conductor') {
                cNav(); 
            } else {
                pNav(window.currentAppTab || 'dashboard');
            }
        });
    };

    
    document.body.appendChild(btn);
}

setInterval(window.createFloatingSyncButton, 1000);

// ==========================================
// 🚍 ADD NEW BUS TO FLEET
// ==========================================
function addBus() {
    const bnum = document.getElementById('a-bnum').value.trim().toUpperCase();
    const bcap = parseInt(document.getElementById('a-bcap').value) || 0;
    const bcid = document.getElementById('a-bcid').value.trim().toUpperCase();

    // 1. Validation
    if (!bnum || bcap <= 0) {
        return alert("Bus Number and a valid Capacity are required!");
    }

    // 2. Fetch current fleet
    let buses = getDB('db_v2_buses');
    if (!Array.isArray(buses)) buses = [];

    // 3. Duplicate Checker
    const isDuplicate = buses.some(b => b.num === bnum);
    if (isDuplicate) {
        return alert(`Bus ${bnum} is already registered in the system!`);
    }

    // 4. Create the new Bus Object
    const newBus = {
        num: bnum,
        cap: bcap,
        conductor: bcid || 'Unassigned',
        status: 'Idle',
        assignedRoutes: [], 
        booked: 0
    };

    // 5. Add to list
    buses.push(newBus);

    
    setDB('db_v2_buses', buses, true);

    
    document.getElementById('a-bnum').value = '';
    document.getElementById('a-bcap').value = '';
    document.getElementById('a-bcid').value = '';
    
    alert(`✅ Success: Bus ${bnum} registered to the fleet!`);
    if (typeof aNav === 'function') aNav('bus-route');
}
