'use server'

import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

export type CoffeeFormState = { status: 'idle' | 'saved' | 'error', message?: string }

export async function saveCoffee(_previous: CoffeeFormState, formData: FormData): Promise<CoffeeFormState> {
  await requireAdmin()
  const field = (name: string) => String(formData.get(name) ?? '').trim()

  const supabase = await createClient()
  const { error } = await supabase.from('current_coffee').upsert({
    id: true,
    name: field('name'),
    roaster: field('roaster'),
    note: field('note'),
    updated_at: new Date().toISOString(),
  })

  if (error) return { status: 'error', message: `Couldn’t save: ${error.message}` }

  revalidatePath('/')
  revalidatePath('/admin/coffee')
  return { status: 'saved' }
}
