/**
 * Validation AI Agent - Enhanced Client - VERSION 3.0
 * 
 * NEW FEATURES IN V3.0:
 * - JWT Authentication with login screen
 * - Token-based credential injection
 * - Progress bar for autonomous workflow
 * - Chat enabled during execution
 * - Form with only 6 fields (no credentials)
 * - Automatic workflow execution (no confirmations)
 * - Enhanced UI/UX with modals and toasts
 * 
 * CHANGES FROM v2.2:
 * - Added login functionality with JWT token storage
 * - Added WebSocket authentication after connection
 * - Updated form rendering to exclude username/password
 * - Added progress bar updates
 * - Added toast notifications
 * - Added loading overlays
 * - Enhanced error handling
 * - Maintained searchable dropdowns and all v2.2 features
 */

// ============ CONFIGURATION ============
const API_BASE_URL = 'http://localhost:8000';
const WS_URL = 'ws://localhost:8000/ws';

// ============ DOM ELEMENTS ============

// Login Elements
const loginContainer = document.getElementById('loginContainer');
const loginUsername = document.getElementById('loginUsername');
const loginPassword = document.getElementById('loginPassword');
const loginButton = document.getElementById('loginButton');
const loginError = document.getElementById('loginError');
const showPasswordToggle = document.getElementById('showPasswordToggle');

// Main App Elements
const mainContainer = document.getElementById('mainContainer');
const usernameDisplay = document.getElementById('usernameDisplay');
const logoutButton = document.getElementById('logoutButton');

// Chat Elements
const messagesDiv = document.getElementById('messages');
const messageInput = document.getElementById('messageInput');
const sendButton = document.getElementById('sendButton');
const statusDot = document.getElementById('statusDot');
const statusText = document.getElementById('statusText');
const currentTask = document.getElementById('currentTask');
const typingIndicator = document.getElementById('typingIndicator');

// Progress Elements
const progressContainer = document.getElementById('progressContainer');
const progressFill = document.getElementById('progressFill');
const progressPercent = document.getElementById('progressPercent');
const progressStatus = document.getElementById('progressStatus');

// Form Modal Elements
const formModal = document.getElementById('formModal');
const formModalTitle = document.getElementById('formModalTitle');
const formFields = document.getElementById('formFields');
const formSubmitButton = document.getElementById('formSubmitButton');
const formCloseButton = document.getElementById('formCloseButton');

// Toast Elements
const toastContainer = document.getElementById('toastContainer');

// Loading Overlay
const loadingOverlay = document.getElementById('loadingOverlay');

// ============ STATE ============
let socket;
let sessionId = null;
let currentInputRequest = null;
let hasShownGreeting = false;
let isValidationActive = false;
let authToken = null;
let currentUser = null;
let isAuthenticated = false;

// ============ INITIALIZATION ============
document.addEventListener('DOMContentLoaded', function() {
    console.log('🚀 Initializing Validation AI Agent V3.0');
    setupEventListeners();
    // Only check authentication here
    checkAuth();
});

// ============ AUTHENTICATION ============

function checkAuth() {
    const token = localStorage.getItem('jwt');
    const user = localStorage.getItem('user');

    if (token && user) {
        console.log('✅ Found existing token, verifying...');
        authToken = token;
        currentUser = JSON.parse(user);

        verifyToken(token).then(isValid => {
            if (isValid) {
                showMainApp();       // ✅ USE THIS                
                connect();           // ✅ USE connect(), not setupWebSocket()
            } else {
                showLogin();
            }
        });
    } else {
        console.log('ℹ️ No token found, showing login screen');
        showLogin();
    }
}

