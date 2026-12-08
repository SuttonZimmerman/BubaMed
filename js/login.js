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

loginForm?.addEventListener('submit', (event) => {
  event.preventDefault();

  const email = document.getElementById('email').value.trim();
  const password = passwordInput.value;

  if (!email || !password) {
    formMessage.textContent = 'Please enter your email and password.';
    formMessage.style.color = '#a33b35';
    return;
 }

  sessionStorage.setItem('bubamedEmail', email);
  sessionStorage.setItem('bubamedRole', 'Patient');
  sessionStorage.setItem('bubamedPersonId', '1');
  window.location.href = 'index.html';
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
