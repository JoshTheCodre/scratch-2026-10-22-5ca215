import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { BadgeCheck, DoorOpen, LogIn, MapPin, Search, ShieldCheck } from 'lucide-react'
import {
  FLATMATE_REPORT_REASONS,
  FLATMATE_SAFETY,
  SPACE_LABEL,
  WANTED_LABEL,
  flatmateHeadline,
  flatmatePlace,
  moveInLabel,
  posterDescription,
  rentLabel,
  type FlatmatePost,
} from '../lib/flatmates'
import { reportFlatmate } from '../lib/flatmatesApi'
import { shortAgo } from '../lib/format'
import { useStore } from '../lib/store'
import { Avatar, Fold, Modal } from './ui'

// Avatar fills from the site palette (navy, blue, slate).
const COLORS = ['#152b59', '#1f3e7d', '#294f98', '#576a7d', '#0b2148', '#254481']
export const posterColor = (name: string) => COLORS[[...name].reduce((n, ch) => n + ch.charCodeAt(0), 0) % COLORS.length]!

export function KindBadge({ p }: { p: Pick<FlatmatePost, 'kind'> }) {
  return p.kind === 'offer' ? (
    <span className="fm-kind fm-kind-offer">
      <DoorOpen size={14} /> Room to share
    </span>
  ) : (
    <span className="fm-kind fm-kind-seek">
      <Search size={14} /> Looking
    </span>
  )
}

export function FlatmateCard({ p, footer }: { p: FlatmatePost; footer?: ReactNode }) {
  return (
    <article className="card fm-card">
      <Link to={`/flatmates/${p.id}`} className="fm-card-link">
        <div className="fm-card-top">
          <KindBadge p={p} />
          <small className="muted">{shortAgo(p.bumpedAt)}</small>
        </div>
        <h3>{flatmateHeadline(p)}</h3>
        <p className="fm-place">
          <MapPin size={14} /> {flatmatePlace(p)}
        </p>
        <p className="fm-rent">
          {p.kind === 'seek' && <small>Budget up to </small>}
          {rentLabel(p)}
        </p>
        <ul className="fm-facts">
          <li>{SPACE_LABEL[p.space]}</li>
          <li>{WANTED_LABEL[p.wantedGender]}</li>
          <li>{moveInLabel(p.moveIn)}</li>
        </ul>
        <div className="fm-poster">
          <Avatar name={p.poster.firstName} color={posterColor(p.poster.firstName)} size={30} />
          <span>
            <strong>{p.poster.firstName}</strong>
            {p.poster.verified && <BadgeCheck size={14} className="fm-verified" aria-label="Verified" />} · {posterDescription(p)}
          </span>
        </div>
      </Link>
      {footer}
    </article>
  )
}

export function SignInCard({ title, text, next }: { title: string; text: string; next: string }) {
  const n = encodeURIComponent(next)
  return (
    <div className="card sell-signin">
      <LogIn size={28} />
      <h1>{title}</h1>
      <p className="muted">{text}</p>
      <div className="sell-signin-actions">
        <Link to={`/login?next=${n}`} className="btn btn-primary lg">
          Sign in
        </Link>
        <Link to={`/register?next=${n}`} className="btn btn-outline lg">
          Create an account
        </Link>
      </div>
    </div>
  )
}

export function FlatmateSafety({ defaultOpen }: { defaultOpen?: boolean }) {
  return (
    <Fold title="Staying safe with a flatmate" icon={ShieldCheck} hint={`${FLATMATE_SAFETY.length} tips`} className="safety" defaultOpen={defaultOpen}>
      <ul>
        {FLATMATE_SAFETY.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    </Fold>
  )
}

export function ReportFlatmate({ id, open, onClose }: { id: number; open: boolean; onClose: () => void }) {
  const { toast } = useStore()
  const [reason, setReason] = useState('')
  const [details, setDetails] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async () => {
    if (!reason) return
    setBusy(true)
    try {
      await reportFlatmate(id, reason, details.trim() || undefined)
      toast('Thanks. We’ll review this post.')
      onClose()
      setReason('')
      setDetails('')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Couldn’t send the report', 'warn')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal open={open} onClose={onClose} title="Report this post">
      <div className="form">
        <div className="radio-stack" role="radiogroup" aria-label="Reason">
          {FLATMATE_REPORT_REASONS.map((r) => (
            <label key={r} className="radio-row">
              <input type="radio" name="fm-report" checked={reason === r} onChange={() => setReason(r)} /> {r}
            </label>
          ))}
        </div>
        <label>
          What happened? <small className="muted">(optional)</small>
          <textarea rows={3} maxLength={1000} value={details} onChange={(e) => setDetails(e.target.value)} />
        </label>
      </div>
      <div className="modal-actions">
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="btn btn-danger" onClick={submit} disabled={!reason || busy}>
          {busy ? 'Sending…' : 'Send report'}
        </button>
      </div>
    </Modal>
  )
}