async function verifyToken(token) {
    try {
        console.log('🔐 Verifying token...');
        
        const response = await fetch(`${API_BASE_URL}/api/auth/verify`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (response.ok) {
            const data = await response.json();
            console.log('✅ Token verified successfully');
            
            // Store user data
            currentUser = data.user || { username: data.username };
            isAuthenticated = true;
            
            // ✅ FIX: Ensure main app shows BEFORE connecting
            console.log('📱 Showing main app after token verification');
            showMainApp();
            
            // Small delay to ensure DOM is ready
            await new Promise(resolve => setTimeout(resolve, 100));
            
            // Then connect WebSocket
            console.log('🔌 Connecting WebSocket after app shown');
            connect();
            
            return true;
        } else {
            console.log('❌ Token verification failed');
            logout();
            return false;
        }
    } catch (error) {
        console.error('❌ Token verification error:', error);
        logout();
        return false;
    }
}

async function handleLogin() {
    const username = loginUsername.value.trim();
    const password = loginPassword.value.trim();
    
    if (!username || !password) {
        showLoginError('Please enter both username and password');
        return;
    }
    
    // Show loading
    loginButton.disabled = true;
    loginButton.textContent = 'Logging in...';
    hideLoginError();
    
    try {
        const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ username, password })
        });
        
        const data = await response.json();
        
        if (response.ok && data.status === 'success') {
            console.log('✅ Login successful');
            
            // Store token and user info
            authToken = data.token;
            currentUser = data.user;
            localStorage.setItem('jwt', data.token);
            localStorage.setItem('user', JSON.stringify(data.user));
            
            // Show success toast
            showToast('Login successful!', 'success');
            
            // Clear password field
            loginPassword.value = '';
            
            // Show main app
            isAuthenticated = true;
            showMainApp();
            // Connect to WebSocket
            connect();
            
        } else {
            console.log('❌ Login failed:', data.detail);
            showLoginError(data.detail || 'Invalid username or password');
        }
    } catch (error) {
        console.error('❌ Login error:', error);
        showLoginError('Connection error. Please try again.');
    } finally {
        loginButton.disabled = false;
        loginButton.textContent = 'Login';
    }
}

function logout() {
    console.log('🔓 Logging out...');
    
    // Clear authentication
    localStorage.removeItem('jwt');
    isAuthenticated = false;
    currentUser = null;
    authToken = null;
    hasShownGreeting = false;
    isValidationActive = false;
    
    // Close WebSocket if connected
    if (socket) {
        socket.close();
        socket = null;
    }
    
    // Clear messages
    if (messagesDiv) {
        messagesDiv.innerHTML = '';
    }
    
    // ✅ FIX: Hide main app and show login
    console.log('📱 Hiding main app, showing login');
    
    if (mainContainer) {
        mainContainer.style.display = 'none';
    }
    
    if (loginContainer) {
        loginContainer.style.display = 'flex';  // ✅ Show login screen
    }
    
    // Clear login form
    if (loginUsername) loginUsername.value = '';
    if (loginPassword) loginPassword.value = '';
    
    console.log('✅ Logout complete, login screen visible');
}

function showLogin() {
    loginContainer.classList.remove('hidden');
    mainContainer.classList.add('hidden');
    
    loginUsername.focus();
}

function showMainApp() {
    console.log('📱 Showing main app - START');
    console.log('   loginContainer:', loginContainer);
    console.log('   mainContainer:', mainContainer);
    
    // Hide login
    loginContainer.style.display = 'none';
    console.log('   ✅ Login hidden');
    
    // Show main - MUST BE 'flex'!
    mainContainer.style.display = 'flex';
    console.log('   ✅ Main container display set to flex');
    
    // Update username
    if (currentUser && usernameDisplay) {
        usernameDisplay.textContent = currentUser.username;
    }
    
    // Clear messages
    messagesDiv.innerHTML = '';
    
    console.log('📱 Showing main app - COMPLETE');
    console.log('   mainContainer.style.display:', mainContainer.style.display);
}

function showLoginError(message) {
    loginError.textContent = message;
    loginError.classList.remove('hidden');
}

function hideLoginError() {
    loginError.classList.add('hidden');
}

// ============ WEBSOCKET CONNECTION ============

