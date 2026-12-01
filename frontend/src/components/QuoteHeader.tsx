/** 报价头 + 属性条 (§6.2). The price is the only large text on the page. */
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Star } from 'lucide-react'
import { api, ApiError, type Schemas } from '@/api/client'
import {
  currencySymbol,
  DASH,
  formatMoneyShort,
  formatPct,
  formatPrice,
  formatRatio,
  formatSigned,
  formatTime,
  formatVolume,
  isNum,
  trendOf,
  type Market,
} from '@/lib/format'
import { cn } from '@/lib/utils'
import type { IndicatorKey } from '@/lib/indicatorHelp'
import { DataStatusBadge } from './DataStatusBadge'
import { InfoTip } from './InfoTip'
import { Button, Segmented, Skeleton, Tip } from './ui'

const MARKET_LABEL: Record<Market, string> = { CN: 'A股', US: '美股', KR: '韩股' }

export function QuoteHeader({
  market,
  symbol,
  snapshot,
  currency,
  onCurrency,
  failed = false,
}: {
  market: Market
  symbol: string
  snapshot: Schemas['SnapshotResponse'] | undefined
  currency: string
  onCurrency: (c: string) => void
  failed?: boolean
}) {
  const m = snapshot?.metrics
  const info = snapshot?.instrument
  const firstDay = snapshot && !isNum(m?.pre_close)
  const trend = trendOf(m?.change)
  return (
    <section className="flex flex-wrap items-end gap-x-8 gap-y-3 px-5 pt-6 pb-4" aria-label="报价">
      <div className="min-w-0">
        <h1 className="truncate text-[26px] leading-tight font-bold tracking-[-0.01em] text-fg">
          {info?.name ?? (snapshot || failed ? symbol : <Skeleton className="h-8 w-40" />)}
        </h1>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12.5px] text-muted">
          <span className="fig-narrow text-[13px] font-medium text-fg">{symbol}</span>
          <span className="rounded-[4px] bg-raised px-1.5 leading-5 inset-ring inset-ring-line">{MARKET_LABEL[market]}</span>
          {info?.groups.slice(0, 2).map((g) => (
            <span key={g}>{g}</span>
          ))}
          {market === 'CN' && info && <WatchButton market={market} symbol={symbol} inWatchlist={info.in_watchlist} />}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          {m ? (
            <>
              <span className="fig-wide text-[52px] leading-[0.95] font-semibold text-fg">
                <span className="mr-1 align-[0.32em] text-[22px] font-normal text-muted">{currencySymbol(currency)}</span>
                {formatPrice(m.price, currency)}
              </span>
              {firstDay ? (
                <span className="text-[13px] text-muted">首日上市，暂无前收盘价</span>
              ) : (
                <span
                  className={cn(
                    'fig-wide inline-flex h-9 items-center gap-3 rounded-md px-3 text-[17px] font-semibold text-white',
                    trend === 'up' ? 'bg-up' : trend === 'down' ? 'bg-down' : 'bg-flat',
                  )}
                >
                  <span>{formatSigned(m.change, currency === 'KRW' ? 0 : 2)}</span>
                  <span>{formatPct(m.change_pct)}</span>
                </span>
              )}
              <span className="text-[12px] text-subtle">{m.price_from_intraday ? '分时最新价' : '最近收盘价'}</span>
            </>
          ) : failed ? (
            <span className="text-[13px] text-muted">暂无报价</span>
          ) : (
            <Skeleton className="h-12 w-72" />
          )}
        </div>
      </div>
      <div className="flex flex-1 items-center justify-end gap-2 pb-1">
        <DataStatusBadge meta={snapshot?.meta} />
        {market === 'KR' && (
          <Segmented
            label="显示币种"
            value={currency}
            onChange={onCurrency}
            options={[
              { value: 'KRW', label: '₩ 韩元' },
              { value: 'USD', label: '$ 美元' },
            ]}
          />
        )}
      </div>
      {snapshot?.fx && (
        <div className="w-full text-[12px] text-subtle">
          参考汇率 1 {snapshot.fx.from} = {snapshot.fx.rate.toPrecision(4)} {snapshot.fx.to}（{snapshot.fx.source}），全区间按同一汇率换算
        </div>
      )}
    </section>
  )
}

