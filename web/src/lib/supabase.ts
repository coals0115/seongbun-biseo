import { createClient } from "@supabase/supabase-js";
import { supabaseConfig } from "./config";

const { url, anonKey } = supabaseConfig(import.meta.env);

export const supabase = createClient(url, anonKey);
