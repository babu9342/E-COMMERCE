/* ==========================================================================
   AuraCommerce — Login Page JavaScript
   ========================================================================== */

/* ---- Tab Switcher — global so inline onclick works ---- */
function switchTab(tab) {
  var loginPanel = document.getElementById('panel-login');
  var registerPanel = document.getElementById('panel-register');
  var loginBtn = document.getElementById('tab-login-btn');
  var registerBtn = document.getElementById('tab-register-btn');

  if (tab === 'login') {
    loginPanel.style.display = 'block';
    registerPanel.style.display = 'none';
    loginBtn.classList.add('active');
    registerBtn.classList.remove('active');
  } else {
    loginPanel.style.display = 'none';
    registerPanel.style.display = 'block';
    registerBtn.classList.add('active');
    loginBtn.classList.remove('active');
  }
}

/* ---- Password Toggle — global ---- */
function togglePw(inputId, btn) {
  var input = document.getElementById(inputId);
  if (!input) return;
  var isHidden = input.type === 'password';
  input.type = isHidden ? 'text' : 'password';
  btn.innerHTML = '<i class="fas fa-eye' + (isHidden ? '-slash' : '') + '"></i>';
}

/* ---- Password Strength ---- */
function checkPasswordStrength(password) {
  var bar = document.getElementById('pw-strength');
  if (!bar) return;
  var strength = 0;
  if (password.length >= 8) strength++;
  if (/[A-Z]/.test(password)) strength++;
  if (/[0-9]/.test(password)) strength++;
  if (/[^A-Za-z0-9]/.test(password)) strength++;
  var colors = ['#f43f5e', '#f59e0b', '#06b6d4', '#10b981'];
  var widths = ['25%', '50%', '75%', '100%'];
  if (password.length === 0) {
    bar.style.width = '0';
    bar.style.background = 'var(--border-color)';
  } else {
    bar.style.width = widths[strength - 1] || '25%';
    bar.style.background = colors[strength - 1] || colors[0];
  }
}

/* ---- Toast ---- */
function showLoginToast(message, type) {
  type = type || 'info';
  var container = document.getElementById('toast-container');
  if (!container) return;
  var toast = document.createElement('div');
  toast.className = 'toast ' + type;
  var icon = type === 'success' ? 'fa-check-circle' : type === 'error' ? 'fa-exclamation-triangle' : 'fa-info-circle';
  toast.innerHTML = '<i class="fas ' + icon + '"></i> <span>' + message + '</span>';
  container.appendChild(toast);
  setTimeout(function() {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(20px)';
    setTimeout(function() { toast.remove(); }, 300);
  }, 3500);
}

/* ---- Get redirect target after login ---- */
function getReturnUrl() {
  var params = new URLSearchParams(window.location.search);
  var returnTo = params.get('return');
  // Only allow relative internal URLs for security
  if (returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//')) {
    return returnTo;
  }
  return '/shop';
}

/* ---- Init ---- */
document.addEventListener('DOMContentLoaded', function() {

  // Already logged in → redirect
  try {
    var existingUser = ApiClient.getUser();
    if (existingUser) {
      window.location.href = getReturnUrl();
      return;
    }
  } catch(e) {}


  // Password strength
  var regPwInput = document.getElementById('reg-password');
  if (regPwInput) {
    regPwInput.addEventListener('input', function(e) {
      checkPasswordStrength(e.target.value);
    });
  }

  /* ======== LOGIN FORM ======== */
  var loginForm = document.getElementById('form-login');
  if (loginForm) {
    loginForm.addEventListener('submit', function(e) {
      e.preventDefault();

      var email = document.getElementById('login-email').value.trim();
      var password = document.getElementById('login-password').value;

      if (!email || !password) {
        showLoginToast('Please enter your email and password.', 'error');
        return;
      }

      var submitBtn = document.getElementById('btn-login-submit');
      var originalHTML = submitBtn ? submitBtn.innerHTML : '';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Signing in...';
      }

      ApiClient.login(email, password)
        .then(function(result) {
          showLoginToast('Welcome back, ' + result.user.name + '!', 'success');
          setTimeout(function() {
            window.location.href = getReturnUrl();
          }, 800);
        })
        .catch(function(err) {
          showLoginToast((err && err.message) ? err.message : 'Login failed. Check your credentials.', 'error');
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = originalHTML;
          }
        });
    });
  }

  /* ======== REGISTER FORM ======== */
  var registerForm = document.getElementById('form-register');
  if (registerForm) {
    registerForm.addEventListener('submit', function(e) {
      e.preventDefault();

      var name = document.getElementById('reg-name').value.trim();
      var email = document.getElementById('reg-email').value.trim();
      var password = document.getElementById('reg-password').value;

      if (!name || !email || !password) {
        showLoginToast('Please fill in all fields.', 'error');
        return;
      }

      if (password.length < 6) {
        showLoginToast('Password must be at least 6 characters.', 'error');
        return;
      }

      var submitBtn = document.getElementById('btn-register-submit');
      var originalHTML = submitBtn ? submitBtn.innerHTML : '';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Creating account...';
      }

      ApiClient.register(name, email, password)
        .then(function(result) {
          showLoginToast('Welcome to AuraCommerce, ' + result.user.name + '! 🎉', 'success');
          setTimeout(function() {
            window.location.href = getReturnUrl();
          }, 800);
        })
        .catch(function(err) {
          showLoginToast((err && err.message) ? err.message : 'Registration failed. Try again.', 'error');
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = originalHTML;
          }
        });
    });
  }

});
