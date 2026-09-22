/**
 * Chart card — Elera-rounded card containing a recharts
 * <ResponsiveContainer>. Uses the pastel chart palette to match the rest
 * of the Elera visual language.
 */
"use client"

import * as React from "react"

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

import { cn } from "@/lib/utils"

// Pastel palette aligned with the Elera tokens in `globals.css`.
export const CHART_PALETTE = {
  mint: "var(--chart-1)",
  rose: "var(--chart-2)",
  amber: "var(--chart-3)",
  sky: "var(--chart-4)",
  sage: "var(--chart-5)",
} as const

export type ChartKind = "line" | "area" | "bar"

export function ChartCard({
  title,
  subtitle,
  data,
  kind = "area",
  dataKey = "value",
  xKey = "label",
  height = 220,
  className,
  children,
}: {
  title: string
  subtitle?: string
  data: Array<Record<string, string | number>>
  kind?: ChartKind
  dataKey?: string
  xKey?: string
  height?: number
  className?: string
  /** Optional slot for extra header content (legend, range picker). */
  children?: React.ReactNode
}) {
  return (
    <div
      className={cn(
        "rounded-2xl bg-card border border-border p-5",
        "shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none",
        className,
      )}
    >
      <div className="flex items-start justify-between mb-3">
        <div>
          <div className="text-[14px] font-semibold tracking-tight">
            {title}
          </div>
          {subtitle && (
            <div className="text-[12px] text-muted-foreground mt-0.5">
              {subtitle}
            </div>
          )}
        </div>
        {children}
      </div>
      <div style={{ width: "100%", height }}>
        <ResponsiveContainer width="100%" height="100%">
          {renderChart(kind, data, dataKey, xKey)}
        </ResponsiveContainer>
      </div>
    </div>
  )
}

function renderChart(
  kind: ChartKind,
  data: Array<Record<string, string | number>>,
  dataKey: string,
  xKey: string,
) {
  const grid = (
    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
  )
  const axis = (
    <>
      <XAxis
        dataKey={xKey}
        stroke="var(--muted-foreground)"
        tickLine={false}
        axisLine={false}
        fontSize={11}
      />
      <YAxis
        stroke="var(--muted-foreground)"
        tickLine={false}
        axisLine={false}
        fontSize={11}
        width={36}
      />
    </>
  )
  const tooltip = (
    <Tooltip
      cursor={{ fill: "var(--muted)" }}
      contentStyle={{
        background: "var(--card)",
        border: "1px solid var(--border)",
        borderRadius: 10,
        fontSize: 12,
        color: "var(--foreground)",
      }}
      labelStyle={{ color: "var(--muted-foreground)" }}
    />
  )

  switch (kind) {
    case "line":
      return (
        <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          {grid}
          {axis}
          {tooltip}
          <Line
            type="monotone"
            dataKey={dataKey}
            stroke={CHART_PALETTE.mint}
            strokeWidth={2.5}
            dot={false}
            activeDot={{ r: 4 }}
          />
        </LineChart>
      )
    case "bar":
      return (
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          {grid}
          {axis}
          {tooltip}
          <Bar
            dataKey={dataKey}
            fill={CHART_PALETTE.mint}
            radius={[6, 6, 0, 0]}
            maxBarSize={28}
          />
        </BarChart>
      )
    case "area":
    default:
      return (
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="elera-area-mint" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={CHART_PALETTE.mint} stopOpacity={0.4} />
              <stop offset="100%" stopColor={CHART_PALETTE.mint} stopOpacity={0} />
            </linearGradient>
          </defs>
          {grid}
          {axis}
          {tooltip}
          <Area
            type="monotone"
            dataKey={dataKey}
            stroke={CHART_PALETTE.mint}
            strokeWidth={2.5}
            fill="url(#elera-area-mint)"
          />
        </AreaChart>
      )
  }
}
