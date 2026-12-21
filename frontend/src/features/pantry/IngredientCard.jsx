import { Apple, Beef, Carrot, Egg, Fish, Leaf, Milk, Minus, Package, Pencil, Plus, Trash2, Wheat } from 'lucide-react';
import { IconButton } from '../../components/ui/IconButton';
import { categories, locations, labelFor, countdown } from './options';

const icons = { fruit: Apple, vegetable: Carrot, grain: Wheat, dairy: Milk, egg: Egg, meat: Beef, seafood: Fish, herb: Leaf };
const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' });

export function IngredientCard({ item, list, open, adjust, busy }) {
  const Icon = icons[item.category] ?? Package;
  const expired = item.expiryStatus === 'expired';
  const soon = item.expiryStatus === 'expiring_soon';
  const empty = item.stockStatus === 'out_of_stock';
  return (
    <article className={'flex min-w-0 gap-4 rounded-2xl border border-border-primary bg-surface-primary p-4 transition-colors hover:border-accent-primary/40 ' +
      (list ? 'flex-wrap items-center' : 'flex-col')}>
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent-primary/10 text-accent-primary">
          <Icon size={22} aria-hidden />
        </span>
        <div className="min-w-0">
          <h3 className="break-words font-display text-base font-bold">{item.name}</h3>
          <p className="text-xs text-text-secondary">{labelFor(categories, item.category)} · {labelFor(locations, item.storageLocation)}</p>
        </div>
      </div>
      <div className={list ? 'min-w-36 text-center' : 'flex flex-wrap items-center justify-between gap-2'}>
        <div className="flex min-w-0 items-center gap-2">
          <IconButton label={'Decrease ' + item.name} icon={Minus} disabled={empty || busy}
            className="disabled:opacity-40" onClick={() => adjust(item, 'decrease')} />
          <p className="min-w-12 break-all text-center text-lg font-semibold tabular-nums">{item.quantity} <span className="text-sm font-normal text-text-secondary">{item.unit === 'piece' && item.quantity !== 1 ? 'pieces' : item.unit}</span></p>
          <IconButton label={'Increase ' + item.name} icon={Plus} disabled={busy || item.quantity >= 1000000}
            className="disabled:opacity-40" onClick={() => adjust(item, 'increase')} />
        </div>
        {item.stockStatus !== 'in_stock' && <span className={empty ? 'text-xs text-red-300' : 'text-xs text-amber-300'}>{empty ? 'Out of stock' : 'Low stock'}</span>}
      </div>
      <div className={'flex items-center justify-between gap-2 ' + (list ? 'w-full md:w-auto md:min-w-60' : 'border-t border-border-primary pt-2')}>
        <span className={'text-xs ' + (expired ? 'text-red-300' : soon ? 'text-amber-300' : 'text-text-secondary')}>
          {item.expiryDate ? (
            <><strong className="block">{countdown(item.daysToExpiry)}</strong>{dateFormat.format(new Date(item.expiryDate))}</>
          ) : 'No expiry date'}
        </span>
        <div className="flex">
          <IconButton icon={Pencil} label={'Edit ' + item.name} onClick={() => open({ mode: 'edit', item })} className="border-transparent" />
          <IconButton icon={Trash2} label={'Delete ' + item.name} onClick={() => open({ mode: 'delete', item })} className="border-transparent hover:text-red-300" />
        </div>
      </div>
      <div className={'flex flex-wrap items-center justify-between gap-x-3 border-t border-border-primary text-xs font-semibold ' + (list ? 'w-full sm:justify-end sm:gap-6' : 'mt-auto')}>
        {['consume', 'waste', 'move'].map(mode => (
          <button key={mode} disabled={busy || (empty && mode !== 'move')}
            className="min-h-11 text-text-secondary hover:text-accent-primary disabled:opacity-40"
            onClick={() => open({ mode, item })}>
            {{ consume: 'Consume', waste: 'Log waste', move: 'Move' }[mode]}
          </button>
        ))}
      </div>
    </article>
  );
}
