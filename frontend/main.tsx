import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Compass,
  LayoutGrid,
  LogOut,
  MapPin,
  Minus,
  Plus,
  Search,
  SlidersHorizontal,
  Ticket,
  X,
} from 'lucide-react'
import {
  api,
  inDemo,
  money,
  stamp,
  started,
  message,
  type User,
  type Page,
  type Show,
  type Booking,
} from './core'
import { Auth, Editor, Modal } from './Forms'
import { Mark, Cover, Poster } from './Art'
import './styles.css'

type Dialog =
  | { action: 'Book' | 'Add seats' | 'Delete'; event: Show }
  | { action: 'Cancel'; booking: Booking }
  | { action: 'Edit'; event?: Show }

function Transaction({
  dialog,
  close,
  saved,
}: {
  dialog: Exclude<Dialog, { action: 'Edit' }>
  close: () => void
  saved: (note: string) => void
}) {
  const { action } = dialog
  const item = dialog.action === 'Cancel' ? dialog.booking : dialog.event
  const [amount, setAmount] = useState(1)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [receipt, setReceipt] = useState<Booking>()
  async function confirm() {
    setBusy(true)
    setError('')
    try {
      if (action === 'Cancel') {
        await api('bookings/' + item.id + '/cancel', {})
        saved('Booking cancelled. Tickets returned to the event.')
      } else if (action === 'Delete') {
        await api('events/' + item.id, undefined, 'DELETE')
        saved('Event removed.')
      } else if (action === 'Add seats') {
        await api('events/' + item.id + '/add-seats', { seats: amount })
        saved('Seats added.')
      } else {
        setReceipt(await api<Booking>('events/' + item.id + '/book', { tickets: amount }))
      }
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy(false)
    }
  }
  if (receipt)
    return (
      <Modal title="You’re on the list!" close={close}>
        <CheckCircle2 className="text-emerald-700 mb-4" size={46} />
        <h3>{receipt.name}</h3>
        <Info event={receipt} />
        <p className="my-5">
          {receipt.tickets} × admission · {money(receipt.total)}
        </p>
        <button className="primary w-full" onClick={() => saved('Booking confirmed.')}>
          View my tickets <ArrowRight size={18} />
        </button>
      </Modal>
    )
  const destructive = action === 'Cancel' || action === 'Delete'
  return (
    <Modal
      close={close}
      busy={busy}
      title={
        action === 'Cancel'
          ? 'Cancel booking?'
          : action === 'Delete'
            ? 'Delete event?'
            : action === 'Book'
              ? 'Your selection'
              : 'Add seats'
      }
    >
      {dialog.action === 'Book' && (
        <div className="preview">
          <Cover show={dialog.event} />
        </div>
      )}
      <h3>{item.name}</h3>
      <Info event={item} />
      {dialog.action === 'Book' && (
        <>
          <div className="flex justify-between items-center gap-2 py-5">
            <div>
              <strong>Tickets</strong>
              <p className="muted">{dialog.event.seats} available</p>
            </div>
            <div className="counter">
              <button
                disabled={busy || amount <= 1}
                onClick={() => setAmount(amount - 1)}
                aria-label="Decrease quantity"
              >
                <Minus />
              </button>
              <input
                type="number"
                aria-label="Ticket quantity"
                disabled={busy}
                min={1}
                max={dialog.event.seats}
                value={amount || ''}
                onChange={(e) => setAmount(Number(e.target.value))}
              />
              <button
                disabled={busy || amount >= dialog.event.seats}
                onClick={() => setAmount(amount + 1)}
                aria-label="Increase quantity"
              >
                <Plus />
              </button>
            </div>
          </div>
          <div className="total">
            <span>
              {amount} × {money(dialog.event.price)}
            </span>
            <strong>{money(dialog.event.price * amount)}</strong>
          </div>
          {started(item.startsAt) && <p role="alert">This event has started.</p>}
        </>
      )}
      {action === 'Add seats' && (
        <label className="block my-5">
          Seats to add
          <input
            type="number"
            min="1"
            value={amount || ''}
            onChange={(e) => setAmount(Number(e.target.value))}
          />
        </label>
      )}
      {dialog.action === 'Cancel' && (
        <p className="my-5">Release all {dialog.booking.tickets} ticket(s)? This cannot be undone.</p>
      )}
      {action === 'Delete' && (
        <p className="my-5">
          Remove this listing? Previous bookings will remain in ticket history. Its code stays reserved.
        </p>
      )}
      {error && (
        <p role="alert" className="my-3">
          {error}
        </p>
      )}
      <div className="flex gap-3 flex-wrap">
        <button className="outline-btn" disabled={busy} onClick={close}>
          Go back
        </button>
        <button
          className={'primary flex-1 ' + (destructive ? 'danger' : '')}
          onClick={confirm}
          disabled={
            busy ||
            (!destructive && (!Number.isInteger(amount) || amount < 1)) ||
            (dialog.action === 'Book' && amount > dialog.event.seats) ||
            (action !== 'Delete' && started(item.startsAt))
          }
        >
          {busy
            ? 'Please wait…'
            : action === 'Cancel'
              ? 'Cancel booking'
              : action === 'Delete'
                ? 'Delete event'
                : action === 'Book'
                  ? 'Confirm booking'
                  : 'Add seats'}
        </button>
      </div>
    </Modal>
  )
}

