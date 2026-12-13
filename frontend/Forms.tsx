import { useEffect, useRef, useState, type ReactNode } from 'react'
import { X, ArrowUpRight, Eye, EyeOff, ImagePlus, Ticket, ShieldCheck } from 'lucide-react'
import { api, localInput, message, type Show, type User } from './core'
import { Mark, Poster } from './Art'

export function Modal({
  title,
  close,
  children,
  busy = false,
}: {
  title: string
  close: () => void
  children: ReactNode
  busy?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby="modal-title"
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) close()
      }}
    >
      <div className="dialog-top flex items-center justify-between gap-2">
        <h2 id="modal-title">{title}</h2>
        <button className="icon" aria-label="Close" disabled={busy} onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  )
}

export function Auth({ onLogin, expired }: { onLogin: (u: User) => void; expired: boolean }) {
  const [signup, setSignup] = useState(false)
  const [visible, setVisible] = useState(false)
  const [error, setError] = useState(expired ? 'Session expired. Please sign in again.' : '')
  const [busy, setBusy] = useState(false)
  async function signIn(action: 'register' | 'login' | 'demo', body: object) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const result = await api<{ token: string; user: User }>('auth/' + action, body)
      sessionStorage.setItem('seatloom', result.token)
      onLogin(result.user)
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="entry">
      <section className="auth-art">
        <Mark />
        <div className="art-center">
          <h1>
            Go out.
            <br />
            <em>Feel more.</em>
          </h1>
          <Poster />
        </div>
        <p className="eyebrow">Music · Culture · Sport · Food</p>
      </section>
      <section className="auth-panel">
        <div className="auth-form">
          <div className="switch flex">
            {['Sign in', 'Create account'].map((title, i) => (
              <button
                key={title}
                aria-pressed={signup === !!i}
                onClick={() => {
                  setSignup(!!i)
                  setError('')
                  setVisible(false)
                }}
                disabled={busy}
              >
                {title}
              </button>
            ))}
          </div>
          <h2>{signup ? 'Join Seatloom' : 'Welcome back'}</h2>
          <p className="muted">
            {signup
              ? 'Create a free account to discover events.'
              : 'Sign in to explore events and manage tickets.'}
          </p>
          <form
            className="grid gap-4"
            key={String(signup)}
            onSubmit={(e) => {
              e.preventDefault()
              signIn(signup ? 'register' : 'login', Object.fromEntries(new FormData(e.currentTarget)))
            }}
          >
            {signup && (
              <label>
                Your name
                <input name="name" autoComplete="name" required maxLength={65} placeholder="Full name" />
              </label>
            )}
            <label>
              Email address
              <input
                type="email"
                name="email"
                autoComplete="email"
                placeholder="you@example.com"
                required
                maxLength={254}
              />
            </label>
            <div className="relative">
              <label>
                Password
                <input
                  type={visible ? 'text' : 'password'}
                  name="password"
                  required
                  minLength={8}
                  maxLength={128}
                  autoComplete={signup ? 'new-password' : 'current-password'}
                  placeholder="At least 8 characters"
                  className="pr-12"
                />
              </label>
              <button
                type="button"
                className="icon eye"
                aria-label={visible ? 'Hide password' : 'Show password'}
                onClick={() => setVisible(!visible)}
              >
                {visible ? <EyeOff /> : <Eye />}
              </button>
            </div>
            {error && <p role="alert">{error}</p>}
            <button className="primary w-full" disabled={busy}>
              {busy ? 'Please wait…' : signup ? 'Create account' : 'Sign in'}
              <ArrowUpRight size={19} />
            </button>
          </form>
          {!signup && (
            <section className="demo-options" aria-label="Try Seatloom">
              <p className="eyebrow">Try without a password</p>
              <div className="grid grid-cols-2 gap-3">
                <button
                  className="outline-btn"
                  disabled={busy}
                  onClick={() => signIn('demo', { role: 'viewer' })}
                >
                  <Ticket size={18} /> Demo User
                </button>
                <button
                  className="outline-btn"
                  disabled={busy}
                  onClick={() => signIn('demo', { role: 'admin' })}
                >
                  <ShieldCheck size={18} /> Demo Admin
                </button>
              </div>
              <p className="muted">Demo events and bookings are shared and reset on server restart.</p>
            </section>
          )}
          <details className="help">
            <summary>First time here?</summary>
            <p>
              Choose Create account for an attendee profile. Organizers can sign in with the temporary
              credentials shown in the local server terminal.
            </p>
          </details>
        </div>
      </section>
    </main>
  )
}

