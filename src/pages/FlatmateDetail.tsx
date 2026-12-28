import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { BadgeCheck, CheckCircle2, Flag, MapPin, MessageCircle, Pencil, Phone, RotateCcw, Trash2, Users } from 'lucide-react'
import { campusBySlug } from '../data/campuses'
import { placeName } from '../data/locations'
import { ApiError } from '../lib/auth'
import {
  SPACE_LABEL,
  WANTED_LABEL,
  flatmateHeadline,
  flatmatePlace,
  moveInLabel,
  posterDescription,
  rentLabel,
  type FlatmatePost,
} from '../lib/flatmates'
import { contactFlatmate, deleteFlatmate, getFlatmate, setFlatmateStatus } from '../lib/flatmatesApi'
import { timeAgo } from '../lib/format'
import { displayPhone } from '../lib/phone'
import { useStore } from '../lib/store'
import { FlatmateSafety, KindBadge, ReportFlatmate, posterColor } from '../components/Flatmates'
import { Avatar, Breadcrumbs, EmptyState, Modal } from '../components/ui'

const renewable = (p: FlatmatePost) => p.status === 'closed' || p.expired || new Date(p.expiresAt).getTime() - Date.now() < 7 * 864e5

export default function FlatmateDetail() {
  const { id } = useParams()
  const postId = Number(id)
  const { user, authReady, toast } = useStore()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [post, setPost] = useState<FlatmatePost | null>(null)
  const [state, setState] = useState<'loading' | 'ok' | 'missing' | 'error'>('loading')
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [contact, setContact] = useState<{ name: string; phone: string | null } | null>(null)
  const [busy, setBusy] = useState(false)
  const [reporting, setReporting] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const signedIn = Boolean(user)

  useEffect(() => {
    if (!authReady) return
    if (!Number.isSafeInteger(postId) || postId <= 0) {
      setState('missing')
      return
    }
    let cancelled = false
    setState('loading')
    getFlatmate(postId, signedIn)
      .then((p) => {
        if (cancelled) return
        setPost(p)
        setState('ok')
      })
      .catch((e: unknown) => {
        if (cancelled) return
        if (e instanceof ApiError && e.status === 404) setState('missing')
        else {
          setError(e instanceof Error ? e.message : 'Something went wrong.')
          setState('error')
        }
      })
    return () => {
      cancelled = true
    }
  }, [postId, authReady, signedIn, retry])

  useEffect(() => setContact(null), [postId, signedIn])

  if (state === 'loading') return <div className="container page-simple"><p className="muted center mt">Loading…</p></div>
  if (state === 'missing' || state === 'error' || !post)
    return (
      <div className="container page-simple">
        <EmptyState
          icon={Users}
          title={state === 'error' ? 'Couldn’t load this post' : 'This post isn’t available'}
          text={state === 'error' ? error : 'It may have been deleted. Have a look at the other flatmate posts.'}
          action={
            state === 'error' ? (
              <button type="button" className="btn btn-primary" onClick={() => setRetry((n) => n + 1)}>
                Try again
              </button>
            ) : (
              <Link to="/flatmates" className="btn btn-primary">
                Browse flatmates
              </Link>
            )
          }
        />
      </div>
    )

  const p = post
  const campus = campusBySlug(p.campus)
  const open = p.status === 'active' && !p.expired
  const headline = flatmateHeadline(p)

  const reveal = async () => {
    setBusy(true)
    try {
      setContact(await contactFlatmate(p.id))
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Couldn’t get the number', 'warn')
    } finally {
      setBusy(false)
    }
  }
  const changeStatus = async (status: 'active' | 'closed') => {
    setBusy(true)
    try {
      setPost(await setFlatmateStatus(p.id, status))
      toast(status === 'closed' ? 'Marked as found. It no longer shows in search.' : 'Your post is live for another 30 days')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Couldn’t update the post', 'warn')
    } finally {
      setBusy(false)
    }
  }
  const remove = async () => {
    setBusy(true)
    try {
      await deleteFlatmate(p.id)
      toast('Post deleted')
      navigate('/flatmates/mine', { replace: true })
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Couldn’t delete the post', 'warn')
      setBusy(false)
    }
  }

  const digits = contact?.phone?.replace(/\D/g, '') ?? ''
  const waText = encodeURIComponent(`Hi ${p.poster.firstName}, I saw your flatmate post on House4Rent.ng: “${headline}”. Is it still open?`)

  return (
    <div className="container page-simple fm-detail">
      <Breadcrumbs
        items={[
          { label: 'House4Rent', to: '/' },
          { label: 'Flatmates', to: '/flatmates' },
          { label: placeName(p.city), to: `/flatmates?place=${p.city}` },
          { label: p.kind === 'offer' ? 'Room to share' : 'Looking' },
        ]}
      />

      {!open && (
        <div className={`fm-banner ${p.status === 'removed' ? 'danger' : ''}`} role="status">
          {p.status === 'removed'
            ? 'House4Rent took this post down after a review. Only you can see it.'
            : p.status === 'closed'
              ? p.mine
                ? 'You marked this post as found. It doesn’t show in search.'
                : 'This post is closed. They found a flatmate.'
              : p.mine
                ? 'Your post has expired and no longer shows in search. Renew it to put it back.'
                : 'This post has expired.'}
        </div>
      )}

      <div className="fm-detail-grid">
        <article className="card fm-main">
          <KindBadge p={p} />
          <h1>{headline}</h1>
          <p className="fm-place">
            <MapPin size={15} /> {flatmatePlace(p)}
            {campus && ` · near ${campus.name}`}
          </p>
          <p className="fm-rent big">
            {p.kind === 'seek' && <small>Budget up to </small>}
            {rentLabel(p)}
            {p.kind === 'offer' && <small> your share</small>}
          </p>
          <dl className="fm-dl">
            <div>
              <dt>{p.kind === 'offer' ? 'Space' : 'Wants'}</dt>
              <dd>{SPACE_LABEL[p.space]}</dd>
            </div>
            <div>
              <dt>Move in</dt>
              <dd>{moveInLabel(p.moveIn)}</dd>
            </div>
            <div>
              <dt>Would share with</dt>
              <dd>{WANTED_LABEL[p.wantedGender]}</dd>
            </div>
            <div>
              <dt>Posted by</dt>
              <dd>{posterDescription(p)}</dd>
            </div>
          </dl>
          {p.tags.length > 0 && (
            <ul className="fm-tags">
              {p.tags.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          )}
          <h2>{p.kind === 'offer' ? 'About the place' : 'About me'}</h2>
          <p className="fm-about">{p.about}</p>
          <p className="muted small">
            Posted {timeAgo(p.createdAt)} · Ad {p.id}
          </p>
        </article>

        <aside className="fm-side">
          <div className="card fm-contact">
            <div className="fm-contact-head">
              <Avatar name={p.poster.firstName} color={posterColor(p.poster.firstName)} size={48} />
              <div>
                <strong>
                  {p.poster.firstName}
                  {p.poster.verified && <BadgeCheck size={15} className="fm-verified" aria-label="Verified" />}
                </strong>
                <small className="muted">
                  On House4Rent since {new Date(p.poster.memberSince).toLocaleDateString('en-NG', { month: 'short', year: 'numeric' })}
                </small>
              </div>
            </div>

            {p.mine ? (
              <div className="fm-owner">
                <p className="muted small">This is your post.</p>
                {p.status !== 'removed' && (
                  <>
                    <Link to={`/flatmates/${p.id}/edit`} className="btn btn-outline block">
                      <Pencil size={16} /> Edit
                    </Link>
                    {open && (
                      <button type="button" className="btn btn-soft block" onClick={() => changeStatus('closed')} disabled={busy}>
                        <CheckCircle2 size={16} /> I found someone
                      </button>
                    )}
                    {renewable(p) && (
                      <button type="button" className="btn btn-primary block" onClick={() => changeStatus('active')} disabled={busy}>
                        <RotateCcw size={16} /> {p.status === 'closed' ? 'Reopen' : 'Renew for 30 days'}
                      </button>
                    )}
                  </>
                )}
                <button type="button" className="btn btn-ghost block danger-text" onClick={() => setDeleting(true)} disabled={busy}>
                  <Trash2 size={16} /> Delete
                </button>
                <Link to="/flatmates/mine" className="link-btn center">
                  All your posts
                </Link>
              </div>
            ) : !open ? (
              <p className="muted small">Contact details are hidden on closed posts.</p>
            ) : !user ? (
              <>
                <Link to={`/login?next=${encodeURIComponent(pathname)}`} className="btn btn-primary block">
                  <Phone size={16} /> Sign in to see the number
                </Link>
                <p className="muted small">Numbers are shown to signed-in members only, to keep posters safe from spam.</p>
              </>
            ) : contact ? (
              contact.phone ? (
                <div className="fm-phone">
                  <a href={`tel:${contact.phone}`} className="fm-phone-number">
                    {displayPhone(contact.phone)}
                  </a>
                  <div className="fm-phone-actions">
                    <a href={`tel:${contact.phone}`} className="btn btn-primary">
                      <Phone size={16} /> Call
                    </a>
                    <a href={`https://wa.me/${digits}?text=${waText}`} target="_blank" rel="noopener noreferrer" className="btn btn-outline">
                      <MessageCircle size={16} /> WhatsApp
                    </a>
                  </div>
                </div>
              ) : (
                <p className="muted small">{contact.name} hasn’t added a phone number yet.</p>
              )
            ) : (
              <button type="button" className="btn btn-primary block" onClick={reveal} disabled={busy}>
                <Phone size={16} /> {busy ? 'Getting number…' : 'Show phone number'}
              </button>
            )}
            {!p.mine && open && <p className="fm-warn">Never pay to “hold” a room before you have seen it and met {p.poster.firstName}.</p>}
          </div>

          <FlatmateSafety defaultOpen />

          {!p.mine &&
            (user ? (
              <button type="button" className="link-btn fm-report" onClick={() => setReporting(true)}>
                <Flag size={15} /> Report this post
              </button>
            ) : (
              <Link to={`/login?next=${encodeURIComponent(pathname)}`} className="link-btn fm-report">
                <Flag size={15} /> Sign in to report this post
              </Link>
            ))}
        </aside>
      </div>

      <ReportFlatmate id={p.id} open={reporting} onClose={() => setReporting(false)} />
      <Modal open={deleting} onClose={() => setDeleting(false)} title="Delete this post?">
        <p>It disappears from House4Rent straight away. This can’t be undone.</p>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={() => setDeleting(false)}>
            Keep it
          </button>
          <button type="button" className="btn btn-danger" onClick={remove} disabled={busy}>
            Delete post
          </button>
        </div>
      </Modal>
    </div>
  )
}
