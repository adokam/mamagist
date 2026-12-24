import { Link } from "@tanstack/react-router";
import { ArrowLeft, Baby, Check, Footprints, HeartPulse, Milk, Scale, ShieldAlert, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { SurfaceCard } from "@/components/Cards";
import { useAuth } from "@/features/auth/AuthProvider";
import { cn } from "@/lib/utils";
import {
  addContraction, addFeeding, addKickSession, addWeightEntry, contractionRows,
  createKickSession, DANGER_SYMPTOMS, evaluateDangerSigns, FEEDING_SIDE_LABEL,
  feedingDurationSec, feedingSummary, formatDateKey, formatDateTime, formatDuration,
  formatDurationWords, formatKgChange, formatTime, loadToolEntries, parseContractions,
  parseFeedings, parseKickSessions, parseWeightEntries, saveToolEntries, toDateKey,
  toolMeta, validateWeight, weightChartPoints, weightSummary,
  type Contraction, type Feeding, type FeedingSide, type KickSession, type ToolId, type WeightEntry,
} from "./tools";

const ICONS = { "kick-counter": Footprints, "contraction-counter": HeartPulse, "weight-tracker": Scale, "danger-signs": ShieldAlert, "feeding-tracker": Milk } as const;
const newId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
function useNow(active: boolean) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { if (!active) return; const id = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(id); }, [active]);
  return now;
}
export function ToolsPage({ toolId }: { toolId: ToolId }) {
  const { user } = useAuth(); const meta = toolMeta(toolId); const Icon = ICONS[toolId];
  return <main className="page-shell"><div className="space-y-4">
    <div className="flex items-start gap-3"><Link to="/home" aria-label="Back to Home" className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line bg-card"><ArrowLeft className="h-5 w-5" /></Link>
      <div><span className="grid h-11 w-11 place-items-center rounded-full bg-accent text-ink"><Icon className="h-5 w-5" /></span>
      <h1 className="mt-2 text-[28px] font-extrabold leading-tight">{meta.title}</h1><p className="mt-1 text-base text-muted">{meta.subtitle}</p>
      <p className="mt-1 text-[15px] text-muted">Saved only on this phone.</p></div></div>
    {toolId === "kick-counter" && <KickTool userId={user?.id ?? ""} />}
    {toolId === "contraction-counter" && <ContractionTool userId={user?.id ?? ""} />}
    {toolId === "weight-tracker" && <WeightTool userId={user?.id ?? ""} />}
    {toolId === "danger-signs" && <DangerTool />}
    {toolId === "feeding-tracker" && <FeedingTool userId={user?.id ?? ""} />}
  </div></main>;
}
function BigButton(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...props} className={cn("flex min-h-[52px] w-full items-center justify-center rounded-full bg-primary px-4 text-base font-bold text-primary-contrast disabled:opacity-60", props.className)} />;
}
function Note({ children }: { children: React.ReactNode }) { return <p className="rounded-[16px] bg-surface p-3 text-base leading-relaxed">{children}</p>; }