function connect() {
    if (!isAuthenticated) {
        console.log('⚠️ Not authenticated, cannot connect');
        return;
    }
    
    console.log('🔄 Connecting to WebSocket server...');
    socket = new WebSocket(WS_URL);

    socket.onopen = function(event) {
        console.log('✅ Connected to WebSocket server');
        updateStatus('connected', 'Connected');
        
        // Send authentication token
        console.log('🔐 Sending authentication token');
        socket.send(JSON.stringify({
            type: 'auth_success',
            token: localStorage.getItem('jwt')
        }));
    };

    socket.onmessage = function(event) {
        try {
            const data = JSON.parse(event.data);
            console.log('📨 Received:', data);
            
            typingIndicator.classList.remove('active');
            if (data.type === 'heartbeat') {
            // Heartbeat to keep connection alive - no action needed
            return;
                }    
            // Handle authentication response
            if (data.type === 'auth_success') {
                console.log('✅ WebSocket authentication successful');
                showToast('Connected to AI Agent', 'success');
                return;
            }
            
            if (data.type === 'auth_error') {
                console.error('❌ WebSocket authentication failed');
                showToast('Authentication failed', 'error');
                logout();
                return;
            }

            // Handle agent messages
            if (data.type === 'agent_message') {
                console.log('✅ Agent message received');
                
                // Handle greeting (skip duplicates)
                if (data.is_greeting) {
                    console.log(`🔍 Greeting detected. hasShownGreeting=${hasShownGreeting}, isValidationActive=${isValidationActive}`);
                    
                    if (hasShownGreeting || isValidationActive) {
                        console.log('⏭️ Skipping duplicate greeting');
                        return;
                    }
                    
                    hasShownGreeting = true;
                }
                
                // Add the message
                addMessage(data.message, 'agent');
                
                // Check for form_request
                if (data.form_request) {
                    console.log('🎯 FORM REQUEST FOUND!');
                    console.log('🎯 Number of fields:', data.form_request.fields?.length);
                    
                    isValidationActive = true;
                    
                    // Show form in modal
                    setTimeout(() => {
                        console.log('🚀 Rendering form');
                        renderFormRequest(data.form_request);
                    }, 150);
                }
                else if (data.input_request) {
                    console.log('🎯 INPUT REQUEST FOUND!');
                    isValidationActive = true;
                    
                    setTimeout(() => {
                        renderInputRequest(data.input_request);
                    }, 150);
                }
            }
            else if (data.type === 'input_request') {
                console.log('✅ Direct input request');
                isValidationActive = true;
                renderInputRequest(data);
            }
            else if (data.type === 'status_update') {
                addMessage(data.message, 'system');
                if (data.state) {
                    updateTaskStatus(data.state.current_task);
                }
            }
            else if (data.type === 'progress_update') {
                updateProgress(data);
            }
            else if (data.type === 'workflow_started') {
                // Show progress bar when workflow starts
                progressContainer.classList.remove('hidden');
                updateProgress({
                    percent: 0,
                    message: data.message || 'Starting autonomous workflow...',
                    status: 'in_progress'
                });
            }
            else if (data.type === 'workflow_complete') {
                isValidationActive = false;
                addMessage(data.message, 'system');
                // Hide progress bar
                setTimeout(() => {
                    progressContainer.classList.add('hidden');
                }, 2000);
            }
            else if (data.type === 'validation_complete') {
                isValidationActive = false;
                addMessage(data.message, 'system');
                showToast('Validation Complete!', 'success');
            }
            else if (data.type === 'error') {
                addMessage('❌ ' + data.message, 'system');
                updateStatus('error', 'Error');
                showToast(data.message, 'error');
            }
            else {
                console.log('⚠️ Unknown message type:', data.type);
            }

            if (data.session_id) {
                sessionId = data.session_id;
            }
        } catch (error) {
            console.error('❌ Error processing message:', error);
            console.error('❌ Stack:', error.stack);
            console.error('❌ Raw data:', event.data);
        }
    };

    socket.onerror = function(error) {
        console.error('❌ WebSocket error:', error);
        updateStatus('error', 'Connection Error');
        showToast('Connection error', 'error');
    };

    socket.onclose = function(event) {
        console.log('🔌 Disconnected from server');
        updateStatus('disconnected', 'Disconnected');
        
        // Only reconnect if still authenticated
        if (isAuthenticated) {
            setTimeout(connect, 3000);
        }
    };
}

