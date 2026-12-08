const signupForm = document.getElementById('signupForm');
const formMessage = document.getElementById('formMessage');

signupForm?.addEventListener('submit', async (event) => {
  event.preventDefault();

  const name = document.getElementById('name').value.trim();
  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;
  const confirmPassword = document.getElementById('confirmPassword').value;
  const submitButton = signupForm.querySelector('button[type="submit"]');

  if (password !== confirmPassword) {
    formMessage.textContent = 'Passwords do not match.';
    formMessage.style.color = '#a33b35';
    return;
  }

  submitButton.disabled = true;
  formMessage.textContent = 'Creating your account...';
  formMessage.style.color = '#23766d';

  try {
    const response = await fetch('/api/persons', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ Name: name, Email: email, Password: password })
    });
    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || 'Unable to create your account.');
    }

    localStorage.setItem('bubamedPersonId', String(result.PersonID));
    localStorage.setItem('bubamedRoleCode', String(result.RoleCode));
    localStorage.setItem('bubamedRole', result.RoleCode === '100' ? 'Patient' : result.RoleCode);
    sessionStorage.setItem('bubamedEmail', result.Email);
    sessionStorage.setItem('bubamedName', result.Name);
    window.location.href = 'index.html';
  } catch (error) {
    formMessage.textContent = error instanceof Error
      ? error.message
      : 'Unable to create your account. Please try again.';
    formMessage.style.color = '#a33b35';
  } finally {
    submitButton.disabled = false;
  }
});