function Info({ event }: { event: Pick<Show, 'startsAt' | 'venue'> }) {
  return (
    <div className="info">
      <span>
        <CalendarDays />
        {stamp(event.startsAt)}
      </span>
      <span>
        <MapPin />
        {event.venue}
      </span>
    </div>
  )
}
function DateBox({ time }: { time: string }) {
  const day = new Date(time)
  return (
    <div className="date-box">
      <b>{day.getDate()}</b>
      {day.toLocaleDateString('en', { month: 'short' })}
    </div>
  )
}

function Card({ item, book }: { item: Show; book: () => void }) {
  const state = started(item.startsAt) ? 'Started' : !item.seats ? 'Sold out' : ''
  return (
    <article className="card">
      <div className="visual">
        <Cover show={item} />
        <DateBox time={item.startsAt} />
      </div>
      <div className="card-body">
        <div className="flex justify-between items-center gap-2">
          <span className="tag">{item.category}</span>
          <span className={'stock ' + (state ? 'ended' : item.seats <= 5 ? 'low' : '')}>
            {state || item.seats + ' left'}
          </span>
        </div>
        <h3>{item.name}</h3>
        <Info event={item} />
        <div className="card-foot">
          <strong>{money(item.price)}</strong>
          <button disabled={!!state} className="ink-btn" onClick={book}>
            {state || 'Book tickets'}
            {!state && <ChevronRight size={16} />}
          </button>
        </div>
      </div>
    </article>
  )
}

