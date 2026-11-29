import { buildPreviewDoc, type KeroFile } from "@/lib/kero-preview";

const URL = "https://ivbuzkbjwsuiohajeuqo.supabase.co";
const KEY = "sb_publishable_98H0Tdh0kKAW0zRWckIN7A_bFf1bKbL";
const SESSION = "kero-community-session-v1";
const BUCKET = "kero-sites";

type Session = { access_token: string; refresh_token: string; expires_at: number; user: { id: string } };
export type PublishedSite = { id: string; slug: string; owner_id: string; title: string; description: string; files: Array<{path:string;size:number;type:string}>; published_at: string };

function readSession(): Session | null {
  try { const raw = localStorage.getItem(SESSION); return raw ? JSON.parse(raw) as Session : null; } catch { return null; }
}
function saveSession(value: Session) { localStorage.setItem(SESSION, JSON.stringify(value)); }
async function auth(path: string, body: unknown) {
  const response = await fetch(`${URL}/auth/v1/${path}`, { method:"POST", headers:{apikey:KEY,"Content-Type":"application/json"}, body:JSON.stringify(body) });
  const data = await response.json().catch(()=>({}));
  if (!response.ok) throw new Error(data.msg || data.message || "No se pudo iniciar la sesión comunitaria.");
  return data;
}
export async function ensureCommunitySession(): Promise<Session> {
  const current=readSession();
  if(current?.access_token && current.expires_at>Date.now()/1000+90) return current;
  if(current?.refresh_token) {
    try {
      const refreshed=await auth("token?grant_type=refresh_token",{refresh_token:current.refresh_token});
      const next={...refreshed,expires_at:Math.floor(Date.now()/1000)+(refreshed.expires_in??3600)} as Session;
      saveSession(next); return next;
    } catch { localStorage.removeItem(SESSION); }
  }
  const created=await auth("signup",{data:{app:"kero-community"}});
  if(!created.access_token || !created.user?.id) throw new Error("No se creó la sesión. Los inicios de sesión anónimos deben estar habilitados en Supabase.");
  const next={...created,expires_at:Math.floor(Date.now()/1000)+(created.expires_in??3600)} as Session;
  saveSession(next); return next;
}
function headers(token?:string) { return {apikey:KEY,Authorization:`Bearer ${token??KEY}`,"Content-Type":"application/json"}; }
async function fail(response:Response,fallback:string):Promise<never> {
  const data=await response.json().catch(()=>({}));
  throw new Error(data.message||data.error_description||data.error||fallback);
}
export function currentCommunityOwnerId(){ return readSession()?.user?.id??null; }
export function publicSiteUrl(site:Pick<PublishedSite,"owner_id"|"slug">) {
  return `${URL}/storage/v1/object/public/${BUCKET}/${site.owner_id}/${site.slug}/index.html`;
}
export async function listCommunitySites():Promise<PublishedSite[]> {
  const response=await fetch(`${URL}/rest/v1/published_sites?select=id,slug,owner_id,title,description,files,published_at&is_published=eq.true&order=published_at.desc&limit=100`,{headers:headers()});
  if(!response.ok) return fail(response,"No se pudo cargar la comunidad.");
  return await response.json() as PublishedSite[];
}
export async function publishCommunitySite(input:{files:KeroFile[];title:string;description:string;iconDataUrl?:string|null}):Promise<PublishedSite> {
  const session=await ensureCommunitySession();
  const title=input.title.trim().slice(0,80)||"Web creada con Kero";
  const slug=`${title.toLowerCase().normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,36)||"web"}-${crypto.randomUUID().slice(0,8)}`;
  const html=buildPreviewDoc(input.files,{...(input.iconDataUrl ? {iconDataUrl:input.iconDataUrl} : {}),secrets:{}});
  if(!html) throw new Error("No encontré un archivo HTML principal para publicar.");
  if(new Blob([html]).size>15*1024*1024) throw new Error("La web supera el límite de 15 MB.");
  const path=`${session.user.id}/${slug}/index.html`;
  const encoded=path.split("/").map(encodeURIComponent).join("/");
  const upload=await fetch(`${URL}/storage/v1/object/${BUCKET}/${encoded}`,{method:"POST",headers:{apikey:KEY,Authorization:`Bearer ${session.access_token}`,"Content-Type":"text/html;charset=utf-8","x-upsert":"false"},body:new Blob([html],{type:"text/html;charset=utf-8"})});
  if(!upload.ok) return fail(upload,"No se pudo guardar la web.");
  const row={slug,owner_id:session.user.id,title,description:input.description.trim().slice(0,280),entry_path:"index.html",files:input.files.map(f=>({path:f.path,size:new Blob([f.content]).size,type:f.path.endsWith(".css")?"text/css":f.path.endsWith(".js")?"text/javascript":"text/html"})),is_published:true};
  const insert=await fetch(`${URL}/rest/v1/published_sites?select=id,slug,owner_id,title,description,files,published_at`,{method:"POST",headers:{...headers(session.access_token),Prefer:"return=representation"},body:JSON.stringify(row)});
  if(!insert.ok) {
    await fetch(`${URL}/storage/v1/object/${BUCKET}/${encoded}`,{method:"DELETE",headers:{apikey:KEY,Authorization:`Bearer ${session.access_token}`}}).catch(()=>undefined);
    return fail(insert,"No se pudo registrar la publicación.");
  }
  const rows=await insert.json() as PublishedSite[];
  if(!rows[0]) throw new Error("No se recibió el enlace de la publicación.");
  return rows[0];
}
export async function unpublishCommunitySite(site:PublishedSite) {
  const session=await ensureCommunitySession();
  if(site.owner_id!==session.user.id) throw new Error("Solo puedes retirar tus propias publicaciones.");
  const row=await fetch(`${URL}/rest/v1/published_sites?id=eq.${encodeURIComponent(site.id)}`,{method:"DELETE",headers:{...headers(session.access_token),Prefer:"return=minimal"}});
  if(!row.ok) return fail(row,"No se pudo retirar la publicación.");
  const path=`${site.owner_id}/${site.slug}/index.html`.split("/").map(encodeURIComponent).join("/");
  const file=await fetch(`${URL}/storage/v1/object/${BUCKET}/${path}`,{method:"DELETE",headers:{apikey:KEY,Authorization:`Bearer ${session.access_token}`}});
  if(!file.ok && file.status!==404) return fail(file,"Se retiró la ficha, pero no se pudo borrar el archivo.");
}
