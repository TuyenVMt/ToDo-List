/* Authentication UI Controller */
window.AuthUI = (() => {
  const authView = document.getElementById('auth-view');
  const appShell = document.getElementById('app-shell');
  const errorBox = document.getElementById('auth-error');
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');
  const tabs = document.querySelectorAll('[data-auth-tab]');

  function showError(msg) {
    errorBox.textContent = msg;
    errorBox.classList.remove('hidden');
  }

  function clearError() {
    errorBox.textContent = '';
    errorBox.classList.add('hidden');
  }

  function switchTab(tabName) {
    clearError();
    tabs.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.authTab === tabName);
    });
    if (tabName === 'login') {
      loginForm.classList.remove('hidden');
      registerForm.classList.add('hidden');
    } else {
      registerForm.classList.remove('hidden');
      loginForm.classList.add('hidden');
    }
  }

  function showAuth() {
    appShell.classList.add('hidden');
    authView.classList.remove('hidden');
    clearError();
  }

  function showApp() {
    authView.classList.add('hidden');
    appShell.classList.remove('hidden');
  }

  function init(onAuthenticated) {
    tabs.forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.authTab));
    });

    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearError();
      const submitBtn = document.getElementById('login-submit-btn');
      submitBtn.disabled = true;
      try {
        const identifier = document.getElementById('login-identifier').value.trim();
        const password = document.getElementById('login-password').value;
        const data = await API.login({ identifier, password });
        API.setToken(data.token);
        loginForm.reset();
        showApp();
        onAuthenticated(data.user, data.settings);
      } catch (err) {
        showError(err.message);
      } finally {
        submitBtn.disabled = false;
      }
    });

    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearError();
      const submitBtn = document.getElementById('register-submit-btn');
      submitBtn.disabled = true;
      try {
        const full_name = document.getElementById('reg-fullname').value.trim();
        const username = document.getElementById('reg-username').value.trim();
        const email = document.getElementById('reg-email').value.trim();
        const password = document.getElementById('reg-password').value;
        const data = await API.register({ full_name, username, email, password });
        API.setToken(data.token);
        registerForm.reset();
        showApp();
        onAuthenticated(data.user, data.settings);
      } catch (err) {
        showError(err.message);
      } finally {
        submitBtn.disabled = false;
      }
    });
  }

  return { init, showAuth, showApp };
})();
