"use client"

/**
 * One measure per day, as a small chart. Used side by side (small multiples) so
 * measures of very different size each get their own scale instead of sharing
 * one axis. One series, so no legend: the title names it.
 */

import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"

const ORANGE = "#d95f00"

const shortDay = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })

export function SmallTrend({
  title,
  total,
  data,
  dataKey,
}: {
  title: string
  total: string
  data: Record<string, number | string>[]
  dataKey: string
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-4" data-trend={dataKey}>
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-sm font-medium text-foreground">{title}</p>
        <p className="text-sm tabular-nums text-muted-foreground">{total}</p>
      </div>
      <div className="mt-3 h-28">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
            <XAxis dataKey="date" tickFormatter={shortDay} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={24} />
            <YAxis width={32} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} allowDecimals={false} />
            <Tooltip
              cursor={{ stroke: "currentColor", strokeOpacity: 0.2 }}
              labelFormatter={(d) => shortDay(String(d))}
              formatter={(v) => [Number(v).toLocaleString(), title]}
              contentStyle={{ borderRadius: 8, fontSize: 12 }}
            />
            <Area type="monotone" dataKey={dataKey} stroke={ORANGE} strokeWidth={2} fill={ORANGE} fillOpacity={0.12} activeDot={{ r: 4 }} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