// ============ SEND MESSAGE ============

function sendMessage() {
    const message = messageInput.value.trim();
    
    if (!message) return;
    
    if (socket.readyState !== WebSocket.OPEN) {
        showToast('Not connected to server', 'error');
        return;
    }

    addMessage(message, 'user');
    socket.send(message);
    messageInput.value = '';

    typingIndicator.classList.add('active');
    scrollToBottom();
}

// ============ FORM RENDERING ============

function renderFormRequest(formRequest) {
    console.log('📝 Rendering form with fields:', formRequest.fields);
    
    // Clear previous fields
    formFields.innerHTML = '';
    
    // Set modal title
    formModalTitle.textContent = formRequest.title || 'Please provide the following information';
    
    // Store field getters
    const fieldGetters = {};
    
    // Create form fields (V3.0: Only 6 fields, no username/password)
    formRequest.fields.forEach(field => {
        const fieldContainer = document.createElement('div');
        fieldContainer.className = 'form-group';
        fieldContainer.style.marginBottom = '20px';
        
        // Label
        const label = document.createElement('label');
        label.textContent = field.label || field.field;
        label.style.cssText = `
            display: block;
            margin-bottom: 8px;
            font-weight: 600;
            color: #333;
        `;
        fieldContainer.appendChild(label);
        
        // Description (if provided)
        if (field.description) {
            const description = document.createElement('div');
            description.textContent = field.description;
            description.style.cssText = `
                font-size: 12px;
                color: #666;
                margin-bottom: 8px;
            `;
            fieldContainer.appendChild(description);
        }
        
        // Input field
        let inputWrapper;
        
        if (field.input_type === 'select' && field.options) {
            const options = field.options;
            
            // Use searchable dropdown for >10 options
            if (options.length > 10) {
                inputWrapper = createSearchableDropdown(field);
                fieldGetters[field.field] = inputWrapper.getValue;
            } else {
                const select = document.createElement('select');
                select.style.cssText = `
                    width: 100%;
                    padding: 10px;
                    border: 2px solid #e0e0e0;
                    border-radius: 8px;
                    font-size: 14px;
                    outline: none;
                    cursor: pointer;
                `;
                
                // Placeholder option
                const placeholder = document.createElement('option');
                placeholder.value = '';
                placeholder.textContent = field.placeholder || 'Select...';
                placeholder.disabled = true;
                placeholder.selected = true;
                select.appendChild(placeholder);
                
                // Add options
                options.forEach(opt => {
                    const option = document.createElement('option');
                    option.value = opt;
                    option.textContent = opt;
                    select.appendChild(option);
                });
                
                inputWrapper = {
                    element: select,
                    getValue: () => select.value.trim()
                };
                fieldGetters[field.field] = inputWrapper.getValue;
            }
        } else if (field.input_type === 'date') {
            const dateInput = document.createElement('input');
            dateInput.type = 'date';
            dateInput.style.cssText = `
                width: 100%;
                padding: 10px;
                border: 2px solid #e0e0e0;
                border-radius: 8px;
                font-size: 14px;
                outline: none;
            `;
            
            inputWrapper = {
                element: dateInput,
                getValue: () => dateInput.value.trim()
            };
            fieldGetters[field.field] = inputWrapper.getValue;
        } else {
            // Text input
            const textInput = document.createElement('input');
            textInput.type = 'text';
            textInput.placeholder = field.placeholder || '';
            textInput.style.cssText = `
                width: 100%;
                padding: 10px;
                border: 2px solid #e0e0e0;
                border-radius: 8px;
                font-size: 14px;
                outline: none;
            `;
            
            inputWrapper = {
                element: textInput,
                getValue: () => textInput.value.trim()
            };
            fieldGetters[field.field] = inputWrapper.getValue;
        }
        
        fieldContainer.appendChild(inputWrapper.element);
        formFields.appendChild(fieldContainer);
    });
    
    // Setup submit button
    formSubmitButton.onclick = function() {
        // Collect all field values
        const formData = {};
        let hasErrors = false;
        
        formRequest.fields.forEach(field => {
            const value = fieldGetters[field.field]();
            
            if (!value && field.required !== false) {
                showToast(`Please provide ${field.label}`, 'error');
                hasErrors = true;
                return;
            }
            
            formData[field.field] = value;
        });
        
        if (hasErrors) return;
        
        console.log('📤 Submitting form data:', formData);
        
        // Add form data to chat as summary
        const summaryText = Object.entries(formData)
            .map(([key, value]) => `**${key}:** ${value}`)
            .join('\n');
        addMessage(summaryText, 'user');
        
        // Send form data to server
        socket.send(JSON.stringify(formData));
        
        // Close modal
        closeFormModal();
        
        // Show typing indicator
        typingIndicator.classList.add('active');
        scrollToBottom();
    };
    
    // Show modal
    formModal.style.display = 'flex';  // Show modal
    
    // Focus first input
    const firstInput = formFields.querySelector('input, select');
    if (firstInput) {
        setTimeout(() => firstInput.focus(), 100);
    }
}

