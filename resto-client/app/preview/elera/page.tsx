/**
 * Theme C preview — **Elera Soft**.
 *
 * Floating rounded cards on white canvas. Mint-green primary, pastel chart
 * accents (yellow/pink/blue/orange/purple). System-ui typography. Tinted
 * square icon tiles inside rounded-2xl card containers. Pill status badges.
 *
 * Sidebar is light with a pill-shaped mint active state.
 *
 * This page is a DEMO. Deleted once a theme is chosen.
 */
import * as React from "react"

import {
  EleraShell,
  EleraCard,
  EleraPill,
  TileIcon,
  Money,
  PinIcon,
  UsersIcon,
  StethIcon,
  SyringeIcon,
  CalendarIcon,
  ChartIcon,
  TaskIcon,
} from "@/components/dashboard/elera-shell"
import {
  MOCK_KPIS,
  MOCK_MENU,
  MOCK_ORDERS,
  type MenuItem,
  type OrderRow,
} from "../_components/preview-data"

// ────────────────────────────────────────────────────────────────────────
// ORDER STATUS MAPPING
// ────────────────────────────────────────────────────────────────────────

const ORDER_STATUS_TONE: Record<
  OrderRow["status"],
  "neutral" | "success" | "warning" | "destructive" | "info"
> = {
  new: "info",
  preparing: "warning",
  ready: "success",
  served: "neutral",
  paid: "neutral",
  void: "destructive",
}

// ────────────────────────────────────────────────────────────────────────
// PIE / BAR primitives — pure CSS, no chart lib needed for previews
// ────────────────────────────────────────────────────────────────────────

function Bar({
  height,
  tone = "muted",
}: {
  height: number // 0..100
  tone?: "muted" | "primary"
}) {
  return (
    <div
      className="w-7 rounded-md"
      style={{
        height: `${height}px`,
        background:
          tone === "primary"
            ? "var(--primary)"
            : "color-mix(in oklch, var(--foreground) 8%, transparent)",
      }}
    />
  )
}

// Pure CSS donut for the "Daily Caseload" feel — pastel concentric rings
function Pie({ share, color }: { share: number; color: string }) {
  return (
    <div
      className="rounded-full grid place-items-center"
      style={{
        width: 120,
        height: 120,
        background: `conic-gradient(${color} ${share * 360}deg, color-mix(in oklch, var(--foreground) 8%, transparent) 0deg)`,
      }}
    >
      <div className="size-[88px] rounded-full bg-card" />
    </div>
  )
}

// ────────────────────────────────────────────────────────────────────────
// NAV
// ────────────────────────────────────────────────────────────────────────

const NAV = [
  { label: "Dashboard", section: "Operations" },
  { label: "Patient Flow", section: "Operations" },
  { label: "Scheduling", section: "Operations", badge: 10 },
  { label: "Message", section: "Operations", disabled: true },
  { label: "Elera AI", section: "Clinical AI" },
  { label: "Patients", section: "Clinical" },
  { label: "Pharmacy & Labs", section: "Clinical" },
  { label: "Billing & Claims", section: "Revenue", badge: 12 },
  { label: "Reports", section: "Revenue", active: true, badge: 5 },
  { label: "Staff", section: "People" },
  { label: "Pro", section: "Account" },
  { label: "Help", section: "Account" },
  { label: "Settings", section: "Account" },
]

// ────────────────────────────────────────────────────────────────────────
// OVERVIEW — Mirrors the "Monday, April 20" dashboard from the screenshots
// ────────────────────────────────────────────────────────────────────────

