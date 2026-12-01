import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ClockInResult } from '../../types'
import { useClockIn } from '../../hooks/useClockIn'
import { Button, Card } from '../../components/ui'
import { lastChoice, OFFICE_LOCATION, type LocationChoice } from '../../util/location'

type ClockInButtonProps = {
  onRegistered: () => void
  /** Fires for registered and uncertain outcomes: a local record now exists. */
  onPunched?: () => void
}

function failureKey(code: ClockInResult['code'] | undefined): string {
  if (code === 'session_expired') return 'clockIn.sessionExpired'
  if (code === 'offline') return 'clockIn.offline'
  return 'clockIn.notRegistered'
}

function placeKey(source: string | undefined): string {
  if (source === 'detected') return 'clockIn.locationDetected'
  if (source === 'ip') return 'clockIn.locationApprox'
  return 'clockIn.locationDefault'
}

function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])
  return now
}

const svgProps = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
}

function PunchIcon() {
  return (
    <svg {...svgProps} className="clockin-icon">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  )
}

function PinIcon() {
  return (
    <svg {...svgProps} className="clockin-chip-icon">
      <path d="M12 21s-6-5.6-6-10a6 6 0 0 1 12 0c0 4.4-6 10-6 10z" />
      <circle cx="12" cy="11" r="2" />
    </svg>
  )
}

function PinOffIcon() {
  return (
    <svg {...svgProps} className="clockin-icon">
      <path d="M12 21s-6-5.6-6-10a6 6 0 0 1 12 0c0 4.4-6 10-6 10z" />
      <path d="M3 3l18 18" />
    </svg>
  )
}

function WifiIcon() {
  return (
    <svg {...svgProps} className="clockin-choice-icon">
      <path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.5 16a5 5 0 0 1 7 0M12 19.5v.01" />
    </svg>
  )
}

function OfficeIcon() {
  return (
    <svg {...svgProps} className="clockin-choice-icon">
      <path d="M4 21V4h10v17M14 9h6v12M2 21h20M8 8h2M8 12h2M8 16h2" />
    </svg>
  )
}

function AlertIcon() {
  return (
    <svg {...svgProps} className="clockin-icon">
      <path d="M12 3 2.5 20h19L12 3z" />
      <path d="M12 10v4M12 17.5v.01" />
    </svg>
  )
}

function CheckMark() {
  return (
    <svg {...svgProps} className="clockin-check" strokeWidth={2.2}>
      <circle className="clockin-check-ring" cx="12" cy="12" r="10" pathLength={1} />
      <path className="clockin-check-tick" d="M7.5 12.5l3 3 6-6.5" pathLength={1} />
    </svg>
  )
}

