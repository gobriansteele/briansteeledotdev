import { getCurrentCoffee } from '@/lib/queries/coffee'
import { CoffeeForm } from '@/components/admin/CoffeeForm'

export default async function CoffeePage() {
  const coffee = await getCurrentCoffee()

  return (
    <div className="max-w-xl">
      <h1 className="text-3xl font-bold text-white mb-2">Coffee</h1>
      <p className="text-slate-400 text-base mb-8">
        What’s in the hopper. Visitors see this when they tap the bag of beans on the home page.
      </p>
      <CoffeeForm coffee={coffee} />
    </div>
  )
}
