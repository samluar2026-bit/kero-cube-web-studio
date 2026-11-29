import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, ExternalLink, Globe, RefreshCw, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { currentCommunityOwnerId, listCommunitySites, publicSiteUrl, unpublishCommunitySite, type PublishedSite } from "@/lib/kero-community";

export const Route = createFileRoute("/community")({
  head: () => ({ meta: [{ title: "Comunidad Kero" }, { name: "description", content: "Webs publicadas por la comunidad Kero." }, { property: "og:title", content: "Comunidad Kero — Webs publicadas" }, { property: "og:description", content: "Explora webs compartidas voluntariamente por la comunidad Kero." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: CommunityPage,
});

function CommunityPage() {
  const [sites,setSites]=useState<PublishedSite[]>([]);
  const [ownerId,setOwnerId]=useState<string|null>(null);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState<string|null>(null);
  const [removing,setRemoving]=useState<string|null>(null);
  const [previewSite,setPreviewSite]=useState<PublishedSite|null>(null);

  async function load() {
    setLoading(true); setError(null);
    try { setSites(await listCommunitySites()); setOwnerId(currentCommunityOwnerId()); }
    catch(e) { setError(e instanceof Error?e.message:"No se pudo cargar la comunidad."); }
    finally { setLoading(false); }
  }
  useEffect(()=>{ void load(); },[]);

  async function remove(site:PublishedSite) {
    if(!window.confirm(`¿Retirar "${site.title}" de la comunidad?`)) return;
    setRemoving(site.id); setError(null);
    try { await unpublishCommunitySite(site); setSites(items=>items.filter(item=>item.id!==site.id)); }
    catch(e) { setError(e instanceof Error?e.message:"No se pudo retirar la publicación."); }
    finally { setRemoving(null); }
  }

  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b bg-background/95 px-4 backdrop-blur">
        <Button asChild variant="ghost" size="sm"><Link to="/kero"><ArrowLeft className="mr-2 h-4 w-4"/>Volver a Kero</Link></Button>
        <div className="flex items-center gap-2 text-sm font-semibold"><Globe className="h-4 w-4 text-primary"/> Comunidad Kero</div>
        <Button variant="outline" size="sm" onClick={()=>void load()} disabled={loading}><RefreshCw className={`mr-1 h-4 w-4 ${loading?"animate-spin":""}`}/>Actualizar</Button>
      </header>
      <section className="mx-auto max-w-5xl px-4 py-8">
        <div className="mb-7">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">KERO COMMUNITY</p>
          <h1 className="mt-2 text-3xl font-bold">Webs de la comunidad</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">Explora y prueba las webs que otras personas han decidido publicar. Solo aparecen aquí las que se comparten voluntariamente.</p>
        </div>
        {error&&<p role="alert" className="mb-4 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}
        {loading?<div className="py-16 text-center text-sm text-muted-foreground">Cargando publicaciones…</div>:sites.length===0?<div className="rounded-2xl border border-dashed p-12 text-center"><Globe className="mx-auto h-10 w-10 text-muted-foreground"/><h2 className="mt-4 font-semibold">Todavía no hay webs publicadas</h2><p className="mt-1 text-sm text-muted-foreground">Cuando alguien pulse Publicar en Kero, su web aparecerá aquí.</p></div>:<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {sites.map(site=><article key={site.id} className="flex min-w-0 flex-col rounded-xl border bg-card p-4 shadow-sm">
            <div className="flex items-start justify-between gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary"><Globe className="h-5 w-5"/></div><span className="text-[11px] text-muted-foreground">{new Date(site.published_at).toLocaleDateString()}</span></div>
            <h2 className="mt-4 truncate font-semibold">{site.title}</h2>
            <p className="mt-1 min-h-10 line-clamp-2 text-sm text-muted-foreground">{site.description||"Web publicada con Kero."}</p>
            <div className="mt-4 flex gap-2">
              <Button className="flex-1" onClick={()=>setPreviewSite(site)}>Probar web <ExternalLink className="ml-2 h-4 w-4"/></Button>
              {ownerId===site.owner_id&&<Button variant="outline" size="icon" aria-label="Retirar publicación" title="Retirar publicación" disabled={removing===site.id} onClick={()=>void remove(site)}><Trash2 className="h-4 w-4"/></Button>}
            </div>
          </article>)}
        </div>}
      </section>
      {previewSite&&<div className="fixed inset-0 z-50 flex flex-col bg-background/95 p-2 backdrop-blur-sm sm:p-5" role="dialog" aria-modal="true" aria-label={`Vista previa de ${previewSite.title}`}>
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 border-b pb-3">
          <div className="min-w-0"><h2 className="truncate font-semibold">{previewSite.title}</h2><p className="text-xs text-muted-foreground">Vista aislada y protegida</p></div>
          <Button variant="outline" size="sm" onClick={()=>setPreviewSite(null)}><X className="mr-1 h-4 w-4"/>Cerrar</Button>
        </div>
        <iframe className="mx-auto mt-3 h-full w-full max-w-6xl flex-1 rounded-xl border bg-white" title={`Web publicada: ${previewSite.title}`} src={publicSiteUrl(previewSite)} sandbox="allow-scripts allow-forms" referrerPolicy="no-referrer" />
      </div>}
    </main>
  );
}
