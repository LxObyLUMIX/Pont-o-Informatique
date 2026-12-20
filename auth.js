"use strict";

(() => {
  const supabase = window.pontoSupabase;

  if (!supabase) {
    console.error("Configuration Supabase introuvable.");
    return;
  }

  const loginButton = document.querySelector("#googleLoginButton");
  const message = document.querySelector("#authMessage");

  const clientPage = new URL("espace-client.html", window.location.href);
  const adminPage = new URL("administration.html", window.location.href);

  function showMessage(text) {
    if (message) message.textContent = text;
  }

  async function redirectUser(user) {
    showMessage("Vérification de votre compte...");

    const { data, error } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (error || !data) {
      console.error("Erreur de récupération du profil :", error);
      showMessage(
        "Votre profil n'est pas encore disponible. Réessayez dans quelques instants."
      );
      return;
    }

    if (data.role === "admin") {
      window.location.replace(adminPage.href);
      return;
    }

    window.location.replace(clientPage.href);
  }

  async function checkExistingSession() {
    const { data, error } = await supabase.auth.getSession();

    if (error) {
      console.error(error);
      showMessage("Impossible de vérifier votre connexion.");
      return;
    }

    if (data.session?.user) {
      await redirectUser(data.session.user);
    }
  }

  async function loginWithGoogle() {
    if (!loginButton) return;

    loginButton.disabled = true;
    showMessage("Connexion à Google...");

    const redirectUrl = new URL("connexion.html", window.location.href);

    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: redirectUrl.href
      }
    });

    if (error) {
      console.error("Erreur Google OAuth :", error);
      showMessage("La connexion a échoué. Veuillez réessayer.");
      loginButton.disabled = false;
    }
  }

  if (loginButton) {
    loginButton.addEventListener("click", loginWithGoogle);
    checkExistingSession();
  }

  supabase.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_IN" && session?.user && loginButton) {
      redirectUser(session.user);
    }
  });
})();
