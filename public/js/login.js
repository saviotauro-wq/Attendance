const tabLogin = document.getElementById('tabLogin');
const tabRegister = document.getElementById('tabRegister');
const loginCard = document.getElementById('loginCard');
const registerCard = document.getElementById('registerCard');

tabLogin.addEventListener('click', () => {
  tabLogin.classList.add('active');
  tabRegister.classList.remove('active');
  loginCard.style.display = '';
  registerCard.style.display = 'none';
});

tabRegister.addEventListener('click', () => {
  tabRegister.classList.add('active');
  tabLogin.classList.remove('active');
  registerCard.style.display = '';
  loginCard.style.display = 'none';
});

function redirectForRole(role) {
  window.location.href = role === 'admin' ? '/admin.html' : '/dashboard.html';
}

// If already logged in, skip straight to the right dashboard.
api.me().then((user) => redirectForRole(user.role)).catch(() => {});

document.getElementById('loginBtn').addEventListener('click', async () => {
  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;
  const errorEl = document.getElementById('loginError');
  errorEl.textContent = '';

  try {
    const user = await api.login({ email, password });
    redirectForRole(user.role);
  } catch (err) {
    errorEl.textContent = err.message;
  }
});

document.getElementById('registerBtn').addEventListener('click', async () => {
  const name = document.getElementById('regName').value.trim();
  const email = document.getElementById('regEmail').value.trim();
  const password = document.getElementById('regPassword').value;
  const errorEl = document.getElementById('registerError');
  errorEl.textContent = '';

  try {
    const user = await api.register({ name, email, password });
    redirectForRole(user.role);
  } catch (err) {
    errorEl.textContent = err.message;
  }
});