export default function ClockInButton({ onRegistered, onPunched }: ClockInButtonProps) {
  const { t } = useTranslation()
  const { phase, result, location, problem, run, reset } = useClockIn()
  const now = useNow()
  const clock = now.toLocaleTimeString('pt-BR', { hour12: false })
  const busy = phase === 'locating' || phase === 'sending'
  const tooClose = phase === 'failed' && result?.code === 'too_close'
  const failed = phase === 'failed' && !tooClose
  const needsLocation = phase === 'needs_location'

  async function submit(confirmNear: boolean, chosen?: LocationChoice) {
    // Confirming a too-close punch reuses the place already resolved, not a fresh lookup.
    const outcome = await run(confirmNear, chosen ?? (confirmNear ? location ?? undefined : undefined))
    if (outcome?.status === 'registered') onRegistered()
    if (outcome?.status === 'registered' || outcome?.status === 'uncertain') onPunched?.()
  }

  let message: string | null = null
  let tone: 'info' | 'success' | 'warning' | 'error' = 'info'
  if (phase === 'locating') message = t('clockIn.locating')
  if (phase === 'sending') message = t('clockIn.sending')
  if (phase === 'uncertain') {
    tone = 'warning'
    message = t('clockIn.uncertain')
  }
  if (phase === 'registered') {
    tone = 'success'
    const place = t(placeKey(result?.locationSource))
    message = `${t('clockIn.registered', { time: result?.punch?.time ?? '' })} · ${place}`
  }
  if (tooClose) {
    tone = 'warning'
    message = t('clockIn.tooClose')
  }
  if (needsLocation) {
    tone = 'warning'
    message = t('clockIn.locationNeeded')
  }
  if (failed) {
    tone = 'error'
    message = t(failureKey(result?.code))
  }

  const step = phase === 'locating' ? 0 : phase === 'sending' ? 1 : phase === 'registered' ? 2 : -1
  const steps = [t('clockIn.stepLocation'), t('clockIn.stepSending'), t('clockIn.stepDone')]
  const choicesRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // Small windows push the choices below the fold; bring them into view.
    if (needsLocation) choicesRef.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' })
  }, [needsLocation])
  const warn = phase === 'uncertain' || tooClose || failed || needsLocation
  const suggested = lastChoice()

  return (
    <Card title={t('clockIn.title')}>
      <div className="clockin" data-phase={tooClose ? 'too_close' : phase}>
        <div className="clockin-readout" aria-hidden="true">
          {phase === 'registered' ? (
            <>
              <CheckMark />
              <span className="clockin-time clockin-time-done">{result?.punch?.time ?? clock}</span>
              <span className="clockin-chip">
                <PinIcon />
                {t(placeKey(result?.locationSource))}
              </span>
            </>
          ) : (
            <>
              {needsLocation ? <PinOffIcon /> : warn ? <AlertIcon /> : null}
              <span className="clockin-time">{clock}</span>
            </>
          )}
        </div>
        <div className="clockin-stage">
          <Button
            className="clockin-action"
            onClick={() => void submit(false)}
            disabled={busy}
            aria-busy={busy}
          >
            <PunchIcon />
            {t('clockIn.action')}
          </Button>
        </div>
        <div className="clockin-aux" data-open={phase !== 'idle'}>
          <div className="clockin-aux-inner">
            <ol className="clockin-steps" aria-hidden="true" data-visible={busy || phase === 'registered'}>
              {steps.map((label, i) => (
                <li key={label} className={i < step ? 'done' : i === step ? 'active' : undefined}>
                  <span className="clockin-dot" />
                  {label}
                </li>
              ))}
            </ol>
          <div className="clockin-status">
            {/* Always mounted so screen readers announce changes to it. */}
            <div
              role="status"
              aria-live="polite"
              className={message ? `banner ${tone}` : undefined}
            >
              {busy ? <span className="clockin-spinner" aria-hidden="true" /> : null}
              {message}
              {needsLocation && problem ? (
                <small className="clockin-detail">{t(`clockIn.problem.${problem}`)}</small>
              ) : null}
              {phase === 'failed' && result?.detail ? (
                <small className="clockin-detail">{result.detail}</small>
              ) : null}
            </div>
          </div>
          {needsLocation ? (
            <div ref={choicesRef} className="clockin-choices" role="group" aria-label={t('clockIn.choose')}>
              {(['office', 'ip'] as const).map((choice) => (
                <button
                  key={choice}
                  type="button"
                  className="clockin-choice"
                  onClick={() => void submit(false, choice)}
                >
                  {choice === 'office' ? <OfficeIcon /> : <WifiIcon />}
                  <span className="clockin-choice-text">
                    <strong>{t(`clockIn.choice.${choice}`)}</strong>
                    <small>{choice === 'office' ? OFFICE_LOCATION.address : t('clockIn.choice.ipHint')}</small>
                  </span>
                  {suggested === choice ? (
                    <span className="clockin-choice-tag">{t('clockIn.lastUsed')}</span>
                  ) : null}
                </button>
              ))}
            </div>
          ) : null}
          <div className="btn-row clockin-actions">
          {needsLocation ? (
            <Button className="clockin-btn" variant="secondary" onClick={() => void submit(false)}>
              {t('clockIn.retryLocation')}
            </Button>
          ) : null}
          {tooClose ? (
            <>
              <Button className="clockin-btn" onClick={() => void submit(true)}>
                {t('clockIn.confirm')}
              </Button>
              <Button className="clockin-btn" variant="secondary" onClick={reset}>
                {t('clockIn.cancel')}
              </Button>
            </>
          ) : null}
          {failed ? (
            <Button className="clockin-btn" onClick={() => void submit(false)}>
              {t('clockIn.retry')}
            </Button>
          ) : null}
          </div>
          </div>
        </div>
      </div>
    </Card>
  )
}
