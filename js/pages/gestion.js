"use strict";
(() => {
  const db = window.pontoSupabase;
  const $ = id => document.getElementById(id);
  const admin = document.body.dataset.management === "admin";
  const msg = text => { $("gestionMessage").textContent = text; };
  const date = value => new Intl.DateTimeFormat("fr-FR", {dateStyle:"medium", timeStyle:"short"}).format(new Date(value));
  const labels = {pending:"En attente",accepted:"Confirmé",cancelled:"Annulé",completed:"Terminé"};
  const fail = (error) => {
    const code=error?.code;
    const hints={
      "42P01":"Une table de rendez-vous est absente dans Supabase.",
      "42883":"Une fonction de rendez-vous est absente dans Supabase.",
      "42501":"Accès refusé par Supabase : vérifiez les droits du compte administrateur.",
      "23505":"Ce créneau existe déjà ou est déjà réservé.",
      "PGRST202":"Une fonction de rendez-vous est introuvable dans Supabase.",
      "PGRST205":"Une table de rendez-vous est introuvable dans Supabase.",
      "PGRST204":"Une colonne attendue est absente dans Supabase."
    };
    msg(hints[code] ? hints[code]+(code==="23505"?"":" Vérifiez la migration docs/supabase-appointments.sql.") :
      "Impossible de terminer cette action. "+(code?"Code : "+code+". ":"")+"Vérifiez votre connexion et la configuration Supabase.");
    if(error) console.error("Gestion des rendez-vous :",error);
  };
  const node = (tag, text) => { const el = document.createElement(tag); el.textContent = text; return el; };
  const row = (parent, text) => { const el = document.createElement("div"); el.className = "gestion-row"; el.append(node("span",text)); parent.append(el); return el; };
  const button = (parent, text, action) => {
    const b = node("button",text); b.type="button"; b.className="button button-secondary";
    b.addEventListener("click", async () => { b.disabled=true; try { await action(); } catch (error) { fail(error); } finally { b.disabled=false; } });
    parent.append(b);
  };
  async function query(promise) { const {data,error} = await promise; if(error) throw error; return data; }
  async function services() {
    const list=$("serviceList"); list.replaceChildren();
    const data=await query(db.from("ponto_services").select("*").order("title"));
    if (!data.length) list.append(node("p","Aucune prestation disponible pour le moment."));
    data.forEach(s => {
      const r=row(list,s.title+" — "+s.description+(s.price?" · "+s.price:"")+(admin&&!s.active?" (masquée)":""));
      if(admin) button(r,"Modifier",() => {
        $("serviceId").value=s.id; $("serviceTitle").value=s.title; $("serviceDescription").value=s.description;
        $("servicePrice").value=s.price; $("serviceActive").checked=s.active; $("serviceTitle").focus();
      });
    });
  }
  async function bookings(user) {
    const list=$("bookingList"); list.replaceChildren();
    if(!user) { list.append(node("p","Connectez-vous pour retrouver vos rendez-vous.")); return; }
    let q=db.from("ponto_bookings").select("id,user_id,status,created_at,ponto_slots(starts_at)").order("created_at",{ascending:false});
    if(!admin) q=q.eq("user_id",user.id);
    const data=await query(q);
    if(!data.length) list.append(node("p","Aucun rendez-vous pour le moment."));
    data.forEach(b => {
      const r=row(list,(b.ponto_slots?date(b.ponto_slots.starts_at):"Créneau")+" · "+(labels[b.status]||b.status)+" · "+b.id.slice(0,8)+(admin?" · Compte "+b.user_id:""));
      if(admin) {
        const select=document.createElement("select"); select.setAttribute("aria-label","Statut du rendez-vous "+b.id);
        Object.entries(labels).forEach(([v,l])=>{const o=node("option",l);o.value=v;o.selected=v===b.status;select.append(o);});
        select.addEventListener("change",async()=>{select.disabled=true;try{await query(db.from("ponto_bookings").update({status:select.value}).eq("id",b.id));msg("Statut mis à jour.");await bookings(user);}catch(_){select.value=b.status;fail();}finally{select.disabled=false;}});
        r.append(select);
      }
    });
  }
  async function slots() {
    if(admin) {
      const list=$("slotList"); list.replaceChildren();
      const data=await query(db.from("ponto_slots").select("*").gte("starts_at",new Date().toISOString()).order("starts_at"));
      if(!data.length) list.append(node("p","Aucun créneau futur."));
      data.forEach(s=>{
        const r=row(list,date(s.starts_at)+(s.enabled?" · Ouvert":" · Fermé"));
        button(r,s.enabled?"Fermer":"Ouvrir",async()=>{await query(db.from("ponto_slots").update({enabled:!s.enabled}).eq("id",s.id));await slots();});
      });
    } else {
      const select=$("slotSelect"); select.replaceChildren();
      const data=await query(db.rpc("ponto_available_slots"));
      const placeholder=node("option",data.length?"Choisir un créneau":"Aucun créneau disponible");placeholder.value="";select.append(placeholder);
      data.forEach(s=>{const o=node("option",date(s.starts_at));o.value=s.id;select.append(o);});
    }
  }
  async function init() {
    if(!db) { fail(); return; }
    const {data,error}=await db.auth.getUser();
    const user=error?null:data.user;
    if(admin) {
      if(!user) { msg("Connectez-vous à un compte administrateur."); return; }
      const profile=await query(db.from("profiles").select("role").eq("id",user.id).single());
      if(profile?.role!=="admin") { msg("Accès réservé à l’administration."); return; }
      $("gestionContent").hidden=false;
      const localDay = d => { const x=new Date(d); return x.getFullYear()+"-"+String(x.getMonth()+1).padStart(2,"0")+"-"+String(x.getDate()).padStart(2,"0"); };
      const today=localDay(new Date());
      $("bulkStart").value=today; $("bulkEnd").value=today;
      $("blockStart").value=today; $("blockEnd").value=today;
      $("allDays").onclick=()=>document.querySelectorAll("#bulkDays input").forEach(x=>x.checked=true);
      $("sixMonths").onclick=()=>{ const d=new Date($("bulkStart").value+"T12:00:00"); if(!Number.isFinite(d.getTime()))return; d.setMonth(d.getMonth()+6); $("bulkEnd").value=localDay(d); };
      const range=(a,b)=>{ const start=new Date(a+"T00:00:00"), end=new Date(b+"T00:00:00"); if(!Number.isFinite(start.getTime())||!Number.isFinite(end.getTime())||end<start||end-start>367*86400000)throw Error("Choisissez une période valide de 12 mois maximum."); return [start,end]; };
      const busy=async (button, action)=>{button.disabled=true;try{await action();}catch(e){if(e.code)fail(e);else msg(e.message||"Une erreur est survenue.");}finally{button.disabled=false;}};
      $("bulkSlots").addEventListener("submit",e=>{e.preventDefault();busy(e.submitter,async()=>{
        const [start,end]=range($("bulkStart").value,$("bulkEnd").value);
        const days=new Set([...document.querySelectorAll("#bulkDays input:checked")].map(x=>Number(x.value)));
        const minutes=t=>{const [h,m]=t.split(":").map(Number);return h*60+m;};
        const from=minutes($("bulkFrom").value), to=minutes($("bulkTo").value), step=Number($("bulkStep").value);
        if(!days.size||!Number.isFinite(from)||!Number.isFinite(to)||to<=from)throw Error("Choisissez des jours et des horaires valides.");
        const entries=[]; const now=new Date();
        for(let d=new Date(start);d<=end;d.setDate(d.getDate()+1)){
          if(!days.has(d.getDay()))continue;
          for(let m=from;m+step<=to;m+=step){const t=new Date(d);t.setHours(Math.floor(m/60),m%60,0,0);if(t>now)entries.push({starts_at:t.toISOString()});}
        }
        if(!entries.length)throw Error("Aucun créneau futur pour cette sélection.");
        if(!confirm("Créer jusqu’à "+entries.length+" créneaux ? Les créneaux existants seront conservés."))return;
        for(let i=0;i<entries.length;i+=200)await query(db.from("ponto_slots").upsert(entries.slice(i,i+200),{onConflict:"starts_at",ignoreDuplicates:true}));
        msg("Créneaux générés ; les doublons existants sont conservés.");await slots();
      });});
      const block=async enabled=>{
        const [start,end]=range($("blockStart").value,$("blockEnd").value);
        end.setDate(end.getDate()+1);
        if(!confirm((enabled?"Réouvrir":"Bloquer")+" les créneaux de cette période ?"))return;
        await query(db.from("ponto_slots").update({enabled}).gte("starts_at",start.toISOString()).lt("starts_at",end.toISOString()).gt("starts_at",new Date().toISOString()));
        msg(enabled?"Période réouverte.":"Période bloquée.");await slots();
      };
      $("blockSlots").addEventListener("submit",e=>{e.preventDefault();busy(e.submitter,()=>block(false));});
      $("unblockSlots").onclick=e=>{if($("blockSlots").reportValidity())busy(e.currentTarget,()=>block(true));};
      $("slotForm").addEventListener("submit",async e=>{
        e.preventDefault(); const b=e.submitter; if(b)b.disabled=true;
        try { const d=new Date($("slotDate").value); if(!Number.isFinite(d.getTime())||d<=new Date()) throw Error();
          await query(db.from("ponto_slots").insert({starts_at:d.toISOString()})); $("slotForm").reset();msg("Créneau ajouté.");await slots();
        } catch(error){fail(error);} finally{if(b)b.disabled=false;}
      });
      $("resetService").addEventListener("click",()=>{$("serviceForm").reset();$("serviceId").value="";});
      $("serviceForm").addEventListener("submit",async e=>{
        e.preventDefault();const b=e.submitter;if(b)b.disabled=true;
        try{const id=$("serviceId").value;const value={title:$("serviceTitle").value.trim(),description:$("serviceDescription").value.trim(),price:$("servicePrice").value.trim(),active:$("serviceActive").checked};
          if(!value.title||!value.description) throw Error();
          await query(id?db.from("ponto_services").update(value).eq("id",id):db.from("ponto_services").insert(value));
          $("serviceForm").reset();$("serviceId").value="";msg("Prestation enregistrée.");await services();
        }catch(error){fail(error);}finally{if(b)b.disabled=false;}
      });
    } else {
      $("bookingForm").addEventListener("submit",async e=>{
        e.preventDefault(); if(!user){msg("Connectez-vous avant de demander un rendez-vous.");return;}
        const b=e.submitter;if(b)b.disabled=true;
        try{await query(db.rpc("ponto_book_slot",{p_slot:$("slotSelect").value}));msg("Demande envoyée, en attente de confirmation.");await slots();await bookings(user);}
        catch(error){fail(error);try{await slots();}catch(_){}}
        finally{if(b)b.disabled=false;}
      });
    }
    await Promise.all([services(),slots(),bookings(user)]);
    if(admin)msg("Gestion prête.");
  }
  init().catch(fail);
})();
