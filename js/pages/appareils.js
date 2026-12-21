"use strict";
(() => {
  const db = window.pontoSupabase;
  if (!db) return;
  const $ = id => document.getElementById(id);
  const fields = ["device", "system", "brand", "model"];
  const form = $("deviceForm"), selector = $("savedDevice");
  if (!form && !selector) return;
  let user, records = [], editing = null;
  const status = msg => { if ($("deviceStatus")) $("deviceStatus").textContent = msg; };
  const details = r => [r.device, r.brand, r.model, r.system].filter(Boolean).join(" · ");
  const label = r => r.nickname ? r.nickname + " — " + details(r) : details(r);
  async function load() {
    const {data, error} = await db.from("client_devices").select("*").eq("user_id", user.id).order("created_at", {ascending:false});
    if (error) throw error;
    records = data || [];
    if (selector) {
      selector.replaceChildren(new Option("Saisir un autre appareil", ""));
      records.forEach(r => selector.add(new Option(label(r), r.id)));
      $("savedDeviceWrap").hidden = !records.length;
    }
    if (form) render();
  }
  function reset() {
    editing = null; form.reset();
    $("deviceFormTitle").textContent = "Ajouter un appareil";
    $("saveDevice").textContent = "Enregistrer";
    $("cancelEdit").hidden = true;
  }
  function render() {
    const list = $("deviceList"); list.replaceChildren();
    if (!records.length) { list.textContent = "Aucun appareil enregistré pour le moment."; return; }
    records.forEach(r => {
      const card = document.createElement("article"); card.className = "device-card";
      const title = document.createElement("strong"); title.textContent = label(r); card.append(title);
      const edit = document.createElement("button"); edit.type = "button"; edit.className = "button button-secondary"; edit.textContent = "Modifier";
      edit.onclick = () => {
        editing = r.id;
        fields.forEach(k => { form.elements[k].value = r[k] || ""; });
        form.elements.nickname.value = r.nickname || "";
        $("deviceFormTitle").textContent = "Modifier l’appareil";
        $("saveDevice").textContent = "Enregistrer les modifications";
        $("cancelEdit").hidden = false; form.scrollIntoView({block:"start"}); $("device").focus();
      };
      const del = document.createElement("button"); del.type = "button"; del.className = "button button-secondary"; del.textContent = "Supprimer";
      del.onclick = async () => {
        if (!confirm("Supprimer cet appareil enregistré ?")) return;
        del.disabled = true;
        try {
          const {error} = await db.from("client_devices").delete().eq("id", r.id).eq("user_id", user.id);
          if (error) throw error;
          if (editing === r.id) reset();
          await load(); status("Appareil supprimé.");
        } catch (_) { status("Impossible de supprimer cet appareil."); del.disabled = false; }
      };
      card.append(edit, del); list.append(card);
    });
  }
  if (selector) selector.addEventListener("change", () => {
    const r = records.find(x => x.id === selector.value);
    if (!r) return;
    fields.forEach(k => { const el = $(k); if (el) { el.value = r[k] || ""; el.dispatchEvent(new Event("change", {bubbles:true})); } });
  });
  if (selector) fields.forEach(k => $(k)?.addEventListener("input", () => { selector.value = ""; }));
  if (form) {
    $("cancelEdit").onclick = reset;
    form.addEventListener("submit", async e => {
      e.preventDefault(); if (!user || !form.reportValidity()) return;
      $("saveDevice").disabled = true;
      const values = Object.fromEntries(fields.map(k => [k, form.elements[k].value.trim() || null]));
      values.nickname = form.elements.nickname.value.trim() || null;
      try {
        const q = editing ? db.from("client_devices").update(values).eq("id", editing).eq("user_id", user.id) : db.from("client_devices").insert({...values, user_id:user.id});
        const {error} = await q; if (error) throw error;
        reset(); await load(); status("Appareil enregistré.");
      } catch (err) {
        console.error("Enregistrement appareil :", err);
        if (err?.code === "PGRST205" || err?.code === "42P01") status("La table des appareils est absente. Exécutez le script SQL supabase-client-devices.sql dans Supabase.");
        else if (err?.code === "42501") status("Accès refusé : vérifiez les autorisations de la table des appareils et votre connexion.");
        else if (err?.message === "Failed to fetch") status("Connexion à Supabase impossible. Vérifiez votre connexion Internet et réessayez.");
        else status("Enregistrement impossible : " + (err?.message || "erreur inconnue") + ". Réessayez ou contactez-nous.");
      }
      finally { $("saveDevice").disabled = false; }
    });
  }
  (async () => {
    try {
      const {data, error} = await db.auth.getSession(); if (error) throw error;
      user = data.session?.user;
      if (!user) {
        if (form) { form.hidden = true; status("Connectez-vous pour gérer vos appareils."); const a = document.createElement("a"); a.href = "connexion.html"; a.textContent = "Se connecter"; $("deviceStatus").append(" ", a); }
        return;
      }
      await load();
    } catch (_) { status("Impossible de charger vos appareils. Vérifiez la configuration Supabase."); }
  })();
})();
