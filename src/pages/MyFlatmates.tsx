import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, Pencil, Plus, RefreshCw, RotateCcw, Trash2, Users } from 'lucide-react'
import { FLATMATE_LIMITS as FM, type FlatmatePost } from '../lib/flatmates'
import { deleteFlatmate, myFlatmates, setFlatmateStatus } from '../lib/flatmatesApi'
import { useStore } from '../lib/store'
import { FlatmateCard, SignInCard } from '../components/Flatmates'
import { Breadcrumbs, EmptyState, Modal } from '../components/ui'

const endsOn = (iso: string) => new Date(iso).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })

function statusOf(p: FlatmatePost): { label: string; tone: string } {
  if (p.status === 'removed') return { label: 'Taken down by House4Rent', tone: 'cancelled' }
  if (p.status === 'closed') return { label: 'Found someone', tone: 'cancelled' }
  if (p.expired) return { label: 'Expired', tone: 'requested' }
  return { label: `Live until ${endsOn(p.expiresAt)}`, tone: 'confirmed' }
}
const renewable = (p: FlatmatePost) => p.status === 'closed' || p.expired || new Date(p.expiresAt).getTime() - Date.now() < 7 * 864e5

export default function MyFlatmates() {
  const { user, authReady } = useStore()
  if (!authReady) return <div className="container page-simple"><p className="muted center mt">Loading…</p></div>
  if (!user)
    return (
      <div className="container page-simple">
        <SignInCard title="Sign in to see your flatmate posts" text="Edit, renew or close the posts you’ve made." next="/flatmates/mine" />
      </div>
    )
  return <MyList />
}

function MyList() {
  const { toast } = useStore()
  const [posts, setPosts] = useState<FlatmatePost[] | null>(null)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [busy, setBusy] = useState<number | null>(null)
  const [deleting, setDeleting] = useState<FlatmatePost | null>(null)

  useEffect(() => {
    let cancelled = false
    setError('')
    myFlatmates()
      .then((r) => !cancelled && setPosts(r.posts))
      .catch((e: Error) => !cancelled && setError(e.message))
    return () => {
      cancelled = true
    }
  }, [retry])

  const replace = (p: FlatmatePost) => setPosts((list) => list?.map((x) => (x.id === p.id ? { ...x, ...p } : x)) ?? null)
  const changeStatus = async (p: FlatmatePost, status: 'active' | 'closed') => {
    setBusy(p.id)
    try {
      replace(await setFlatmateStatus(p.id, status))
      toast(status === 'closed' ? 'Marked as found' : 'Live for another 30 days')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Couldn’t update the post', 'warn')
    } finally {
      setBusy(null)
    }
  }
  const remove = async (p: FlatmatePost) => {
    setBusy(p.id)
    try {
      await deleteFlatmate(p.id)
      setPosts((list) => list?.filter((x) => x.id !== p.id) ?? null)
      toast('Post deleted')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Couldn’t delete the post', 'warn')
    } finally {
      setBusy(null)
      setDeleting(null)
    }
  }

  const live = posts?.filter((p) => p.status === 'active' && !p.expired).length ?? 0

  return (
    <div className="container page-simple fm-page">
      <Breadcrumbs items={[{ label: 'House4Rent', to: '/' }, { label: 'Flatmates', to: '/flatmates' }, { label: 'Your posts' }]} />
      <div className="fm-hero">
        <div>
          <h1 className="page-title">Your flatmate posts</h1>
          <p className="muted">
            {live} of {FM.maxActive} live. Posts stay up for {FM.days} days; renew them in their last week.
          </p>
        </div>
        <div className="fm-hero-actions">
          <Link to="/flatmates/new" className="btn btn-accent">
            <Plus size={18} /> New post
          </Link>
        </div>
      </div>

      {error ? (
        <EmptyState
          icon={RefreshCw}
          title="Couldn’t load your posts"
          text={error}
          action={
            <button type="button" className="btn btn-primary" onClick={() => setRetry((n) => n + 1)}>
              Try again
            </button>
          }
        />
      ) : posts === null ? (
        <p className="muted center mt">Loading…</p>
      ) : posts.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No flatmate posts yet"
          text="Post a room you want to share, or what you’re looking for. It’s free."
          action={
            <Link to="/flatmates/new" className="btn btn-primary">
              Post a flatmate ad
            </Link>
          }
        />
      ) : (
        <div className="fm-grid">
          {posts.map((p) => {
            const s = statusOf(p)
            const open = p.status === 'active' && !p.expired
            return (
              <FlatmateCard
                key={p.id}
                p={p}
                footer={
                  <div className="fm-card-foot">
                    <div className="fm-card-stats">
                      <span className={`status status-${s.tone}`}>{s.label}</span>
                      <small className="muted">{(p.contacts ?? 0) === 1 ? '1 person' : `${p.contacts ?? 0} people`} asked for your number</small>
                    </div>
                    {p.status !== 'removed' ? (
                      <div className="booking-actions">
                        <Link to={`/flatmates/${p.id}/edit`} className="btn btn-ghost sm">
                          <Pencil size={15} /> Edit
                        </Link>
                        {open && (
                          <button type="button" className="btn btn-ghost sm" onClick={() => changeStatus(p, 'closed')} disabled={busy === p.id}>
                            <CheckCircle2 size={15} /> Found someone
                          </button>
                        )}
                        {renewable(p) && (
                          <button type="button" className="btn btn-soft sm" onClick={() => changeStatus(p, 'active')} disabled={busy === p.id}>
                            <RotateCcw size={15} /> {p.status === 'closed' ? 'Reopen' : 'Renew'}
                          </button>
                        )}
                        <button type="button" className="btn btn-ghost sm danger-text" onClick={() => setDeleting(p)} disabled={busy === p.id}>
                          <Trash2 size={15} /> Delete
                        </button>
                      </div>
                    ) : (
                      <div className="booking-actions">
                        <button type="button" className="btn btn-ghost sm danger-text" onClick={() => setDeleting(p)} disabled={busy === p.id}>
                          <Trash2 size={15} /> Delete
                        </button>
                      </div>
                    )}
                  </div>
                }
              />
            )
          })}
        </div>
      )}

      <Modal open={Boolean(deleting)} onClose={() => setDeleting(null)} title="Delete this post?">
        <p>It disappears from House4Rent straight away. This can’t be undone.</p>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={() => setDeleting(null)}>
            Keep it
          </button>
          <button type="button" className="btn btn-danger" onClick={() => deleting && remove(deleting)} disabled={busy !== null}>
            Delete post
          </button>
        </div>
      </Modal>
    </div>
  )
}
