/** Top bar (个股 / 自选 / 市场 / 排行 / 新闻 + search + theme) and collapsible sidebar (§6.1). */
import { Link, Outlet, useParams, useRouterState } from '@tanstack/react-router'
import { ChevronRight, Monitor, Moon, PanelLeft, Search, Sun } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useMarketOverview, useUniverse, useWatchlistItems } from '@/api/queries'
import { formatPct, formatPrice, isNum } from '@/lib/format'
import { lastStock, rememberPage, useUi } from '@/lib/nav'
import { cn } from '@/lib/utils'
import { useTheme } from '@/theme/theme'
import { SearchCommand, useSearchHotkey } from './SearchCommand'
import { ChangeText } from './states'
import { Button, Kbd, Tip } from './ui'

const NAV = [
  { to: '/stock/$market/$symbol', label: '个股', match: '/stock' },
  { to: '/watchlist', label: '自选', match: '/watchlist' },
  { to: '/market/$market', label: '市场', match: '/market' },
  { to: '/rankings', label: '排行', match: '/rankings' },
  { to: '/news', label: '新闻', match: '/news' },
] as const

function ThemeButton() {
  const { pref, cycle } = useTheme()
  const Icon = pref === 'dark' ? Moon : pref === 'light' ? Sun : Monitor
  const label = pref === 'dark' ? '深色' : pref === 'light' ? '浅色' : '跟随系统'
  return (
    <Tip content={`主题：${label}（点击切换）`} side="bottom">
      <Button variant="ghost" size="icon" onClick={cycle} aria-label={`主题：${label}`}>
        <Icon className="h-4 w-4" />
      </Button>
    </Tip>
  )
}

/** Live A 股 index strip in the top bar: the desk's first glance, one click to 市场. */
function IndexStrip() {
  const overview = useMarketOverview('CN')
  const cards = (overview.data?.indices ?? []).filter((c) => isNum(c.price)).slice(0, 4)
  if (!cards.length) return null
  return (
    <ul data-market="CN" className="hidden min-w-0 items-center gap-5 xl:flex" aria-label="主要指数">
      {cards.map((card, i) => (
        <li key={card.symbol} className={cn(i === 3 && 'hidden 2xl:block')}>
          <Link
            to="/market/$market"
            params={{ market: 'CN' }}
            search={{ index: card.symbol }}
            className="flex items-baseline gap-2 text-[12px] whitespace-nowrap hover:opacity-80"
          >
            <span className="text-muted">{card.name}</span>
            <span className="fig-narrow text-fg">{formatPrice(card.price, 'CNY')}</span>
            <ChangeText value={card.change} className="fig-narrow font-medium">
              {formatPct(card.change_pct)}
            </ChangeText>
          </Link>
        </li>
      ))}
    </ul>
  )
}

function Brand() {
  return (
    <Link to="/" className="flex shrink-0 items-center gap-2.5 pr-3" aria-label="Stock Insight 首页">
      <span className="grid h-[22px] w-[22px] place-items-center rounded-[5px] bg-accent text-[12.5px] leading-none font-bold text-ink-on" aria-hidden>
        析
      </span>
      <span className="hidden text-[14.5px] font-bold tracking-[-0.01em] text-fg [font-stretch:118%] sm:inline">Stock Insight</span>
    </Link>
  )
}

function TopBar({ onSearch }: { onSearch: () => void }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const { toggleSidebar } = useUi()
  const stock = lastStock()
  return (
    <header className="sticky top-0 z-30 flex h-[52px] shrink-0 items-center gap-2 border-b border-line bg-panel/95 px-2 backdrop-blur sm:gap-3 sm:px-4">
      <Button variant="ghost" size="iconSm" onClick={toggleSidebar} aria-label="切换侧栏">
        <PanelLeft className="h-4 w-4" />
      </Button>
      <Brand />
      <nav className="flex min-w-0 items-center gap-1 self-stretch overflow-x-auto [scrollbar-width:none]" aria-label="主导航">
        {NAV.map((item) => {
          const active = pathname.startsWith(item.match)
          const params = item.to === '/stock/$market/$symbol' ? stock : item.to === '/market/$market' ? { market: 'CN' } : undefined
          return (
            <Link
              key={item.label}
              to={item.to}
              params={params as never}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'relative flex shrink-0 items-center px-2.5 text-[14px] transition-colors sm:px-3',
                active ? 'font-semibold text-fg' : 'text-muted hover:text-fg',
              )}
            >
              {item.label}
              {active && <span className="absolute inset-x-2.5 bottom-0 h-[3px] rounded-t-sm bg-accent sm:inset-x-3" />}
            </Link>
          )
        })}
      </nav>
      <div className="flex-1" />
      <IndexStrip />
      <button
        type="button"
        onClick={onSearch}
        aria-label="搜索代码或名称"
        className="flex h-8 shrink-0 cursor-pointer items-center gap-2 rounded-md bg-raised px-2 text-[12.5px] text-subtle shadow-[inset_0_0_0_1px_var(--line)] hover:text-muted hover:shadow-[inset_0_0_0_1px_var(--line-strong)] md:w-[min(260px,28vw)] md:px-2.5"
      >
        <Search className="h-3.5 w-3.5" aria-hidden />
        <span className="hidden flex-1 truncate text-left md:inline">搜索代码或名称</span>
        <span className="hidden md:inline">
          <Kbd>Ctrl K</Kbd>
        </span>
      </button>
      <ThemeButton />
    </header>
  )
}

