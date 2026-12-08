const email = sessionStorage.getItem('bubamedEmail') || 'name@bubamed.com';
const role = sessionStorage.getItem('bubamedRole') || 'Patient';

const emailElements = document.querySelectorAll('[data-user-email]');
emailElements.forEach((element) => {
  element.textContent = email;
});

const roleElements = document.querySelectorAll('[data-user-role]');
roleElements.forEach((element) => {
  element.textContent = role;
});

const avatar = document.querySelector('[data-user-avatar]');
if (avatar) {
  const initials = email
    .split('@')[0]
    .split(/[._-]/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('') || 'BM';
  avatar.textContent = initials;
}

const greetingName = document.querySelector('[data-greeting-name]');
if (greetingName) {
  const name = email.split('@')[0].replace(/[._-]/g, ' ').trim();
  greetingName.textContent = name ? name.replace(/\b\w/g, (letter) => letter.toUpperCase()) : 'Welcome';
}

document.querySelectorAll('.task-link').forEach((link) => {
  link.addEventListener('click', () => {
    document.querySelectorAll('.task-link').forEach((item) => item.classList.remove('active'));
    link.classList.add('active');
  });
});

document.querySelector('[data-logout]')?.addEventListener('click', () => {
  sessionStorage.removeItem('bubamedEmail');
  sessionStorage.removeItem('bubamedRole');
  sessionStorage.removeItem('bubamedPersonId');
  window.location.href = 'login.html';
});
