/** Small pieces shared by the 自选 / 排行 / 市场 / 新闻 pages. */
import { useQueryClient, type QueryKey } from '@tanstack/react-query'
import { RefreshCw, Undo2, X } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { api, type Schemas } from '@/api/client'
import { cn } from '@/lib/utils'
import { Button, Tip } from './ui'

type QuoteStatus = Schemas['WatchlistQuoteRow']['status']

const STATUS: Record<QuoteStatus, { label: string; tone: string; hint: string }> = {
  latest: { label: '最新', tone: 'text-subtle', hint: '最近一次行情接口返回的数据' },
  cached: { label: '缓存', tone: 'text-warn bg-warn-weak', hint: '行情接口暂不可用，显示本地缓存' },
  old_date: { label: '旧日期', tone: 'text-warn inset-ring inset-ring-warn/40', hint: '行情日期早于其它股票（可能停牌或数据滞后），不计入当日统计' },
  missing: { label: '缺失', tone: 'text-error bg-error-weak', hint: '没有取到行情' },
}

export function QuoteStatusTag({ status, date }: { status: QuoteStatus; date?: string | null }) {
  const s = STATUS[status]
  return (
    <Tip content={date && status === 'old_date' ? `${s.hint}（${date}）` : s.hint}>
      <span tabIndex={0} className={cn('inline-flex h-5 items-center rounded px-1.5 text-[11.5px] whitespace-nowrap', s.tone)}>
        {s.label}
      </span>
    </Tip>
  )
}

export function RefreshButton({
  body,
  invalidate,
  tip,
  label,
}: {
  body: Schemas['RefreshRequest']
  invalidate: QueryKey[]
  tip: string
  label?: string
}) {
  const client = useQueryClient()
  const [busy, setBusy] = useState(false)
  const run = async () => {
    setBusy(true)
    try {
      await api.post('/api/refresh', body)
      await Promise.all(invalidate.map((queryKey) => client.invalidateQueries({ queryKey })))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Tip content={tip}>
      <Button variant="ghost" size={label ? 'sm' : 'iconSm'} onClick={run} disabled={busy} aria-label={label ?? '刷新'}>
        <RefreshCw className={cn('h-3.5 w-3.5', busy && 'animate-spin')} />
        {label}
      </Button>
    </Tip>
  )
}

/** "已移除 X · 撤销" bar (§6.4 UndoToast). Disappears after ``timeoutMs``. */
export function UndoToast({ message, onUndo, onClose, timeoutMs = 8000 }: { message: ReactNode; onUndo: () => void; onClose: () => void; timeoutMs?: number }) {
  useEffect(() => {
    const id = setTimeout(onClose, timeoutMs)
    return () => clearTimeout(id)
  }, [onClose, timeoutMs])
  return (
    <div role="status" className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-lg bg-ink py-1.5 pr-1.5 pl-4 text-[13px] text-ink-on shadow-pop">
      <span>{message}</span>
      <Button size="sm" onClick={onUndo} className="border-0 bg-accent text-ink-on hover:bg-accent/85">
        <Undo2 className="h-3.5 w-3.5" /> 撤销
      </Button>
      <Button size="iconSm" variant="ghost" onClick={onClose} aria-label="关闭" className="text-ink-on/70 hover:bg-ink-on/10 hover:text-ink-on">
        <X className="h-3.5 w-3.5" />
      </Button>
    </div>
  )
}

/** Page title block: a real headline with its one-line explanation underneath, controls on the right. */
export function PageHeader({ title, sub, children }: { title: ReactNode; sub?: ReactNode; children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end gap-x-4 gap-y-3 px-5 pt-7 pb-5">
      <div className="min-w-0">
        <h1 className="text-[24px] leading-tight font-bold tracking-[-0.01em]">{title}</h1>
        {sub && <p className="mt-1.5 text-[13px] text-muted">{sub}</p>}
      </div>
      <div className="flex-1" />
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </header>
  )
}

/** Proportional up / flat / down bar (§6.4 BreadthBar). Colours follow the enclosing data-market. */
export function BreadthBar({ up, down, flat, className }: { up: number; down: number; flat: number; className?: string }) {
  const total = up + down + flat || 1
  const pct = (n: number) => `${((n / total) * 100).toFixed(1)}%`
  return (
    <div className={cn('space-y-3', className)}>
      <div className="flex items-end justify-between gap-4">
        <div className="text-up">
          <div className="text-[12px]">上涨</div>
          <div className="fig-wide text-[28px] leading-none font-semibold">{up.toLocaleString('en-US')}</div>
        </div>
        <div className="pb-0.5 text-center text-muted">
          <div className="text-[12px]">平盘</div>
          <div className="fig-wide text-[17px] leading-none">{flat.toLocaleString('en-US')}</div>
        </div>
        <div className="text-right text-down">
          <div className="text-[12px]">下跌</div>
          <div className="fig-wide text-[28px] leading-none font-semibold">{down.toLocaleString('en-US')}</div>
        </div>
      </div>
      <div className="flex h-3 gap-[3px]" role="img" aria-label={`上涨 ${up}，平盘 ${flat}，下跌 ${down}`}>
        <div className="rounded-l-sm bg-up" style={{ width: pct(up) }} />
        <div className="bg-flat/50" style={{ width: pct(flat) }} />
        <div className="rounded-r-sm bg-down" style={{ width: pct(down) }} />
      </div>
      <div className="fig-narrow flex justify-between text-[12px] text-subtle">
        <span>{pct(up)}</span>
        <span>{pct(down)}</span>
      </div>
    </div>
  )
}