async function imageData(file: File) {
  if (!['image/jpeg', 'image/webp', 'image/png'].includes(file.type) || file.size > 5 * 1024 * 1024)
    throw new Error('Choose a JPG, WebP or PNG up to 5 MB.')
  const bitmap = await createImageBitmap(file)
  try {
    const canvas = document.createElement('canvas')
    canvas.width = 800
    canvas.height = 428
    const scale = Math.max(800 / bitmap.width, 428 / bitmap.height)
    const w = bitmap.width * scale,
      h = bitmap.height * scale
    canvas.getContext('2d')!.drawImage(bitmap, (800 - w) / 2, (428 - h) / 2, w, h)
    const data = canvas.toDataURL('image/jpeg', 0.8)
    if (data.length > 350000) throw new Error('Choose a less detailed image.')
    return data
  } finally {
    bitmap.close()
  }
}

export function Editor({
  event,
  close,
  saved,
}: {
  event?: Show
  close: () => void
  saved: (note: string) => void
}) {
  const [cover, setCover] = useState<string | null | undefined>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const img = cover === undefined ? event?.cover : cover
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    const form = Object.fromEntries(new FormData(e.currentTarget))
    setBusy(true)
    setError('')
    try {
      const values = {
        ...form,
        price: Number(form.price),
        startsAt: new Date(String(form.startsAt)).toISOString(),
        cover,
      }
      if (event) await api('events/' + event.id, values, 'PUT')
      else await api('events', { ...values, seats: Number(form.seats) })
      saved(event ? 'Changes saved.' : 'Event created.')
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal title={event ? 'Edit event' : 'Create event'} close={close} busy={busy}>
      <form className="grid grid-cols-2 gap-4" onSubmit={submit}>
        <label className="col-span-2">
          Event name
          <input name="name" required maxLength={120} defaultValue={event?.name} />
        </label>
        <label>
          Event code
          <input name="code" required maxLength={30} defaultValue={event?.code} />
        </label>
        <label>
          Category
          <input name="category" list="categories" required maxLength={40} defaultValue={event?.category} />
        </label>
        <datalist id="categories">
          {['Music', 'Workshop', 'Sports', 'Comedy', 'Theatre', 'Cinema', 'Food'].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </datalist>
        <label className="col-span-2">
          Venue
          <input name="venue" required maxLength={120} defaultValue={event?.venue} />
        </label>
        <label className="col-span-2">
          Start time (local)
          <input
            type="datetime-local"
            name="startsAt"
            required
            defaultValue={event && localInput(event.startsAt)}
          />
        </label>
        <label>
          Price (₹)
          <input type="number" name="price" required min="0" step="0.01" defaultValue={event?.price} />
        </label>
        {!event && (
          <label>
            Seats
            <input type="number" name="seats" required min="0" max="1000000" />
          </label>
        )}
        <div className="col-span-2">
          <label className="pick">
            <ImagePlus size={19} />
            {busy ? 'Please wait…' : img ? 'Replace cover' : 'Upload cover'}
            <input
              type="file"
              disabled={busy}
              accept="image/jpeg,image/png,image/webp"
              onChange={async (e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (!file) return
                setBusy(true)
                setError('')
                try {
                  setCover(await imageData(file))
                } catch (e) {
                  setError(message(e))
                } finally {
                  setBusy(false)
                }
              }}
            />
          </label>
          {img ? (
            <div className="flex items-center justify-between mt-2 gap-2">
              <img className="w-32 rounded-xl" alt="Cover preview" src={img} />
              <button type="button" className="text-btn" disabled={busy} onClick={() => setCover(null)}>
                Remove image
              </button>
            </div>
          ) : (
            <p className="muted text-xs mt-2">Optional · JPG, PNG or WebP up to 5 MB</p>
          )}
        </div>
        {error && (
          <p className="col-span-2" role="alert">
            {error}
          </p>
        )}
        <button disabled={busy} className="primary col-span-2">
          {event ? 'Save changes' : 'Publish event'}
        </button>
      </form>
    </Modal>
  )
}
