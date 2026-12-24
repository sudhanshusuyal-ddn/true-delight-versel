
const SUPABASE_URL = "YOUR_SUPABASE_PROJECT_URL";
const SUPABASE_KEY = "YOUR_SUPABASE_PUBLISHABLE_KEY";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

const authForm = document.getElementById("auth-form");
const loginTab = document.getElementById("login-tab");
const signupTab = document.getElementById("signup-tab");
const nameField = document.getElementById("name-field");
const fullName = document.getElementById("full-name");
const submitBtn = document.getElementById("submit-btn");
const message = document.getElementById("message");
const authSection = document.getElementById("auth-section");
const accountSection = document.getElementById("account-section");
const welcomeMessage = document.getElementById("welcome-message");

let mode = "login";

function showMessage(text, error = false) {
  message.textContent = text;
  message.style.color = error ? "#b42318" : "#287a43";
}

function setMode(newMode) {
  mode = newMode;

  loginTab.classList.toggle("active", mode === "login");
  signupTab.classList.toggle("active", mode === "signup");

  nameField.hidden = mode !== "signup";

  fullName.required = mode === "signup";

  submitBtn.textContent =
    mode === "login" ? "Login" : "Create Account";

  document.getElementById("forgot-password").hidden =
    mode !== "login";

  showMessage("");
}

loginTab.addEventListener("click", () => setMode("login"));
signupTab.addEventListener("click", () => setMode("signup"));

authForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  submitBtn.disabled = true;
  showMessage("Please wait...");

  try {
    if (mode === "signup") {
      const { data, error } = await supabaseClient.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName.value.trim()
          },
          emailRedirectTo: "https://truedelight.co.in/account.html"
        }
      });

      if (error) throw error;

      if (data.session) {
        showAccount(data.user);
      } else {
        showMessage("Account created! Please check your email to verify your account.");
      }

    } else {
      const { data, error } = await supabaseClient.auth.signInWithPassword({
        email,
        password
      });

      if (error) throw error;

      showAccount(data.user);
    }

  } catch (error) {
    showMessage(error.message, true);
  } finally {
    submitBtn.disabled = false;
  }
});

document.getElementById("forgot-password")
  .addEventListener("click", async () => {

    const email = document.getElementById("email").value.trim();

    if (!email) {
      showMessage("Please enter your email address first.", true);
      return;
    }

    const { error } = await supabaseClient.auth.resetPasswordForEmail(
      email,
      {
        redirectTo: "https://truedelight.co.in/account.html"
      }
    );

    if (error) {
      showMessage(error.message, true);
    } else {
      showMessage("Password reset link sent. Please check your email.");
    }
  });

function showAccount(user) {
  authSection.hidden = true;
  accountSection.hidden = false;

  const name = user.user_metadata?.full_name || user.email;

  welcomeMessage.textContent = `Welcome, ${name}!`;
}

document.getElementById("logout-btn")
  .addEventListener("click", async () => {

    const { error } = await supabaseClient.auth.signOut();

    if (error) {
      alert(error.message);
      return;
    }

    accountSection.hidden = true;
    authSection.hidden = false;

    authForm.reset();
    setMode("login");
  });

async function checkSession() {
  const { data, error } = await supabaseClient.auth.getSession();

  if (error) {
    showMessage(error.message, true);
    return;
  }

  if (data.session) {
    showAccount(data.session.user);
  }
}

checkSession();

supabaseClient.auth.onAuthStateChange((event, session) => {
  if (session) {
    showAccount(session.user);
  }
});
