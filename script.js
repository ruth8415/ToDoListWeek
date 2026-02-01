// Days of the week
const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'מוצ"ש'];

// Fixed storage prefix
const STORAGE_PREFIX = 'taskapp_';

// Admin password (change this to your desired password)
const ADMIN_PASSWORD = 'admin123';

// State
let currentDay = DAYS[0];
let tasks = {};
let currentUser = null;

// ====== Storage Functions ======

function getUsers() {
    try {
        const data = localStorage.getItem(STORAGE_PREFIX + 'users');
        return data ? JSON.parse(data) : {};
    } catch (e) {
        return {};
    }
}

function saveUsers(users) {
    localStorage.setItem(STORAGE_PREFIX + 'users', JSON.stringify(users));
}

function getSession() {
    return localStorage.getItem(STORAGE_PREFIX + 'session');
}

function setSession(username) {
    currentUser = username;
    localStorage.setItem(STORAGE_PREFIX + 'session', username);
}

function clearSession() {
    currentUser = null;
    localStorage.removeItem(STORAGE_PREFIX + 'session');
}

function getUserTasksKey() {
    return STORAGE_PREFIX + 'tasks_' + currentUser;
}

// ====== Authentication ======

function simpleHash(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        hash = ((hash << 5) - hash) + str.charCodeAt(i);
        hash = hash & hash;
    }
    return hash.toString();
}

// Login or create new user automatically
function loginOrCreate(username, password) {
    const users = getUsers();
    const hash = simpleHash(password);
    
    if (users[username]) {
        // User exists - check password
        if (users[username].passwordHash === hash) {
            return { success: true, message: 'התחברת בהצלחה!' };
        } else {
            return { success: false, message: 'סיסמה שגויה' };
        }
    } else {
        // New user - create account
        users[username] = {
            passwordHash: hash,
            createdAt: new Date().toISOString()
        };
        saveUsers(users);
        return { success: true, message: 'נרשמת בהצלחה!' };
    }
}

// ====== DOM Elements ======

const taskInput = document.getElementById('taskInput');
const addTaskBtn = document.getElementById('addTaskBtn');
const tasksContainer = document.getElementById('tasksContainer');
const progressFill = document.getElementById('progressFill');
const progressText = document.getElementById('progressText');
const clearWeekBtn = document.getElementById('clearWeekBtn');
const currentDateEl = document.getElementById('currentDate');
const tabBtns = document.querySelectorAll('.tab-btn');

// ====== Initialize ======

function init() {
    const savedSession = getSession();
    
    if (savedSession) {
        const users = getUsers();
        if (users[savedSession]) {
            currentUser = savedSession;
            showApp();
        } else {
            clearSession();
            showLogin();
        }
    } else {
        showLogin();
    }
    
    setupAuthListeners();
    setupAdminListeners();
}

function showLogin() {
    document.getElementById('loginOverlay').style.display = 'flex';
    document.getElementById('appContainer').style.display = 'none';
}

function showApp() {
    document.getElementById('loginOverlay').style.display = 'none';
    document.getElementById('appContainer').style.display = 'block';
    document.getElementById('welcomeText').textContent = `שלום, ${currentUser}! 💜`;
    
    loadTasks();
    setCurrentDate();
    selectCurrentDay();
    renderTasks();
    setupEventListeners();
}

// ====== Auth Event Listeners ======

function setupAuthListeners() {
    const loginForm = document.getElementById('loginForm');
    const loginError = document.getElementById('loginError');
    const logoutBtn = document.getElementById('logoutBtn');

    loginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const username = document.getElementById('usernameInput').value.trim();
        const password = document.getElementById('passwordInput').value;
        
        if (!username || !password) {
            loginError.textContent = 'נא למלא שם וסיסמה';
            return;
        }
        
        if (password.length < 4) {
            loginError.textContent = 'סיסמה חייבת להיות לפחות 4 תווים';
            return;
        }

        const result = loginOrCreate(username, password);
        
        if (result.success) {
            setSession(username);
            loginError.style.color = '#4ade80';
            loginError.textContent = result.message;
            document.getElementById('usernameInput').value = '';
            document.getElementById('passwordInput').value = '';
            setTimeout(() => {
                loginError.textContent = '';
                loginError.style.color = '';
                showApp();
            }, 500);
        } else {
            loginError.style.color = '#f87171';
            loginError.textContent = result.message;
        }
    });

    logoutBtn.addEventListener('click', () => {
        clearSession();
        tasks = {};
        showLogin();
    });
}

