import { waitUntil } from "@vercel/functions";
import { createHandler } from "../supabase/functions/aceil-ai-scan/handler.mjs";
// This public anon key is already present in the browser bundle. No service role.
const root="https://twuvpnxkfmpbzoprcgyd.supabase.co",anon="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR3dXZwbnhrZm1wYnpvcHJjZ3lkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE4OTA4ODAsImV4cCI6MjA5NzQ2Njg4MH0.UjdmQ2_bhwDEOpo8sCsf4kxVIwp1avrvt-xpVp6j2uk";
const env=name=>name==="SUPABASE_URL"?root:name==="SUPABASE_ANON_KEY"?anon:process.env[name];
export default {fetch:createHandler({env,waitUntil,runtime:"vercel"})};
