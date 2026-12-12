import { createClient } from '@/lib/supabase/server'

export interface Coffee {
  name: string
  roaster: string
  note: string
}

const empty: Coffee = { name: '', roaster: '', note: '' }

/** The espresso currently in the hopper. Empty fields mean nothing has been set. */
export async function getCurrentCoffee(): Promise<Coffee> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('current_coffee')
    .select('name, roaster, note')
    .maybeSingle()

  if (error) {
    console.error('Error fetching current coffee:', error)
    return empty
  }
  return data ?? empty
}
