<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Age gate rules (minimum age, adult threshold, validation) live only in `src/lib/age-gate.ts` and are covered by `src/test/age-gate.test.ts`; why: one source of truth for who may enter.
- `/` is the age-gate welcome screen and `/inicio` is the main site; `/inicio` redirects to `/` when the browser session has no accepted age.

- Illustrations are original SVG code from the connected text model, validated as inert vector geometry in the browser and exported locally as PNG; why: avoid templates and image-generation charges while disclosing normal model quota.
- React export is a sandboxed JSX wrapper around the generated HTML, not a native React rewrite; why: preserve the site's behavior and describe the deliverable honestly.
- The studio's community link lives in the wrapping header, not a draggable overlay; why: keep navigation accessible on tablets.

- Active work indicators render before the reply and plan within each Kero turn; why: keep ongoing work visible above its output without overlays.