// ====== Admin Functions ======

function setupAdminListeners() {
    const adminToggleBtn = document.getElementById('adminToggleBtn');
    const adminLogin = document.getElementById('adminLogin');
    const adminLoginBtn = document.getElementById('adminLoginBtn');
    const adminPasswordInput = document.getElementById('adminPasswordInput');
    const adminError = document.getElementById('adminError');
    const adminOverlay = document.getElementById('adminOverlay');
    const adminCloseBtn = document.getElementById('adminCloseBtn');

    if (adminToggleBtn) {
        adminToggleBtn.addEventListener('click', () => {
            if (adminLogin.style.display === 'none') {
                adminLogin.style.display = 'flex';
                adminToggleBtn.textContent = '✖️ בטל';
            } else {
                adminLogin.style.display = 'none';
                adminToggleBtn.textContent = '🔐 כניסת מנהל';
                adminPasswordInput.value = '';
                adminError.textContent = '';
            }
        });
    }

    if (adminLoginBtn) {
        adminLoginBtn.addEventListener('click', () => {
            const password = adminPasswordInput.value;
            if (password === ADMIN_PASSWORD) {
                adminError.textContent = '';
                adminPasswordInput.value = '';
                adminLogin.style.display = 'none';
                adminToggleBtn.textContent = '🔐 כניסת מנהל';
                showAdminPanel();
            } else {
                adminError.textContent = '❌ סיסמה שגויה';
            }
        });

        adminPasswordInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                adminLoginBtn.click();
            }
        });
    }

    if (adminCloseBtn) {
        adminCloseBtn.addEventListener('click', () => {
            adminOverlay.style.display = 'none';
        });
    }

    if (adminOverlay) {
        adminOverlay.addEventListener('click', (e) => {
            if (e.target === adminOverlay) {
                adminOverlay.style.display = 'none';
            }
        });
    }
}

function showAdminPanel() {
    const adminOverlay = document.getElementById('adminOverlay');
    const adminStats = document.getElementById('adminStats');
    const adminUsersList = document.getElementById('adminUsersList');
    
    const users = getUsers();
    const userNames = Object.keys(users);
    
    // Calculate stats
    let totalTasks = 0;
    let completedTasks = 0;
    
    userNames.forEach(username => {
        const userTasksKey = STORAGE_PREFIX + 'tasks_' + username;
        try {
            const userTasks = JSON.parse(localStorage.getItem(userTasksKey) || '{}');
            DAYS.forEach(day => {
                if (userTasks[day]) {
                    totalTasks += userTasks[day].length;
                    completedTasks += userTasks[day].filter(t => t.completed).length;
                }
            });
        } catch (e) {}
    });

    // Render stats
    adminStats.innerHTML = `
        <div class="stat-card">
            <span class="stat-number">${userNames.length}</span>
            <span class="stat-label">משתמשים רשומים</span>
        </div>
        <div class="stat-card">
            <span class="stat-number">${totalTasks}</span>
            <span class="stat-label">סה"כ משימות</span>
        </div>
        <div class="stat-card">
            <span class="stat-number">${completedTasks}</span>
            <span class="stat-label">משימות שהושלמו</span>
        </div>
    `;

    // Render users list
    if (userNames.length === 0) {
        adminUsersList.innerHTML = '<p style="text-align: center; color: #a0a0a0;">אין משתמשים רשומים עדיין</p>';
    } else {
        adminUsersList.innerHTML = userNames.map(username => {
            const userData = users[username];
            const createdDate = new Date(userData.createdAt).toLocaleDateString('he-IL');
            
            // Get user's task count
            let userTaskCount = 0;
            let userCompletedCount = 0;
            const userTasksKey = STORAGE_PREFIX + 'tasks_' + username;
            try {
                const userTasks = JSON.parse(localStorage.getItem(userTasksKey) || '{}');
                DAYS.forEach(day => {
                    if (userTasks[day]) {
                        userTaskCount += userTasks[day].length;
                        userCompletedCount += userTasks[day].filter(t => t.completed).length;
                    }
                });
            } catch (e) {}

            return `
                <div class="admin-user-card">
                    <div class="user-info">
                        <span class="user-name">👤 ${escapeHtml(username)}</span>
                        <span class="user-date">📅 נרשם: ${createdDate}</span>
                    </div>
                    <span class="user-tasks-count">${userCompletedCount}/${userTaskCount} משימות</span>
                </div>
            `;
        }).join('');
    }

    adminOverlay.style.display = 'flex';
}