function closeFormModal() {
    formModal.style.display = 'none';  // Hide modal
}

// ============ INPUT REQUEST (For Follow-up Questions) ============

function renderInputRequest(inputRequest) {
    console.log('📝 Rendering input request:', inputRequest.label);
    
    if (currentInputRequest) {
        console.log('⚠️ Input request already active, skipping');
        return;
    }
    
    currentInputRequest = inputRequest;
    
    const inputContainer = document.createElement('div');
    inputContainer.className = 'input-request';
    inputContainer.style.cssText = `
        background: white;
        padding: 20px;
        border-radius: 12px;
        margin: 10px 0;
        box-shadow: 0 2px 8px rgba(0,0,0,0.1);
    `;
    
    // Label
    const label = document.createElement('div');
    label.textContent = inputRequest.label;
    label.style.cssText = `
        font-weight: 600;
        margin-bottom: 12px;
        color: #333;
    `;
    inputContainer.appendChild(label);
    
    // Input field
    let inputWrapper;
    let getValueFunc;
    
    if (inputRequest.input_type === 'select' && inputRequest.options) {
        const options = inputRequest.options;
        
        // Use searchable dropdown for >10 options
        if (options.length > 10) {
            inputWrapper = createSearchableDropdown({
                label: inputRequest.label,
                options: options,
                placeholder: inputRequest.placeholder
            });
            getValueFunc = inputWrapper.getValue;
        } else {
            const selectElement = document.createElement('select');
            selectElement.style.cssText = `
                width: 100%;
                padding: 10px;
                border: 2px solid #e0e0e0;
                border-radius: 8px;
                font-size: 14px;
                outline: none;
                cursor: pointer;
            `;
            
            const placeholderOption = document.createElement('option');
            placeholderOption.value = '';
            placeholderOption.textContent = inputRequest.placeholder || 'Select...';
            placeholderOption.disabled = true;
            placeholderOption.selected = true;
            selectElement.appendChild(placeholderOption);
            
            options.forEach(option => {
                const optElement = document.createElement('option');
                optElement.value = option;
                optElement.textContent = option;
                selectElement.appendChild(optElement);
            });
            
            inputWrapper = {
                element: selectElement,
                getValue: () => selectElement.value.trim()
            };
            getValueFunc = inputWrapper.getValue;
        }
    } else if (inputRequest.input_type === 'password') {
        inputWrapper = createPasswordInput(inputRequest);
        getValueFunc = inputWrapper.getValue;
    } else if (inputRequest.input_type === 'number') {
        const numberInput = document.createElement('input');
        numberInput.type = 'number';
        numberInput.min = inputRequest.min || 1;
        numberInput.max = inputRequest.max || 100;
        numberInput.placeholder = inputRequest.placeholder || '';
        numberInput.style.cssText = `
            width: 100%;
            padding: 10px;
            border: 2px solid #e0e0e0;
            border-radius: 8px;
            font-size: 14px;
            outline: none;
        `;
        
        inputWrapper = {
            element: numberInput,
            getValue: () => numberInput.value.trim()
        };
        getValueFunc = inputWrapper.getValue;
    } else {
        const textInput = document.createElement('input');
        textInput.type = 'text';
        textInput.placeholder = inputRequest.placeholder || '';
        textInput.style.cssText = `
            width: 100%;
            padding: 10px;
            border: 2px solid #e0e0e0;
            border-radius: 8px;
            font-size: 14px;
            outline: none;
        `;
        
        inputWrapper = {
            element: textInput,
            getValue: () => textInput.value.trim()
        };
        getValueFunc = inputWrapper.getValue;
    }
    
    inputContainer.appendChild(inputWrapper.element);
    
    // Submit button
    const submitBtn = document.createElement('button');
    submitBtn.textContent = 'Submit';
    submitBtn.style.cssText = `
        margin-top: 10px;
        padding: 10px 20px;
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        color: white;
        border: none;
        border-radius: 8px;
        cursor: pointer;
        font-weight: 600;
        transition: transform 0.2s;
    `;
    
    submitBtn.onmouseover = () => submitBtn.style.transform = 'scale(1.05)';
    submitBtn.onmouseout = () => submitBtn.style.transform = 'scale(1)';
    
    submitBtn.onclick = function() {
        const value = getValueFunc ? getValueFunc() : '';
        
        if (!value) {
            showToast(`Please provide ${inputRequest.label}`, 'error');
            return;
        }
        
        let displayValue = value;
        if (inputRequest.input_type === 'password') {
            displayValue = '•'.repeat(value.length);
        }
        
        addMessage(displayValue, 'user');
        socket.send(value);
        
        inputContainer.remove();
        currentInputRequest = null;
        
        typingIndicator.classList.add('active');
        scrollToBottom();
    };
    
    inputContainer.appendChild(submitBtn);
    messagesDiv.insertBefore(inputContainer, typingIndicator);
    
    // Focus input and add enter key handler
    const actualInput = inputWrapper.element.tagName === 'INPUT' ? 
        inputWrapper.element : 
        inputWrapper.element.querySelector('input');
    
    if (actualInput) {
        actualInput.focus();
        actualInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                submitBtn.click();
            }
        });
    }
    
    scrollToBottom();
}

