import { createClient } from "@supabase/supabase-js";
import { supabaseConfig } from "./config";

const { url, anonKey } = supabaseConfig(import.meta.env);

export const supabase = createClient(url, anonKey);

/** Storage 공개 파일을 직접 받을 때 쓰는 주소 */
export const supabaseUrl = url;
