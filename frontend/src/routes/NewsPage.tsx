/** /news — Yahoo + 同花顺 + 抖音热点, last 72 hours, de-duplicated and time-sorted by the backend (§8 新闻). */
import { useNavigate } from '@tanstack/react-router'
import { ExternalLink } from 'lucide-react'
import type { Schemas } from '@/api/client'
import { useNews } from '@/api/queries'
import { PageHeader, RefreshButton } from '@/components/common'
import { DataStatusBadge } from '@/components/DataStatusBadge'
import { EmptyState, ErrorState } from '@/components/states'
import { Segmented, Skeleton, Tip } from '@/components/ui'
import { formatRelativeTime } from '@/lib/format'
import { cn } from '@/lib/utils'
import { newsRoute } from './router'
import type { NewsSearch } from './search'

type Item = Schemas['NewsItemOut']

/** Each source keeps one colour, used only for its dot. */
const SOURCE_DOT: Record<string, string> = {
  Yahoo: 'bg-[#8b7cf6]',
  同花顺: 'bg-accent',
  抖音: 'bg-[#e0559b]',
}

function NewsRow({ item }: { item: Item }) {
  const observedOnly = !item.published_at
  return (
    <li className="group grid grid-cols-[88px_76px_1fr] items-baseline gap-x-3 border-b border-line px-5 py-3.5 last:border-b-0 hover:bg-raised max-sm:grid-cols-[72px_1fr] max-sm:px-3">
      <Tip content={observedOnly ? '该来源没有发布时间，显示首次看到的时间' : '发布时间'}>
        <span tabIndex={0} className={cn('fig-narrow text-[12.5px]', observedOnly ? 'text-subtle italic' : 'text-muted')}>
          {formatRelativeTime(item.time)}
        </span>
      </Tip>
      <span className="flex items-center gap-1.5 text-[12px] text-muted max-sm:hidden">
        <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', SOURCE_DOT[item.source] ?? 'bg-flat')} aria-hidden />
        {item.source}
      </span>
      <a href={item.url} target="_blank" rel="noopener noreferrer" className="min-w-0 text-[14.5px] leading-relaxed text-fg hover:underline hover:decoration-accent hover:underline-offset-4">
        {item.title}
        <ExternalLink className="ml-1 inline h-3 w-3 align-[-1px] text-subtle opacity-0 group-hover:opacity-100" aria-label="（在新窗口打开）" />
      </a>
    </li>
  )
}

export function NewsPage() {
  const search = newsRoute.useSearch() as NewsSearch
  const navigate = useNavigate({ from: newsRoute.fullPath })
  const query = useNews()
  const data = query.data
  const sources = data?.sources.map((s) => s.source) ?? []
  const filter = search.source && sources.includes(search.source) ? search.source : 'all'
  const items = (data?.items ?? []).filter((i) => filter === 'all' || i.source === filter)

  return (
    <div className="min-w-0 max-w-[1040px] pb-10">
      <PageHeader title="财经新闻" sub="最近 72 小时的 Yahoo、同花顺与抖音热点，已去重并按时间排序。">
        {data?.meta.freshness === 'cached' ? (
          <DataStatusBadge meta={data.meta} />
        ) : (
          data?.meta.fetched_at && <span className="num text-[12px] text-subtle">抓取于 {formatRelativeTime(data.meta.fetched_at + 'Z')}</span>
        )}
        <RefreshButton body={{ target: 'news' }} invalidate={[['news']]} tip="重新抓取新闻" />
      </PageHeader>
      <div className="space-y-4 px-5">
        {data && (
          <Segmented
            label="来源"
            value={filter}
            onChange={(v) => navigate({ search: { source: v === 'all' ? undefined : v }, replace: true })}
            options={[{ value: 'all', label: `全部 ${data.items.length}` }, ...sources.map((s) => ({ value: s, label: `${s} ${data.items.filter((i) => i.source === s).length}` }))]}
          />
        )}
        {query.isError && !data ? (
          <ErrorState error={query.error} title="新闻加载失败" onRetry={() => query.refetch()} className="rounded-lg border border-line bg-panel" />
        ) : !data ? (
          <div className="space-y-2">
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} className="h-11" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyState title="最近 72 小时暂未读取到可显示的财经新闻" className="rounded-lg border border-line bg-panel py-16" />
        ) : (
          <ul className="overflow-hidden rounded-lg border border-line bg-panel" aria-label="新闻列表">
            {items.map((item) => (
              <NewsRow key={item.url + item.title} item={item} />
            ))}
          </ul>
        )}
        {data && (
          <footer className="px-1 pb-2" aria-label="新闻来源状态">
            <div className="mb-1.5 text-[12.5px] font-medium text-muted">来源状态</div>
            <ul className="flex flex-wrap gap-x-6 gap-y-1 text-[12.5px]">
              {data.sources.map((s) => (
                <li key={s.source} className="flex items-center gap-1.5">
                  <span className={cn('h-1.5 w-1.5 rounded-full', SOURCE_DOT[s.source] ?? 'bg-flat')} aria-hidden />
                  <span className="text-fg">{s.source}</span>
                  <span className="text-subtle">{s.status}</span>
                </li>
              ))}
            </ul>
            {data.meta.note && <p className="mt-1.5 text-[12px] text-subtle">{data.meta.note}</p>}
          </footer>
        )}
      </div>
    </div>
  )
}