// ====== Date & Day Functions ======

function setCurrentDate() {
    const now = new Date();
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    currentDateEl.textContent = now.toLocaleDateString('he-IL', options);
}

function selectCurrentDay() {
    const dayIndex = new Date().getDay();
    currentDay = DAYS[dayIndex];
    
    tabBtns.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.day === currentDay);
    });
}

// ====== Task Functions ======

function loadTasks() {
    if (!currentUser) return;
    
    try {
        const saved = localStorage.getItem(getUserTasksKey());
        tasks = saved ? JSON.parse(saved) : {};
    } catch (e) {
        tasks = {};
    }
    
    // Ensure all days exist
    DAYS.forEach(day => {
        if (!tasks[day]) tasks[day] = [];
    });
}

function saveTasks() {
    if (!currentUser) return;
    localStorage.setItem(getUserTasksKey(), JSON.stringify(tasks));
}

function renderTasks() {
    const dayTasks = tasks[currentDay] || [];
    
    if (dayTasks.length === 0) {
        tasksContainer.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">📝</div>
                <p class="empty-state-text">אין משימות ליום ${currentDay}</p>
            </div>
        `;
    } else {
        tasksContainer.innerHTML = dayTasks.map((task, index) => `
            <div class="task-item ${task.completed ? 'completed' : ''}" data-index="${index}">
                <div class="task-checkbox ${task.completed ? 'checked' : ''}" onclick="toggleTask(${index})"></div>
                <span class="task-text">${escapeHtml(task.text)}</span>
                <span class="task-category">${currentDay}</span>
                <button class="delete-btn" onclick="deleteTask(${index})">🗑️</button>
            </div>
        `).join('');
    }
    
    updateProgress();
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function addTask() {
    const text = taskInput.value.trim();
    if (!text) return;
    
    if (!tasks[currentDay]) tasks[currentDay] = [];
    
    tasks[currentDay].push({
        text: text,
        completed: false,
        createdAt: new Date().toISOString()
    });
    
    taskInput.value = '';
    saveTasks();
    renderTasks();
}

function toggleTask(index) {
    if (tasks[currentDay] && tasks[currentDay][index]) {
        tasks[currentDay][index].completed = !tasks[currentDay][index].completed;
        saveTasks();
        renderTasks();
    }
}

function deleteTask(index) {
    if (tasks[currentDay]) {
        tasks[currentDay].splice(index, 1);
        saveTasks();
        renderTasks();
    }
}

function updateProgress() {
    const dayTasks = tasks[currentDay] || [];
    const total = dayTasks.length;
    const completed = dayTasks.filter(t => t.completed).length;
    const percentage = total === 0 ? 0 : Math.round((completed / total) * 100);
    
    progressFill.style.width = `${percentage}%`;
    progressText.textContent = `${percentage}% הושלם (${completed}/${total})`;
}

function clearWeek() {
    if (confirm('האם למחוק את כל המשימות של השבוע?')) {
        DAYS.forEach(day => { tasks[day] = []; });
        saveTasks();
        renderTasks();
    }
}

function switchDay(day) {
    currentDay = day;
    tabBtns.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.day === day);
    });
    renderTasks();
}

// ====== Event Listeners ======

function setupEventListeners() {
    addTaskBtn.addEventListener('click', addTask);
    
    taskInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') addTask();
    });
    
    clearWeekBtn.addEventListener('click', clearWeek);
    
    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => switchDay(btn.dataset.day));
    });
}

// Global functions
window.toggleTask = toggleTask;
window.deleteTask = deleteTask;

// Start app
init();
