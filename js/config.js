// Supabase connection. The publishable key is safe to expose: Row Level Security protects the data.
const SB_URL = 'https://oywpagnvdmxouybcgvml.supabase.co';
const SB_KEY = 'sb_publishable_-OiaDXonF9UtUTmx-AP-pw_niaFXdzo';
const sb = supabase.createClient(SB_URL, SB_KEY);
