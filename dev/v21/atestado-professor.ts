// atestado-professor: leva o PDF do atestado do professor para a pasta restrita do Google Drive e o devolve a quem pode abrir.
// O banco decide quem pode: fp_pdf_preparar e fp_pdf_ler (Supervisão da unidade e Arthur). Nada fica guardado aqui.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const URL_SB = Deno.env.get("SUPABASE_URL")!, ANON = Deno.env.get("SUPABASE_ANON_KEY")!, SERV = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const CORS = { "Access-Control-Allow-Origin": "https://arthurlirapb.github.io", "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin", "Cache-Control": "no-store" };
const MAX = 8 * 1024 * 1024;
const sai = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const rpc = async (fn: string, args: unknown, apikey: string, tok: string) => {
  const r = await fetch(`${URL_SB}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey, Authorization: `Bearer ${tok}`, "Content-Type": "application/json" }, body: JSON.stringify(args) });
  const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch { /* vazio */ }
  if (!r.ok) throw new Error((j && j.message) || "acesso negado");
  return j;
};
const drive = async (corpo: Record<string, unknown>) => {
  const q = await fetch(`${URL_SB}/rest/v1/habilis_segredos?select=k,v&k=in.(assessoria_drive_url,assessoria_drive_token)`, { headers: { apikey: SERV, Authorization: `Bearer ${SERV}` } });
  if (!q.ok) throw new Error("configuração do Drive indisponível");
  const s = Object.fromEntries((await q.json()).map((x: { k: string; v: string }) => [x.k, x.v]));
  if (!s.assessoria_drive_url) throw new Error("o Google Drive ainda não foi ligado");
  if (!/^https:\/\/script\.google\.com\//.test(s.assessoria_drive_url)) throw new Error("endereço do Drive inválido");
  const r = await fetch(s.assessoria_drive_url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...corpo, tipo: "atestado", codigo: s.assessoria_drive_token }), redirect: "follow", signal: AbortSignal.timeout(90000) });
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { throw new Error("o Google não respondeu como esperado: confira a ligação do Drive"); }
  if (!j.ok) throw new Error(j.erro || "o Google Drive recusou o arquivo");
  return j;
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return sai({ ok: false, erro: "use POST" }, 405);
  const tok = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!tok || tok === ANON) return sai({ ok: false, erro: "entre no Painel" }, 401);
  try {
    if (+(req.headers.get("content-length") || 0) > MAX * 1.4) return sai({ ok: false, erro: "o PDF passa de 8 MB" }, 413);
    const b = await req.json(), g = String(b.grupo || "");
    if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(g)) return sai({ ok: false, erro: "falta inválida" }, 400);
    if (b.abrir) {
      const j = await drive({ ler: await rpc("fp_pdf_ler", { p_grupo: g }, ANON, tok) });
      return new Response(Uint8Array.from(atob(j.pdf), (c) => c.charCodeAt(0)), { headers: { ...CORS, "Content-Type": "application/pdf", "X-Content-Type-Options": "nosniff" } });
    }
    const pdf = String(b.pdf || "");
    if (!pdf.startsWith("JVBERi") || /[^A-Za-z0-9+/=]/.test(pdf)) return sai({ ok: false, erro: "o arquivo não é um PDF" }, 400);
    if (pdf.length > MAX * 1.34) return sai({ ok: false, erro: "o PDF passa de 8 MB" }, 413);
    const p = await rpc("fp_pdf_preparar", { p_grupo: g }, ANON, tok);
    const j = await drive({ turma: p.turma, aluno: p.aluno, arquivo: p.arquivo, antigo: p.antigo || null, pdf });
    if (!j.id) throw new Error("o código do Google está desatualizado: refaça a ligação do Drive");
    await rpc("fp_pdf_marcar", { p_grupo: g, p_file: j.id, p_kb: Math.round(pdf.length * 0.75 / 1024), p_por: p.por }, SERV, SERV);
    return sai({ ok: true });
  } catch (e) { return sai({ ok: false, erro: String((e as Error).message || e) }, 400); }
});