// ============ HELPER FUNCTIONS ============

function createPasswordInput(field) {
    const container = document.createElement('div');
    container.style.cssText = 'position: relative;';
    
    const input = document.createElement('input');
    input.type = 'password';
    input.placeholder = field.placeholder || '';
    input.style.cssText = `
        width: 100%;
        padding: 10px 40px 10px 10px;
        border: 2px solid #e0e0e0;
        border-radius: 8px;
        font-size: 14px;
        outline: none;
    `;
    
    const toggleBtn = document.createElement('button');
    toggleBtn.textContent = '👁️';
    toggleBtn.type = 'button';
    toggleBtn.style.cssText = `
        position: absolute;
        right: 10px;
        top: 50%;
        transform: translateY(-50%);
        background: none;
        border: none;
        cursor: pointer;
        font-size: 16px;
    `;
    
    toggleBtn.onclick = () => {
        input.type = input.type === 'password' ? 'text' : 'password';
        toggleBtn.textContent = input.type === 'password' ? '👁️' : '🙈';
    };
    
    container.appendChild(input);
    container.appendChild(toggleBtn);
    
    return {
        element: container,
        getValue: () => input.value.trim()
    };
}

function createSearchableDropdown(field) {
    const container = document.createElement('div');
    container.style.cssText = 'position: relative; width: 100%;';
    
    let selectedValue = '';
    
    const searchInput = document.createElement('input');
    searchInput.type = 'text';
    searchInput.placeholder = `Search ${(field.label || field.field).toLowerCase()}...`;
    searchInput.style.cssText = `
        width: 100%;
        padding: 10px;
        border: 2px solid #e0e0e0;
        border-radius: 8px;
        font-size: 14px;
        outline: none;
    `;
    
    const dropdown = document.createElement('div');
    dropdown.style.cssText = `
        position: absolute;
        top: 100%;
        left: 0;
        right: 0;
        max-height: 200px;
        overflow-y: auto;
        background: white;
        border: 2px solid #e0e0e0;
        border-top: none;
        border-radius: 0 0 8px 8px;
        display: none;
        z-index: 1000;
        box-shadow: 0 4px 6px rgba(0,0,0,0.1);
    `;
    
    function filterOptions(searchTerm) {
        dropdown.innerHTML = '';
        const filtered = field.options.filter(opt => 
            opt.toLowerCase().includes(searchTerm.toLowerCase())
        );
        
        if (filtered.length === 0) {
            const noResults = document.createElement('div');
            noResults.textContent = 'No results found';
            noResults.style.cssText = 'padding: 10px; color: #999; text-align: center;';
            dropdown.appendChild(noResults);
        } else {
            filtered.forEach(opt => {
                const option = document.createElement('div');
                option.textContent = opt;
                option.style.cssText = `
                    padding: 10px;
                    cursor: pointer;
                    transition: background 0.2s;
                `;
                
                option.onmouseover = () => option.style.background = '#f0f0f0';
                option.onmouseout = () => option.style.background = 'white';
                
                option.onclick = () => {
                    selectedValue = opt;
                    searchInput.value = opt;
                    dropdown.style.display = 'none';
                };
                
                dropdown.appendChild(option);
            });
        }
        
        dropdown.style.display = 'block';
    }
    
    searchInput.addEventListener('focus', () => filterOptions(searchInput.value));
    searchInput.addEventListener('input', (e) => filterOptions(e.target.value));
    searchInput.addEventListener('blur', () => {
        setTimeout(() => dropdown.style.display = 'none', 200);
    });
    
    container.appendChild(searchInput);
    container.appendChild(dropdown);
    
    return {
        element: container,
        getValue: () => selectedValue || searchInput.value.trim()
    };
}