function WatchButton({ market, symbol, inWatchlist }: { market: Market; symbol: string; inWatchlist: boolean }) {
  const client = useQueryClient()
  const mutation = useMutation({
    mutationFn: () =>
      inWatchlist
        ? api.del(`/api/watchlist/items/${market}/${encodeURIComponent(symbol)}`)
        : api.post('/api/watchlist/items', { code: symbol }),
    onSettled: () => {
      client.invalidateQueries({ queryKey: ['watchlist'] })
      client.invalidateQueries({ queryKey: ['snapshot', market, symbol] })
    },
  })
  const error = mutation.error instanceof ApiError ? mutation.error.message : null
  return (
    <Tip content={error ?? (inWatchlist ? '移出自选' : '加入自选')}>
      <Button
        variant={inWatchlist ? 'accent' : 'outline'}
        size="sm"
        className="ml-1 h-6 rounded-full px-2.5"
        disabled={mutation.isPending}
        aria-pressed={inWatchlist}
        onClick={() => mutation.mutate()}
      >
        <Star className={cn('h-3.5 w-3.5', inWatchlist && 'fill-current')} />
        <span className="text-[12px]">{inWatchlist ? '已加自选' : '加入自选'}</span>
      </Button>
    </Tip>
  )
}

function Cell({ label, children, hint, info }: { label: string; children: React.ReactNode; hint?: string; info?: IndicatorKey }) {
  const content = (
    <div className="flex shrink-0 flex-col gap-1 border-l border-line px-5 first:border-l-0 first:pl-0" role="listitem">
      <span className="flex items-center gap-0.5 text-[12px] whitespace-nowrap text-subtle">
        {label}
        {info && <InfoTip topic={info} />}
      </span>
      <span className="fig-narrow text-[15px] font-medium whitespace-nowrap text-fg">{children}</span>
    </div>
  )
  return hint ? <Tip content={hint}>{content}</Tip> : content
}

export function AttributeBar({ snapshot, market, currency }: { snapshot: Schemas['SnapshotResponse'] | undefined; market: Market; currency: string }) {
  if (!snapshot) {
    return (
      <div className="flex gap-8 px-5 pt-1 pb-5">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-10 w-24" />
        ))}
      </div>
    )
  }
  const m = snapshot.metrics
  const v = snapshot.valuation
  const lacking = '数据不足'
  const valuationFetched = snapshot.valuation_meta?.fetched_at as string | undefined
  const valuationHint = v ? `估值来源：${v.source}${valuationFetched ? ` · 取数 ${formatTime(valuationFetched + 'Z', true)}` : ''}` : (snapshot.valuation_meta?.note as string | undefined)
  const pe = (value: number | null | undefined) => (isNum(value) ? value.toFixed(1) : market === 'CN' && v ? '亏损/不适用' : DASH)
  const price = (value: number | null | undefined) => formatPrice(value, currency)
  return (
    <div className="flex overflow-x-auto px-5 pt-1 pb-5 [scrollbar-width:none]" role="list" aria-label="关键属性">
      <Cell label="区间最高 / 最低">
        {price(m.range_high)} <span className="text-subtle">/</span> {price(m.range_low)}
      </Cell>
      <Cell label="52周最高 / 最低" info="week52">
        {price(m.high_52w)} <span className="text-subtle">/</span> {price(m.low_52w)}
      </Cell>
      <Cell label="区间均量">{formatVolume(m.avg_volume, market)}</Cell>
      <Cell label="区间最大成交额" hint={m.max_amount_date ? `出现于 ${m.max_amount_date}` : undefined}>
        {formatMoneyShort(m.max_amount, currency)}
        {m.max_amount_date && <span className="ml-2 text-[12px] font-normal text-subtle">{m.max_amount_date.slice(5)}</span>}
      </Cell>
      <Cell label="年化波动率" info="volatility">{isNum(m.volatility) ? formatRatio(m.volatility, 1, '%') : lacking}</Cell>
      <Cell label="总市值">{formatMoneyShort(v?.market_cap, currency)}</Cell>
      {market === 'CN' && (
        <>
          <Cell label="PE TTM / 静 / 动" info="pe" hint={valuationHint}>
            {pe(v?.pe_ttm)} <span className="text-subtle">/</span> {pe(v?.pe_static)} <span className="text-subtle">/</span> {pe(v?.pe_dynamic)}
          </Cell>
          <Cell label="TTM 净利润">{formatMoneyShort(v?.ttm_net_profit, currency)}</Cell>
        </>
      )}
      {snapshot.new_listing.is_new_listing && (
        <Cell label="上市以来">
          <span className="text-accent">{snapshot.new_listing.daily_bars} 根日 K</span>
        </Cell>
      )}
    </div>
  )
}
