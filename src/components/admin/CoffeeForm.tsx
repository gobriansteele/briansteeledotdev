'use client'

import { useActionState } from 'react'
import { saveCoffee, type CoffeeFormState } from '@/app/admin/(protected)/coffee/actions'
import type { Coffee } from '@/lib/queries/coffee'

const input = 'w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-md text-white text-base '
  + 'placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500'
const label = 'block text-sm font-medium text-slate-300 mb-2'
const initial: CoffeeFormState = { status: 'idle' }

export function CoffeeForm({ coffee }: { coffee: Coffee }) {
  const [state, action, pending] = useActionState(saveCoffee, initial)

  return (
    <form action={action} className="bg-slate-800 rounded-lg p-6 border border-slate-700 space-y-5">
      <div>
        <label className={label} htmlFor="coffee-name">Coffee</label>
        <input className={input} id="coffee-name" name="name" defaultValue={coffee.name}
          placeholder="Ethiopia Guji, natural" maxLength={80} />
        <p className="text-sm text-slate-500 mt-2">Leave empty to show a “between bags” note instead.</p>
      </div>
      <div>
        <label className={label} htmlFor="coffee-roaster">Roaster</label>
        <input className={input} id="coffee-roaster" name="roaster" defaultValue={coffee.roaster} maxLength={80} />
      </div>
      <div>
        <label className={label} htmlFor="coffee-note">Note</label>
        <textarea className={input} id="coffee-note" name="note" defaultValue={coffee.note} rows={3}
          placeholder="How it’s pulling, what it tastes like" maxLength={240} />
      </div>
      <div className="flex items-center gap-4">
        <button type="submit" disabled={pending}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium rounded-md">
          {pending ? 'Saving…' : 'Save'}
        </button>
        <p role="status" className={`text-sm ${state.status === 'error' ? 'text-red-400' : 'text-green-400'}`}>
          {!pending && state.status === 'saved' && 'Saved. It’s live on the home page.'}
          {!pending && state.status === 'error' && state.message}
        </p>
      </div>
    </form>
  )
}