function OverviewContent() {
  return (
    <div className="pt-2 space-y-5">
      {/* KPI strip — 4 cards in a row (matches Elera layout) */}
      <div className="grid grid-cols-4 gap-4">
        <KpiCard
          icon={<Money />}
          iconTone="muted"
          label="Gross Revenue"
          value="$148,750"
          delta="+31%"
          deltaTone="up"
        />
        <KpiCard
          icon={<PinIcon />}
          iconTone="muted"
          label="Room Occupancy"
          value={
            <>
              60<span className="text-muted-foreground text-[18px]">/100</span>
            </>
          }
          delta="−5%"
          deltaTone="down"
        />
        <KpiCard
          icon={<UsersIcon />}
          iconTone="muted"
          label="Seen vs Scheduled"
          value={
            <>
              32<span className="text-muted-foreground text-[18px]">/142</span>
            </>
          }
          delta={null}
        />
        <KpiCard
          icon={<StethIcon />}
          iconTone="muted"
          label="Staff Utilization"
          value={
            <>
              80<span className="text-muted-foreground text-[18px]">/100</span>
              <span className="ml-2 text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-warning/15 text-warning align-middle">
                OT
              </span>
            </>
          }
          delta={null}
        />
      </div>

      {/* 2-col grid: Live Occupancy + Peak Activity */}
      <div className="grid grid-cols-3 gap-4">
        <EleraCard className="col-span-2 p-5">
          <CardHeader
            icon={<UsersIcon />}
            title="Live Occupancy"
            badge="15"
            meta="8 in Triage, 7 in Treatment"
          />
          <table className="w-full mt-2 text-[13px]">
            <thead>
              <tr className="text-[11px] text-muted-foreground font-medium">
                <th className="text-left font-medium pb-3 pt-2">Patient</th>
                <th className="text-left font-medium pb-3 pt-2">Reason</th>
                <th className="text-left font-medium pb-3 pt-2">Assignee</th>
                <th className="text-left font-medium pb-3 pt-2">Status</th>
                <th className="text-left font-medium pb-3 pt-2">Room</th>
              </tr>
            </thead>
            <tbody>
              {[
                { initials: "A", name: "Anya K, 44M", reason: "Sprained Wrist", doc: "Dr. Ramirez", status: "In Treatment" as const, room: "20A", tone: "info" as const },
                { initials: "N", name: "Nazmi J, 22M", reason: "Fungal Infection", doc: "Dr. Patel", status: "In Treatment" as const, room: "21C", tone: "info" as const },
                { initials: "M", name: "Meya L, 67F", reason: "Stomach Ache", doc: "Dr. Laura", status: "Waiting" as const, room: "22B", tone: "success" as const },
                { initials: "E", name: "Elle S, 33F", reason: "Muscle Strain", doc: "Dr. Aris", status: "Waiting" as const, room: "23D", tone: "success" as const },
                { initials: "D", name: "David M, 51M", reason: "Coughing", doc: "Dr. Lopez", status: "Completed" as const, room: "24E", tone: "neutral" as const },
                { initials: "F", name: "Finn P, 88M", reason: "Allergy", doc: "Dr. Chen", status: "Completed" as const, room: "22B", tone: "neutral" as const },
              ].map((r, i) => (
                <tr key={r.name} className={i < 5 ? "border-b border-border" : ""}>
                  <td className="py-2.5 pr-3">
                    <div className="flex items-center gap-2.5">
                      <div className="size-7 rounded-full bg-primary/20 text-primary grid place-items-center text-[11px] font-semibold">
                        {r.initials}
                      </div>
                      <span>{r.name}</span>
                    </div>
                  </td>
                  <td className="py-2.5 pr-3 text-foreground">{r.reason}</td>
                  <td className="py-2.5 pr-3 text-foreground">
                    <div className="flex items-center gap-2">
                      <div className="size-6 rounded-full bg-gradient-to-br from-amber-300 to-orange-400" />
                      <span>{r.doc}</span>
                    </div>
                  </td>
                  <td className="py-2.5 pr-3">
                    <EleraPill tone={r.tone}>{r.status}</EleraPill>
                  </td>
                  <td className="py-2.5 text-foreground">{r.room}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </EleraCard>

        <EleraCard className="col-span-1 p-5">
          <CardHeader icon={<ChartIcon />} title="Peak Activity Times Today" />
          <div className="grid grid-cols-3 gap-2 mt-3 text-center">
            <MiniStat value="12 mins" label="Avg. wait time" tone="primary" />
            <MiniStat value="32/142" label="Total patients today" tone="primary" />
            <MiniStat value="32 mins" label="Avg. treatment time" tone="primary" />
          </div>
          {/* Bar chart */}
          <div className="mt-5 h-32 flex items-end justify-between gap-2 px-1">
            {[
              { h: 18, primary: false },
              { h: 38, primary: false },
              { h: 86, primary: false },
              { h: 30, primary: false },
              { h: 70, primary: true },
              { h: 76, primary: false },
              { h: 32, primary: false },
            ].map((b, i) => (
              <div key={i} className="flex flex-col items-center gap-1.5">
                <Bar height={b.h} tone={b.primary ? "primary" : "muted"} />
                <div className="text-[9px] text-muted-foreground">
                  {["8 am", "10 am", "12 am", "2 pm", "4 pm", "6 pm", "8 pm"][i]}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2">
            <div className="h-1 flex-1 rounded-full bg-gradient-to-r from-primary to-primary/30" />
          </div>
          <div className="mt-1 flex items-center justify-between text-[10px] text-muted-foreground">
            <span>Less busy</span>
            <span>Busy</span>
          </div>
        </EleraCard>
      </div>

      {/* 3-col grid: April Patient Volume, Daily Caseload, Staff Tasks */}
      <div className="grid grid-cols-3 gap-4">
        {/* Dark calendar card (matches screenshot) */}
        <div className="rounded-2xl bg-[#1f1d24] text-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <TileIcon tone="primary">
                <CalendarIcon className="text-primary" />
              </TileIcon>
              <div className="text-[15px] font-semibold">April Patient Volume</div>
            </div>
            <div className="text-muted-foreground">···</div>
          </div>
          <div className="grid grid-cols-7 gap-2 text-[10px] text-muted-foreground text-center mb-2">
            {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
              <div key={i}>{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-2 text-[12px] text-center">
            {[
              { v: "", dim: true },
              { v: "", dim: true },
              { v: "12", dim: false },
              { v: "49", dim: false },
              { v: "41", dim: false },
              { v: "✓", dim: false, primary: true },
              { v: "", dim: true },
              { v: "12", dim: false },
              { v: "45", dim: false },
              { v: "", dim: false, hatch: true },
              { v: "✓", dim: false, primary: true },
              { v: "✓", dim: false, primary: true },
              { v: "", dim: false, hatch: true },
              { v: "✓", dim: false, primary: true },
              { v: "29", dim: false },
              { v: "✓", dim: false, primary: true },
              { v: "15", dim: false },
              { v: "✓", dim: false, primary: true },
              { v: "✓", dim: false, primary: true },
              { v: "", dim: false, hatch: true },
              { v: "2", dim: false },
              { v: "32", dim: false },
              { v: "✓", dim: false, primary: true },
              { v: "51", dim: false },
              { v: "✓", dim: false, primary: true },
              { v: "", dim: false, hatch: true },
              { v: "32", dim: false, highlight: true },
              { v: "", dim: true },
              { v: "", dim: true },
              { v: "", dim: true },
              { v: "", dim: true },
              { v: "", dim: true },
              { v: "", dim: true },
              { v: "", dim: true },
            ].map((c, i) => (
              <div
                key={i}
                className={
                  "size-8 rounded-full grid place-items-center " +
                  (c.dim ? "opacity-0" : "") +
                  (c.highlight ? " bg-primary text-[#1f1d24] font-semibold" : "") +
                  (c.primary && !c.highlight ? " bg-primary/20 text-primary" : "") +
                  (c.hatch
                    ? " bg-[repeating-linear-gradient(45deg,#3a3744_0,#3a3744_3px,#2c2a32_3px,#2c2a32_6px)] text-muted-foreground"
                    : "")
                }
              >
                {c.v}
              </div>
            ))}
          </div>
        </div>

        <EleraCard className="p-5">
          <CardHeader icon={<SyringeIcon />} title="Daily Caseload" />
          <div className="flex items-center justify-center my-4 gap-2">
            <Pie share={0.48} color="var(--accent)" />
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2 text-[12px]">
                <div className="size-7 rounded-full bg-pink-200" />
                <div>
                  <div className="font-semibold">15%</div>
                  <div className="text-muted-foreground text-[10px]">
                    Emergency
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 text-[12px]">
                <div className="size-7 rounded-full bg-sky-200" />
                <div>
                  <div className="font-semibold">8%</div>
                  <div className="text-muted-foreground text-[10px]">
                    Chronic
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 text-[12px]">
                <div className="size-7 rounded-full bg-amber-200" />
                <div>
                  <div className="font-semibold">3%</div>
                  <div className="text-muted-foreground text-[10px]">
                    Check-up
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 mt-2 text-[12px]">
            <div className="flex items-center gap-2">
              <span className="size-1.5 rounded-full bg-primary" />
              Checkup
            </div>
            <div className="flex items-center gap-2">
              <span className="size-1.5 rounded-full bg-destructive" />
              Emergency
            </div>
            <div className="flex items-center gap-2">
              <span className="size-1.5 rounded-full bg-info" />
              Chronic
            </div>
            <div className="flex items-center gap-2">
              <span className="size-1.5 rounded-full bg-warning" />
              Check-up
            </div>
          </div>
        </EleraCard>

        <EleraCard className="p-5">
          <CardHeader
            icon={<TaskIcon />}
            title="Staff Tasks & Authorizations"
            badge="12"
          />
          <ul className="mt-2 space-y-3">
            {[
              {
                title: "Appeal denied claim",
                meta: "$4,280 · BlueCross · 6 days left",
                action: "Appeal",
                actionTone: "muted" as const,
              },
              {
                title: "Overtime approval",
                meta: "Dr. Ramirez · 4.5h this week · $612 cost",
                action: "View",
                actionTone: "muted" as const,
              },
              {
                title: "Supplier contract renewal",
                meta: "Ben. C – Fungal Infection",
                action: "View",
                actionTone: "muted" as const,
              },
              {
                title: "MedSupply Co · 8% price increase",
                meta: "MedSupply Co · 8% price increase",
                action: "View",
                actionTone: "muted" as const,
              },
              {
                title: "1 policy review pending",
                meta: "Updated HIPAA training module",
                action: "View",
                actionTone: "muted" as const,
              },
            ].map((t) => (
              <li
                key={t.title}
                className="flex items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] truncate">{t.title}</div>
                  <div className="text-[11px] text-muted-foreground truncate">
                    {t.meta}
                  </div>
                </div>
                <button
                  className={
                    "text-[11px] px-2.5 py-1 rounded-md font-medium " +
                    (t.actionTone === "muted"
                      ? "bg-muted text-muted-foreground"
                      : "bg-primary text-primary-foreground")
                  }
                >
                  {t.action}
                </button>
              </li>
            ))}
          </ul>
        </EleraCard>
      </div>
    </div>
  )
}

// ────────────────────────────────────────────────────────────────────────
// ORDERS — list view, Elera style
// ────────────────────────────────────────────────────────────────────────

function OrdersContent() {
  return (
    <div className="pt-2">
      {/* Header bar with tabs */}
      <div className="flex items-center justify-between mb-4">
        <div className="inline-flex items-center gap-1 p-1 rounded-full bg-card border border-border">
          {[
            { l: "All", active: true, badge: "8" },
            { l: "New", badge: "1" },
            { l: "Preparing", badge: "2" },
            { l: "Ready", badge: "2" },
            { l: "Served", badge: "2" },
            { l: "Paid", badge: "1" },
          ].map((t) => (
            <button
              key={t.l}
              className={
                "text-[12px] px-3 py-1 rounded-full font-medium " +
                (t.active
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:text-foreground")
              }
            >
              {t.l}
              <span
                className={
                  "ml-1.5 text-[10px] " +
                  (t.active
                    ? "text-background/70"
                    : "text-muted-foreground/70")
                }
              >
                {t.badge}
              </span>
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <button className="h-8 px-3 text-[12px] rounded-lg bg-card border border-border text-foreground">
            Filters
          </button>
          <button className="h-8 px-3 text-[12px] rounded-lg bg-foreground text-background font-medium">
            + New order
          </button>
        </div>
      </div>

      <EleraCard className="overflow-hidden">
        <div className="grid grid-cols-[1.2fr_0.5fr_1.2fr_1fr_0.5fr_0.7fr_0.7fr_0.9fr] px-5 py-3 text-[11px] text-muted-foreground font-medium border-b border-border bg-muted/40">
          <div>Order</div>
          <div>Table</div>
          <div>Guest</div>
          <div>Channel</div>
          <div className="text-right">Items</div>
          <div className="text-right">Total</div>
          <div className="text-right">Age</div>
          <div>Status</div>
        </div>
        {MOCK_ORDERS.map((r) => (
          <div
            key={r.id}
            className="grid grid-cols-[1.2fr_0.5fr_1.2fr_1fr_0.5fr_0.7fr_0.7fr_0.9fr] items-center px-5 py-3 text-[13px] border-b border-border last:border-b-0 hover:bg-muted/40"
          >
            <div className="font-mono tabular-nums">{r.ref}</div>
            <div className="font-mono text-muted-foreground">{r.table}</div>
            <div>{r.guest}</div>
            <div className="text-muted-foreground text-[12px]">
              {r.channel.replace("_", " ")}
            </div>
            <div className="text-right font-mono tabular-nums">{r.items}</div>
            <div className="text-right font-mono tabular-nums">{r.total}</div>
            <div className="text-right font-mono tabular-nums text-muted-foreground">
              {r.age}
            </div>
            <div>
              <EleraPill tone={ORDER_STATUS_TONE[r.status]}>{r.status}</EleraPill>
            </div>
          </div>
        ))}
      </EleraCard>
    </div>
  )
}

// ────────────────────────────────────────────────────────────────────────
// MENU — Elera card grid
// ────────────────────────────────────────────────────────────────────────

function MenuContent() {
  return (
    <div className="pt-2">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-1.5">
          {["All", "Starters", "Mains", "Pasta", "Desserts", "Drinks"].map(
            (c, i) => (
              <button
                key={c}
                className={
                  "text-[12px] px-3 py-1.5 rounded-full font-medium " +
                  (i === 0
                    ? "bg-foreground text-background"
                    : "bg-card border border-border text-muted-foreground hover:text-foreground")
                }
              >
                {c}
              </button>
            ),
          )}
        </div>
        <div className="flex items-center gap-2">
          <button className="h-8 px-3 text-[12px] rounded-lg bg-card border border-border">
            Import
          </button>
          <button className="h-8 px-3 text-[12px] rounded-lg bg-foreground text-background font-medium">
            + Add item
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        {MOCK_MENU.map((m) => (
          <EleraCard key={m.id} className="p-4">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-[11px] text-muted-foreground font-mono">
                  {m.sku}
                </div>
                <div className="text-[15px] font-semibold mt-0.5">{m.name}</div>
                <div className="text-[12px] text-muted-foreground mt-0.5">
                  {m.category}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[15px] font-semibold tabular-nums">
                  {m.price}
                </div>
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between">
              {m.soldOut ? (
                <EleraPill tone="destructive">Sold out</EleraPill>
              ) : m.available ? (
                <EleraPill tone="success">Available</EleraPill>
              ) : (
                <EleraPill tone="neutral">Hidden</EleraPill>
              )}
              <button className="text-[11px] text-muted-foreground hover:text-foreground">
                Edit
              </button>
            </div>
          </EleraCard>
        ))}
      </div>
    </div>
  )
}

// ────────────────────────────────────────────────────────────────────────
// SHARED: small KPI card with rounded tile icon
// ────────────────────────────────────────────────────────────────────────

function KpiCard({
  icon,
  iconTone,
  label,
  value,
  delta,
  deltaTone,
}: {
  icon: React.ReactNode
  iconTone: "muted" | "primary" | "warning"
  label: string
  value: React.ReactNode
  delta?: string | null
  deltaTone?: "up" | "down" | "flat"
}) {
  return (
    <EleraCard className="p-5">
      <div className="flex items-start justify-between mb-4">
        <div className="text-[13px] text-muted-foreground">{label}</div>
        <TileIcon tone={iconTone}>{icon}</TileIcon>
      </div>
      <div className="text-[30px] font-semibold tabular-nums leading-none tracking-tight">
        {value}
      </div>
      {delta && (
        <div
          className={
            "text-[11px] mt-2 inline-flex items-center px-2 py-0.5 rounded-md font-medium " +
            (deltaTone === "up"
              ? "bg-primary/15 text-primary"
              : deltaTone === "down"
                ? "bg-destructive/15 text-destructive"
                : "bg-muted text-muted-foreground")
          }
        >
          {delta}
        </div>
      )}
    </EleraCard>
  )
}

function MiniStat({
  value,
  label,
  tone,
}: {
  value: string
  label: string
  tone: "primary" | "muted"
}) {
  return (
    <div className="rounded-xl bg-muted/60 py-2.5">
      <div
        className={
          "text-[15px] font-semibold " +
          (tone === "primary" ? "text-primary" : "text-foreground")
        }
      >
        {value}
      </div>
      <div className="text-[10px] text-muted-foreground mt-0.5">{label}</div>
    </div>
  )
}

function CardHeader({
  icon,
  title,
  badge,
  meta,
}: {
  icon: React.ReactNode
  title: string
  badge?: string | number
  meta?: string
}) {
  return (
    <div className="flex items-start justify-between">
      <div className="flex items-center gap-2.5">
        <TileIcon tone="muted">{icon}</TileIcon>
        <div>
          <div className="flex items-center gap-2">
            <div className="text-[14px] font-semibold">{title}</div>
            {badge !== undefined && (
              <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-muted text-muted-foreground font-medium">
                {badge}
              </span>
            )}
          </div>
          {meta && (
            <div className="text-[11px] text-muted-foreground mt-0.5">
              {meta}
            </div>
          )}
        </div>
      </div>
      <button className="text-muted-foreground text-[14px]">···</button>
    </div>
  )
}

// ────────────────────────────────────────────────────────────────────────
// PAGE
// ────────────────────────────────────────────────────────────────────────

export default function EleraPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>
}) {
  const params = React.use(searchParams)
  const page = params.page ?? "overview"

  const title =
    page === "orders"
      ? "Today's orders"
      : page === "menu"
        ? "Menu editor"
        : "Monday, April 20"

  const subtitle =
    page === "orders"
      ? "8 open · oldest 1h 03m"
      : page === "menu"
        ? "10 items · 5 categories"
        : "15 active · 8 in triage · 7 in treatment"

  const newButton = (
    <button className="h-9 px-3.5 text-[12px] rounded-full bg-foreground text-background font-medium">
      + New
    </button>
  )

  const surface =
    page === "orders" ? (
      <OrdersContent />
    ) : page === "menu" ? (
      <MenuContent />
    ) : (
      <OverviewContent />
    )

  return (
    <div>
      <EleraShell
        brand="Elera"
        nav={NAV}
        user={{ name: "Aarav Khan", email: "aarav@saffronandsalt.com" }}
        themeLabel="Elera Soft"
        pageTitle={title}
        pageSubtitle={subtitle}
        searchPlaceholder="Search"
        topRightSlot={newButton}
      >
        {surface}
      </EleraShell>
    </div>
  )
}
