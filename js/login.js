const loginForm = document.getElementById('loginForm');
const passwordInput = document.getElementById('password');
const passwordToggle = document.querySelector('.password-toggle');
const formMessage = document.getElementById('formMessage');

passwordToggle?.addEventListener('click', () => {
  const showPassword = passwordInput.type === 'password';
  passwordInput.type = showPassword ? 'text' : 'password';
  passwordToggle.setAttribute('aria-pressed', String(showPassword));
  passwordToggle.setAttribute('aria-label', showPassword ? 'Hide password' : 'Show password');
});

loginForm?.addEventListener('submit', async (event) => {
  event.preventDefault();

  const email = document.getElementById('email').value.trim().toLowerCase();
  const password = passwordInput.value;
  const submitButton = loginForm.querySelector('button[type="submit"]');

  if (!email || !password) {
    formMessage.textContent = 'Please enter your email and password.';
    formMessage.style.color = '#a33b35';
    return;
  }

  submitButton.disabled = true;
  formMessage.textContent = 'Signing in...';
  formMessage.style.color = '#23766d';

  try {
    const response = await fetch('/api/persons/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ Email: email, Password: password })
    });
    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || 'Unable to sign in.');
    }

    const user = result.user;
    const roleCode = String(user.RoleCode);
    sessionStorage.setItem('bubamedEmail', user.Email);
    sessionStorage.setItem('bubamedName', user.Name);
    localStorage.setItem('bubamedPersonId', String(user.PersonID));
    localStorage.setItem('bubamedRoleCode', roleCode);
    localStorage.setItem('bubamedRole', roleCode === '100' ? 'Patient' : roleCode);
    window.location.href = 'index.html';
  } catch (error) {
    formMessage.textContent = error instanceof Error
      ? error.message
      : 'Unable to sign in. Please try again.';
    formMessage.style.color = '#a33b35';
  } finally {
    submitButton.disabled = false;
  }
});

document.getElementById('forgotPassword')?.addEventListener('click', (event) => {
  event.preventDefault();
  formMessage.textContent = 'Password recovery will be available after backend setup.';
  formMessage.style.color = '#23766d';
});

document.getElementById('createAccount')?.addEventListener('click', (event) => {
  event.preventDefault();
  formMessage.textContent = 'Account creation is coming soon.';
  formMessage.style.color = '#23766d';
});
