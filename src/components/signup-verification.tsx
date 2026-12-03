'use client'

import { Turnstile } from '@marsidev/react-turnstile'
import { useCallback, useEffect, useId, useRef, useState } from 'react'

type Check = { siteKey: string; action: string; id: number; finish: (token?: string) => void }

// Each attempt mounts a fresh widget. Only a form currently waiting to submit
// loads the challenge. Two forms on the same page can complete independently.
export function useSignupVerification() {
  const widgetId = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const [check, setCheck] = useState<Check | null>(null)
  const pending = useRef<Check | null>(null)
  const sequence = useRef(0)
  useEffect(() => () => pending.current?.finish(), [])

  const verify = useCallback((siteKey: string | undefined, action: string): Promise<string> => {
    if (!siteKey || pending.current) return Promise.reject(new Error('Verification unavailable'))
    return new Promise((resolve, reject) => {
      const finish = (token?: string) => {
        if (pending.current !== current) return
        pending.current = null
        clearTimeout(timeout)
        document.removeEventListener('error', scriptFailed, true)
        setCheck(null)
        if (token) resolve(token)
        else reject(new Error('Verification unavailable'))
      }
      const scriptFailed = (event: Event) => {
        const script = event.target
        if (script instanceof HTMLScriptElement && script.src.startsWith('https://challenges.cloudflare.com/turnstile/')) {
          script.remove()
          finish()
        }
      }
      document.addEventListener('error', scriptFailed, true)
      const current = { siteKey, action, finish, id: ++sequence.current }
      const timeout = setTimeout(finish, 90000)
      pending.current = current
      setCheck(current)
    })
  }, [])

  const widget = check && <Turnstile id={`signup-check-${widgetId}`} key={check.id} siteKey={check.siteKey}
    options={{ action: check.action, appearance: 'interaction-only', size: 'flexible' }}
    onSuccess={check.finish} onError={() => check.finish()} onExpire={() => check.finish()}
    onUnsupported={() => check.finish()} onTimeout={() => check.finish()}
  />
  return { verify, widget, cancel: () => pending.current?.finish() }
}