function SidebarGroup({ title, items, defaultOpen }: { title: string; items: { id: string; market: string; symbol: string; name: string | null }[]; defaultOpen: boolean }) {
  const params = useParams({ strict: false }) as { market?: string; symbol?: string }
  const activeId = params.market && params.symbol ? `${params.market}:${params.symbol}` : null
  const containsActive = items.some((item) => item.id === activeId)
  // null = never toggled by the user: follow "contains the open stock"
  const [toggled, setToggled] = useState<boolean | null>(null)
  const open = toggled ?? (defaultOpen || containsActive)
  const setOpen = (fn: (v: boolean) => boolean) => setToggled(fn(open))
  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={cn('flex h-8 w-full cursor-pointer items-center gap-1.5 px-3 text-[13px] hover:text-fg', open || containsActive ? 'font-medium text-fg' : 'text-muted')}
      >
        <ChevronRight className={cn('h-3.5 w-3.5 text-subtle transition-transform', open && 'rotate-90')} />
        <span className="flex-1 truncate text-left">{title}</span>
        <span className="fig-narrow text-[11.5px] text-subtle">{items.length}</span>
      </button>
      {open && (
        <ul className="pb-1.5">
          {items.map((item) => {
            const active = item.id === activeId
            return (
              <li key={item.id}>
                <Link
                  to="/stock/$market/$symbol"
                  params={{ market: item.market, symbol: item.symbol }}
                  className={cn(
                    'mx-2 flex h-7 items-center gap-2 rounded-[5px] pr-2 pl-[22px] text-[12.5px]',
                    active ? 'bg-ink font-medium text-ink-on' : 'text-muted hover:bg-raised hover:text-fg',
                  )}
                >
                  <span className="flex-1 truncate">{item.name ?? item.symbol}</span>
                  <span className={cn('fig-narrow text-[11.5px]', active ? 'text-ink-on/70' : 'text-subtle')}>{item.symbol.replace(/\.(SZ|SH|BJ)$/, '')}</span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function Sidebar() {
  const { sidebarOpen, setSidebar } = useUi()
  const universe = useUniverse()
  const watchlist = useWatchlistItems()
  const [cnGroups, otherGroups] = useMemo(() => {
    const groups = universe.data ?? []
    const isCn = (g: (typeof groups)[number]) => g.members.some((m) => m.market === 'CN')
    return [groups.filter(isCn), groups.filter((g) => !isCn(g))]
  }, [universe.data])

  return (
    <>
      {sidebarOpen && <div className="fixed inset-0 z-20 bg-black/30 xl:hidden" onClick={() => setSidebar(false)} aria-hidden />}
      <aside
        aria-label="股票列表"
        className={cn(
          'z-20 w-[240px] shrink-0 overflow-y-auto border-r border-line bg-panel pt-2 pb-8',
          'fixed top-[52px] bottom-0 left-0 transition-transform xl:sticky xl:top-[52px] xl:h-[calc(100vh-52px)]',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full xl:hidden',
        )}
      >
        {watchlist.data && watchlist.data.length > 0 && (
          <>
            <SectionTitle>自选</SectionTitle>
            <SidebarGroup title="我的自选" items={watchlist.data} defaultOpen />
          </>
        )}
        <SectionTitle>A股股票池</SectionTitle>
        {universe.isLoading && <div className="px-3 py-2 text-[12px] text-subtle">加载中…</div>}
        {universe.isError && <div className="px-3 py-2 text-[12px] text-warn">股票池加载失败</div>}
        {cnGroups.map((g) => (
          <SidebarGroup key={g.id} title={g.name} items={g.members} defaultOpen={false} />
        ))}
        {otherGroups.length > 0 && <SectionTitle>美股 · 韩股</SectionTitle>}
        {otherGroups.map((g) => (
          <SidebarGroup key={g.id} title={g.name} items={g.members} defaultOpen={false} />
        ))}
      </aside>
    </>
  )
}

function SectionTitle({ children }: { children: string }) {
  return <div className="mx-3 mt-3 mb-1 border-t border-line pt-3 text-[12px] text-subtle first:mt-1 first:border-t-0 first:pt-1">{children}</div>
}

export function AppShell() {
  const [searchOpen, setSearchOpen] = useState(false)
  useSearchHotkey(setSearchOpen)
  const href = useRouterState({ select: (s) => s.location.href })
  useEffect(() => rememberPage(href), [href])
  return (
    <div className="min-h-screen">
      <TopBar onSearch={() => setSearchOpen(true)} />
      <div className="flex">
        <Sidebar />
        <main className="min-w-0 flex-1">
          <Outlet />
        </main>
      </div>
      <SearchCommand open={searchOpen} onOpenChange={setSearchOpen} />
    </div>
  )
}