const blank = { name: '', venue: '', category: '', minPrice: '', maxPrice: '', fromDate: '', toDate: '' }
function Filters({ change }: { change: (s: string) => void }) {
  const [values, set] = useState(blank)
  const [open, toggle] = useState(false)
  const count = Object.values(values).slice(1).filter(Boolean).length
  const control = (key: keyof typeof blank) => ({
    value: values[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => set({ ...values, [key]: e.target.value }),
  })
  function reset() {
    set(blank)
    change('')
  }
  function apply() {
    const pairs = Object.entries(values).filter(([, v]) => v.trim())
    change(new URLSearchParams(pairs).toString())
  }
  return (
    <form
      className="filters"
      onSubmit={(e) => {
        e.preventDefault()
        apply()
      }}
    >
      <div className="search-row">
        <label className="search">
          <Search size={19} />
          <input aria-label="Event name" placeholder="Search by event name" {...control('name')} />
        </label>
        <button className="outline-btn" type="button" aria-expanded={open} onClick={() => toggle(!open)}>
          <SlidersHorizontal size={17} />
          Filters{count ? ' (' + count + ')' : ''}
        </button>
        <button className="primary">Search</button>
      </div>
      {open && (
        <div className="filter-grid grid grid-cols-2 md:grid-cols-3 gap-3">
          <label>
            Venue
            <input {...control('venue')} />
          </label>
          <label>
            Category
            <input {...control('category')} />
          </label>
          <label>
            Minimum ₹<input type="number" min="0" step="0.01" {...control('minPrice')} />
          </label>
          <label>
            Maximum ₹<input type="number" min="0" step="0.01" {...control('maxPrice')} />
          </label>
          <label>
            From (UTC)
            <input type="date" {...control('fromDate')} />
          </label>
          <label>
            Through (UTC)
            <input type="date" {...control('toDate')} />
          </label>
          <div className="col-span-full flex justify-end items-center gap-5">
            <button className="text-btn" type="button" onClick={reset}>
              Clear all
            </button>
            <button className="primary">Apply filters</button>
          </div>
        </div>
      )}
    </form>
  )
}

function Shell({ user, logout }: { user: User; logout: () => void }) {
  const [page, setPage] = useState<Page>(() => (inDemo() && user.role === 'admin' ? 'Studio' : 'Discover'))
  const [query, setQuery] = useState('')
  const [key, reset] = useState(0)
  const [dialog, open] = useState<Dialog>()
  const [notice, say] = useState('')
  const [error, fail] = useState('')
  const [loading, wait] = useState(true)
  const [shows, setShows] = useState<Show[]>([])
  const [tickets, setTickets] = useState<Booking[]>([])
  const [reload, bump] = useState(0)
  const [, tick] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 1000)
    return () => clearInterval(timer)
  }, [])
  useEffect(() => {
    let live = true
    wait(true)
    fail('')
    const path =
      page === 'Discover'
        ? query
          ? 'events/search?' + query
          : 'events'
        : page === 'Studio'
          ? 'admin/events'
          : 'bookings/me'
    api<Show[] | Booking[]>(path)
      .then((data) => {
        if (!live) return
        if (page === 'My tickets') setTickets(data as Booking[])
        else setShows(data as Show[])
      })
      .catch((e) => {
        if (live) fail(message(e))
      })
      .finally(() => {
        if (live) wait(false)
      })
    return () => {
      live = false
    }
  }, [page, query, reload])
  function go(next: Page) {
    say('')
    setQuery('')
    reset((n) => n + 1)
    setPage(next)
    bump((n) => n + 1)
  }
  function close() {
    open(undefined)
    bump((n) => n + 1)
  }
  function saved(note: string) {
    if (dialog?.action === 'Book') go('My tickets')
    close()
    say(note)
  }
  const nav: Page[] = user.role === 'admin' ? ['Discover', 'My tickets', 'Studio'] : ['Discover', 'My tickets']
  return (
    <>
      <header>
        <div className="wrap top">
          <Mark />
          <nav>
            {nav.map((item, i) => (
              <button key={item} aria-current={item === page ? 'page' : undefined} onClick={() => go(item)}>
                {i === 0 ? <Compass /> : i === 1 ? <Ticket /> : <LayoutGrid />}
                {item}
              </button>
            ))}
          </nav>
          <div className="account">
            <span className="avatar">{user.name[0].toUpperCase()}</span>
            <span className={inDemo() ? 'text-xs' : 'hidden lg:block truncate max-w-32'}>{user.name}</span>
            <button className="icon" aria-label="Sign out" title="Sign out" onClick={logout}>
              <LogOut />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap content">
        {page === 'Discover' ? (
          <>
            <section className="hero">
              <div>
                <p className="eyebrow">The local guide</p>
                <h1>
                  Find your <em>next night out.</em>
                </h1>
                <p>Live music, workshops and more. Pick your spot.</p>
              </div>
              <Poster />
            </section>
            <Filters
              key={key}
              change={(s) => {
                setQuery(s)
                bump((n) => n + 1)
              }}
            />
          </>
        ) : null}
        <div className="section-title">
          <h2>
            {page === 'Discover'
              ? query
                ? 'Search results'
                : 'Upcoming events'
              : page === 'Studio'
                ? 'Organizer studio'
                : page}
          </h2>
          {page === 'Studio' ? (
            <button className="primary" onClick={() => open({ action: 'Edit' })}>
              <Plus size={17} />
              Create event
            </button>
          ) : query ? (
            <button className="text-btn" onClick={() => go('Discover')}>
              Clear search
            </button>
          ) : (
            <span className="muted hidden sm:inline">Times shown in your local time</span>
          )}
        </div>
        {notice && (
          <div className="notice" role="status">
            {notice}
            <button aria-label="Dismiss" onClick={() => say('')}>
              <X size={18} />
            </button>
          </div>
        )}
        {loading ? (
          <p className="empty" role="status">
            Loading…
          </p>
        ) : error ? (
          <div className="empty">
            <p role="alert">{error}</p>
            <button className="text-btn" onClick={() => bump((n) => n + 1)}>
              Try again
            </button>
          </div>
        ) : page === 'My tickets' ? (
          tickets.length === 0 ? (
            <div className="empty">
              No tickets yet.{' '}
              <button className="text-btn" onClick={() => go('Discover')}>
                Explore events
              </button>
            </div>
          ) : (
            <div className="grid gap-4">
              {tickets.map((b) => (
                <article className="row ticket" key={b.id}>
                  <DateBox time={b.startsAt} />
                  <div className="flex-1">
                    <p className="eyebrow">
                      {b.code} · {b.status}
                      {b.archived ? ' · Off sale' : ''}
                    </p>
                    <h3>{b.name}</h3>
                    <Info event={b} />
                    <p className="muted text-xs mt-3">Booked {stamp(b.bookedAt)}</p>
                  </div>
                  <div className="grid gap-2">
                    <strong>
                      {b.tickets} ticket(s) · {money(b.total)}
                    </strong>
                    {b.status === 'confirmed' && !started(b.startsAt) && (
                      <button className="outline-btn" onClick={() => open({ action: 'Cancel', booking: b })}>
                        Cancel booking
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )
        ) : !shows.length ? (
          <div className="empty">
            No events found.{' '}
            {query && (
              <button className="text-btn" onClick={() => go('Discover')}>
                Reset filters
              </button>
            )}
          </div>
        ) : page === 'Discover' ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {shows.map((s) => (
              <Card item={s} key={s.id} book={() => open({ action: 'Book', event: s })} />
            ))}
          </div>
        ) : (
          <div className="grid gap-3">
            {shows.map((s) => (
              <article key={s.id} className="row">
                <div className="thumb">
                  <Cover show={s} />
                </div>
                <div className="flex-1">
                  <p className="eyebrow">
                    {s.code} · {s.seats} seats · {money(s.price)}
                  </p>
                  <h3>{s.name}</h3>
                  <Info event={s} />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button className="outline-btn" onClick={() => open({ action: 'Edit', event: s })}>
                    Edit
                  </button>
                  <button
                    className="outline-btn"
                    disabled={started(s.startsAt)}
                    onClick={() => open({ action: 'Add seats', event: s })}
                  >
                    Add seats
                  </button>
                  <button className="text-btn red" onClick={() => open({ action: 'Delete', event: s })}>
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
      {dialog?.action === 'Edit' ? (
        <Editor event={dialog.event} close={close} saved={saved} />
      ) : (
        dialog && <Transaction dialog={dialog} close={close} saved={saved} />
      )}
    </>
  )
}

function App() {
  const [user, setUser] = useState<User>()
  const [ready, setReady] = useState(!sessionStorage.getItem('seatloom'))
  const [expired, mark] = useState(false)
  function clear() {
    sessionStorage.removeItem('seatloom')
    setUser(undefined)
  }
  useEffect(() => {
    function expire() {
      clear()
      mark(true)
    }
    window.addEventListener('expired', expire)
    if (sessionStorage.getItem('seatloom'))
      api<User>('me')
        .then(setUser)
        .catch(expire)
        .finally(() => setReady(true))
    return () => window.removeEventListener('expired', expire)
  }, [])
  if (!ready) return <p className="empty">Opening Seatloom…</p>
  if (!user)
    return (
      <Auth
        expired={expired}
        onLogin={(u) => {
          mark(false)
          setUser(u)
        }}
      />
    )
  return (
    <Shell
      user={user}
      logout={() => {
        api('logout', {}).catch(() => {})
        clear()
      }}
    />
  )
}

createRoot(document.getElementById('root')!).render(<App />)