// ============ PROGRESS UPDATES ============
function updateProgress(data) {
    const percent = data.percent || 0;
    const message = data.message || 'Processing...';
    const status = data.status || 'in_progress';
    
    // Update progress bar
    progressFill.style.width = `${percent}%`;
    progressPercent.textContent = `${percent}%`;
    progressStatus.textContent = message;
    
    // Also add inline progress message
    const progressMsg = document.createElement('div');
    progressMsg.className = 'progress-update';
    progressMsg.style.cssText = `
        background: #e3f2fd;
        padding: 15px;
        border-radius: 12px;
        margin: 10px 0;
        border-left: 4px solid #2196f3;
    `;
    
    progressMsg.innerHTML = `
        <div style="font-weight: 600; margin-bottom: 8px;">${message}</div>
        <div style="background: #fff; border-radius: 8px; overflow: hidden; height: 8px;">
            <div style="background: linear-gradient(90deg, #667eea, #764ba2); height: 100%; width: ${percent}%; transition: width 0.3s;"></div>
        </div>
        <div style="text-align: right; font-size: 12px; margin-top: 4px; color: #666;">${percent}%</div>
    `;
    
    messagesDiv.insertBefore(progressMsg, typingIndicator);
    scrollToBottom();
}

// ============ TOAST NOTIFICATIONS ============