function KickTool({ userId }: { userId: string }) {
  const [sessions, setSessions] = useState<KickSession[]>(() => loadToolEntries(userId, "kicks", parseKickSessions));
  const [count, setCount] = useState(0); const [started, setStarted] = useState<number | null>(null); const now = useNow(started !== null);
  const save = () => { if (!started) return; const ended = Date.now(); const next = addKickSession(sessions, createKickSession({ id: newId(), count, startedAt: new Date(started).toISOString(), endedAt: new Date(ended).toISOString(), durationSec: (ended-started)/1000 })); setSessions(next); saveToolEntries(userId,"kicks",next); setStarted(null); setCount(0); };
  return <><SurfaceCard><p className="text-center text-[15px] font-semibold text-muted">{started ? `Time ${formatDuration((now-started)/1000)}` : "Tap Start, then tap for each movement"}</p>
    <p className="my-3 text-center text-[56px] font-extrabold leading-none">{count}</p>
    {!started ? <BigButton onClick={() => { setCount(0); setStarted(Date.now()); }}>Start counting</BigButton> : <>
      <button type="button" onClick={() => setCount(c=>c+1)} className="mx-auto grid h-36 w-36 place-items-center rounded-full bg-primary text-lg font-extrabold text-primary-contrast"><span><Footprints className="mx-auto mb-1 h-8 w-8" />Tap kick</span></button>
      <div className="mt-4 grid grid-cols-2 gap-2"><BigButton onClick={save}>Save session</BigButton><BigButton className="border border-line bg-card text-foreground" onClick={() => {setStarted(null);setCount(0);}}>Reset</BigButton></div></>}
    <div className="mt-4"><Note>If baby is moving much less than usual, or movements stop, go to hospital for a check. Do not wait for this counter.</Note></div></SurfaceCard>
    <History title="Past sessions" empty="No saved sessions yet." rows={sessions.map(s=>({id:s.id,main:`${s.count} movements`,sub:`${formatDateTime(s.startedAt)} · ${formatDurationWords(s.durationSec)}`}))} /></>;
}
function ContractionTool({ userId }: { userId: string }) {
  const [items,setItems]=useState<Contraction[]>(()=>loadToolEntries(userId,"contractions",parseContractions));
  const [started,setStarted]=useState<number|null>(null); const now=useNow(started!==null); const rows=contractionRows(items);
  const stop=()=>{if(!started)return;const next=addContraction(items,{id:newId(),startedAt:new Date(started).toISOString(),endedAt:new Date().toISOString()});setItems(next);saveToolEntries(userId,"contractions",next);setStarted(null);};
  return <><SurfaceCard><p className="text-center text-[15px] font-semibold text-muted">{started?"Contraction is happening":"Tap Start when a contraction begins"}</p>
    <p className="my-3 text-center text-[48px] font-extrabold leading-none">{started?formatDuration((now-started)/1000):"0:00"}</p>
    {started?<BigButton onClick={stop}>Stop contraction</BigButton>:<BigButton onClick={()=>setStarted(Date.now())}>Start contraction</BigButton>}
    <div className="mt-4"><Note>Go to hospital if contractions are regular and painful, waters break, there is bleeding, or baby moves less. This tool does not diagnose labour.</Note></div></SurfaceCard>
    <History title="Recent contractions" empty="No contractions saved yet." rows={rows.map(r=>({id:r.contraction.id,main:`${formatTime(r.contraction.startedAt)} · lasted ${formatDurationWords(r.durationSec)}`,sub:r.gapFromPreviousStartSec===null?"First saved contraction":`Gap from last start ${formatDurationWords(r.gapFromPreviousStartSec)} · rest ${formatDurationWords(r.restBeforeSec??0)}`}))} /></>;
}
function WeightTool({ userId }: { userId: string }) {
  const [items,setItems]=useState<WeightEntry[]>(()=>loadToolEntries(userId,"weights",parseWeightEntries));
  const [kg,setKg]=useState(""); const [date,setDate]=useState(()=>toDateKey(new Date())); const [error,setError]=useState("");
  const summary=weightSummary(items); const points=weightChartPoints(items);
  const add=()=>{const v=validateWeight(kg,date,toDateKey(new Date()));if(!v.ok){setError(v.error);return;}const next=addWeightEntry(items,{id:newId(),kg:v.kg,date:v.date});setItems(next);saveToolEntries(userId,"weights",next);setKg("");setError("");};
  const remove=(id:string)=>{const next=items.filter(i=>i.id!==id);setItems(next);saveToolEntries(userId,"weights",next);};
  return <><SurfaceCard><p className="text-base">Type the weight from your antenatal card, clinic visit, or home scale.</p>
    <label className="mt-4 block text-[15px] font-bold">Weight in kg<input inputMode="decimal" value={kg} onChange={e=>setKg(e.target.value)} placeholder="68.5" className="mt-1 h-12 w-full rounded-[16px] border border-line bg-card px-3 text-base" /></label>
    <label className="mt-3 block text-[15px] font-bold">Date<input type="date" value={date} max={toDateKey(new Date())} onChange={e=>setDate(e.target.value)} className="mt-1 h-12 w-full rounded-[16px] border border-line bg-card px-3 text-base" /></label>
    {error&&<p role="alert" className="mt-2 font-semibold">{error}</p>}<div className="mt-4"><BigButton onClick={add}>Save weight</BigButton></div>
    {summary.latest&&<div className="mt-4"><Note>Latest: <strong>{summary.latest.kg.toFixed(1)} kg</strong> on {formatDateKey(summary.latest.date)}.{summary.changeFromFirstKg!==null&&<> Change from first: <strong>{formatKgChange(summary.changeFromFirstKg)}</strong>.</>}</Note></div>}
    {points.length>1&&<svg viewBox="0 0 320 120" className="mt-4 w-full rounded-[16px] bg-surface" role="img" aria-label="Weight graph"><polyline fill="none" stroke="currentColor" strokeWidth="3" className="text-primary" points={points.map(p=>`${p.x},${p.y}`).join(" ")} />{points.map(p=><circle key={p.entry.id} cx={p.x} cy={p.y} r="4" className="fill-primary" />)}</svg>}
    </SurfaceCard>
    <SurfaceCard><h2 className="text-[20px] font-extrabold">Saved weights</h2>{items.length===0?<p className="mt-2 text-muted">No weight saved yet.</p>:<ul className="mt-3 space-y-2">{items.map(i=><li key={i.id} className="flex items-center gap-3 rounded-[16px] bg-surface p-3"><div className="flex-1"><strong>{i.kg.toFixed(1)} kg</strong><p className="text-[15px] text-muted">{formatDateKey(i.date)}</p></div><button type="button" aria-label={`Delete weight ${i.kg} kg`} onClick={()=>remove(i.id)} className="grid h-11 w-11 place-items-center rounded-full bg-card"><Trash2 className="h-5 w-5" /></button></li>)}</ul>}</SurfaceCard></>;
}
function DangerTool() {
  const [selected,setSelected]=useState<Set<string>>(new Set()); const [checked,setChecked]=useState(false);
  const result=useMemo(()=>evaluateDangerSigns(selected),[selected]);
  const toggle=(id:string)=>{setChecked(false);setSelected(prev=>{const next=new Set(prev);next.has(id)?next.delete(id):next.add(id);return next;});};
  const styles={red:"bg-red-100 text-red-950 border-red-300",yellow:"bg-amber-100 text-amber-950 border-amber-300",green:"bg-surface text-foreground border-line"};
  return <SurfaceCard><h2 className="text-[20px] font-extrabold">What are you feeling?</h2><p className="mt-1 text-base text-muted">Tap every sign you have now.</p>
    <div className="mt-4 space-y-2">{DANGER_SYMPTOMS.map(s=>{const on=selected.has(s.id);return <button key={s.id} type="button" aria-pressed={on} onClick={()=>toggle(s.id)} className={cn("flex min-h-12 w-full items-center gap-3 rounded-[16px] border p-3 text-left text-base font-semibold",on?"border-primary bg-surface":"border-line bg-card")}><span className={cn("grid h-6 w-6 shrink-0 place-items-center rounded-md",on?"bg-primary text-primary-contrast":"border border-muted")}>{on&&<Check className="h-4 w-4" />}</span>{s.label}</button>;})}</div>
    <div className="mt-4"><BigButton onClick={()=>setChecked(true)}>Check signs</BigButton></div>
    {checked&&<div role="alert" className={cn("mt-4 rounded-[16px] border p-4",styles[result.level])}><h3 className="text-[20px] font-extrabold">{result.title}</h3><p className="mt-1 text-base leading-relaxed">{result.message}</p></div>}
    <p className="mt-4 text-[15px] text-muted">This checker does not diagnose. If you feel very unwell, get care at once.</p></SurfaceCard>;
}
function FeedingTool({ userId }: { userId: string }) {
  const [items,setItems]=useState<Feeding[]>(()=>loadToolEntries(userId,"feedings",parseFeedings));
  const [active,setActive]=useState<{side:FeedingSide;started:number}|null>(null); const now=useNow(active!==null);
  const summary=feedingSummary(items,new Date());
  const stop=()=>{if(!active)return;const next=addFeeding(items,{id:newId(),side:active.side,startedAt:new Date(active.started).toISOString(),endedAt:new Date().toISOString()});setItems(next);saveToolEntries(userId,"feedings",next);setActive(null);};
  return <><SurfaceCard><div className="flex items-center gap-3"><Baby className="h-6 w-6 text-primary" /><div><p className="font-bold">{summary.lastFeed?`Last feed ${formatTime(summary.lastFeed.startedAt)} · ${FEEDING_SIDE_LABEL[summary.lastFeed.side]}`:"No feed saved yet"}</p><p className="text-[15px] text-muted">Today: {summary.todayCount} feeds · {formatDurationWords(summary.todayDurationSec)}</p></div></div>
    {active?<><p className="my-4 text-center text-[42px] font-extrabold">{formatDuration((now-active.started)/1000)}</p><p className="mb-3 text-center font-bold">{FEEDING_SIDE_LABEL[active.side]}</p><BigButton onClick={stop}>Stop and save feed</BigButton></>:
    <div className="mt-4 grid grid-cols-3 gap-2">{(["left","right","bottle"] as FeedingSide[]).map(side=><button key={side} type="button" onClick={()=>setActive({side,started:Date.now()})} className="min-h-[64px] rounded-[16px] border border-line bg-card px-2 font-bold">{FEEDING_SIDE_LABEL[side]}</button>)}</div>}
    </SurfaceCard><History title="Feed history" empty="No feeds saved yet." rows={items.map(f=>({id:f.id,main:`${FEEDING_SIDE_LABEL[f.side]} · ${formatDurationWords(feedingDurationSec(f))}`,sub:formatDateTime(f.startedAt)}))} /></>;
}
function History({title,empty,rows}:{title:string;empty:string;rows:{id:string;main:string;sub:string}[]}) {
  return <SurfaceCard><h2 className="text-[20px] font-extrabold">{title}</h2>{rows.length===0?<p className="mt-2 text-muted">{empty}</p>:<ul className="mt-3 space-y-2">{rows.slice(0,20).map(r=><li key={r.id} className="rounded-[16px] bg-surface p-3"><p className="font-bold">{r.main}</p><p className="text-[15px] text-muted">{r.sub}</p></li>)}</ul>}</SurfaceCard>;
}
