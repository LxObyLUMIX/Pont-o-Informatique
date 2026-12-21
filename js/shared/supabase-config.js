"use strict";

// Configuration Supabase de Pont'o'Informatique

const SUPABASE_URL = "https://owmqocrmlljkvxvhcffz.supabase.co";

const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_CNEyvhZz8wGvoCb2_HpgJA_dZRuQ2IB";

// Vérification de la bibliothèque Supabase
if (!window.supabase) {
  throw new Error("La bibliothèque Supabase n'a pas été chargée.");
}

// Création du client Supabase
window.pontoSupabase = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);