function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.style.cssText = `
        padding: 12px 20px;
        margin-bottom: 10px;
        border-radius: 8px;
        color: white;
        font-weight: 500;
        display: flex;
        align-items: center;
        gap: 10px;
        animation: slideIn 0.3s ease;
    `;
    
    // Set background color based on type
    const colors = {
        success: '#10b981',
        error: '#ef4444',
        warning: '#f59e0b',
        info: '#3b82f6'
    };
    toast.style.background = colors[type] || colors.info;
    
    // Add icon
    const icons = {
        success: '✓',
        error: '✗',
        warning: '⚠',
        info: 'ℹ'
    };
    const icon = document.createElement('span');
    icon.textContent = icons[type] || icons.info;
    icon.style.fontSize = '18px';
    toast.appendChild(icon);
    
    // Add message
    const text = document.createElement('span');
    text.textContent = message;
    toast.appendChild(text);
    
    // Add to container
    toastContainer.appendChild(toast);
    
    // Auto remove after 3 seconds
    setTimeout(() => {
        toast.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// ============ MESSAGE HANDLING ============


function addMessage(text, type = 'agent') {
    console.log(`📝 Adding message: type=${type}`);
    
    if (!messagesDiv) {
        console.error('❌ messagesDiv not found!');
        return;
    }
    
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${type}`;
    
    // Parse markdown-style bold (**text**)
    let formattedText = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    formattedText = formattedText.replace(/\n/g, '<br>');
    
    messageDiv.innerHTML = formattedText;
    
    // Add timestamp
    const timestamp = new Date().toLocaleTimeString('en-US', { 
        hour: '2-digit', 
        minute: '2-digit' 
    });
    const timeSpan = document.createElement('span');
    timeSpan.className = 'message-time';
    timeSpan.textContent = timestamp;
    messageDiv.appendChild(timeSpan);
    
    // ✅ FIXED: Use appendChild instead of insertBefore
    try {
        messagesDiv.appendChild(messageDiv);
        console.log('✅ Message added successfully');
    } catch (error) {
        console.error('❌ Error adding message:', error);
    }
    
    // Hide typing indicator
    if (typingIndicator) {
        typingIndicator.style.display = 'none';
    }
    
    // Scroll to bottom
    scrollToBottom();
}   

// ============ STATUS UPDATES ============

function updateStatus(status, text) {
    statusText.textContent = text;
    
    if (status === 'connected') {
        statusDot.style.background = '#10b981';
    } else if (status === 'error') {
        statusDot.style.background = '#ef4444';
    } else {
        statusDot.style.background = '#f59e0b';
    }
}

function updateTaskStatus(task) {
    const taskLabels = {
        'idle': '💤 Idle',
        'collecting_data': '📝 Collecting Information',
        'fetching_results': '🔍 Fetching Test Results',
        'calculating_fpp': '📊 Calculating FPP',
        'updating_wiki': '📝 Updating Wiki',
        'retriggering_tests': '🔄 Retriggering Failed Tests',
        'monitoring_execution': '👀 Monitoring Test Execution',
        'complete': '✅ Complete',
        'error': '❌ Error'
    };
    
    currentTask.textContent = taskLabels[task] || task;
}

// ============ UI HELPERS ============

function scrollToBottom() {
    messagesDiv.scrollTop = messagesDiv.scrollHeight;
}

function showLoading() {
    loadingOverlay.classList.remove('hidden');
}

function hideLoading() {
    loadingOverlay.classList.add('hidden');
}

// ============ EVENT LISTENERS SETUP ============

function setupEventListeners() {
    // Login
    if (loginButton) {
        loginButton.addEventListener('click', handleLogin);
    }
    
    if (loginUsername) {
        loginUsername.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                if (loginPassword) loginPassword.focus();
            }
        });
    }
    
    if (loginPassword) {
        loginPassword.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                handleLogin();
            }
        });
    }
    
    // Password toggle (optional element)
    if (showPasswordToggle) {
        showPasswordToggle.addEventListener('click', function() {
            const type = loginPassword.type === 'password' ? 'text' : 'password';
            loginPassword.type = type;
            showPasswordToggle.textContent = type === 'password' ? '👁️' : '🙈';
        });
    }
    
    // Logout
    if (logoutButton) {
        logoutButton.addEventListener('click', logout);
    }
    
    // Chat
    if (sendButton) {
        sendButton.addEventListener('click', sendMessage);
    }
    
    if (messageInput) {
        messageInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                sendMessage();
            }
        });
    }
    
    // Form modal close
    if (formCloseButton) {
        formCloseButton.addEventListener('click', closeFormModal);
    }
    
    // Close modal when clicking outside
    if (formModal) {
        formModal.addEventListener('click', function(e) {
            if (e.target === formModal) {
                closeFormModal();
            }
        });
    }
}

console.log('✅ Validation AI Agent V3.0 loaded successfully');