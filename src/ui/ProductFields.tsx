import { ChevronDown, ExternalLink } from 'lucide-react';
import { useId, useState } from 'react';
import { withProduct } from '../catalog/quantities';
import { edit } from '../model/operations';
import { productSchema, type Item, type Product } from '../model/types';
import { useDesign } from '../store/design';
import { PriceInput } from './PriceInput';

/** What the selected piece is in reality: a product from a shop, or something already owned. */
export function ProductFields({ item }: { item: Item }) {
  const apply = useDesign((s) => s.apply);
  const currency = useDesign((s) => s.home.costs?.currency ?? 'USD');
  const [open, setOpen] = useState(item.product !== undefined);
  const [badLink, setBadLink] = useState(false);
  const id = useId();
  const product: Product = item.product ?? {};
  const change = (values: Partial<Product>) =>
    apply((d) =>
      edit(d, (draft) => {
        const current = draft.items[item.id];
        if (current) draft.items[item.id] = withProduct(current, values);
      }),
    );

  return (
    <section className="product">
      <button
        type="button"
        className="disclosure"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
      >
        Real product <ChevronDown size={16} />
      </button>
      {open && (
        <div id={id}>
          <p className="hint">Set its real size above to see whether it fits.</p>
          <div className="field">
            <label htmlFor={`${id}-name`}>Name</label>
            <input
              key={product.name}
              id={`${id}-name`}
              maxLength={120}
              defaultValue={product.name}
              onBlur={(e) => {
                const name = e.target.value.trim();
                if (name !== (product.name ?? '')) change({ name });
              }}
              onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            />
          </div>
          <div className="field">
            <label htmlFor={`${id}-link`}>Link</label>
            <input
              key={product.link}
              id={`${id}-link`}
              type="url"
              maxLength={2000}
              placeholder="https://"
              defaultValue={product.link}
              aria-invalid={badLink}
              aria-describedby={badLink ? `${id}-bad` : undefined}
              onBlur={(e) => {
                const text = e.target.value.trim();
                // People also paste addresses without the first part.
                const link = text && !/^[a-z]+:/i.test(text) ? `https://${text}` : text;
                const valid = productSchema.shape.link.safeParse(link || undefined).success;
                setBadLink(!valid);
                if (valid && link !== (product.link ?? '')) change({ link });
              }}
              onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            />
          </div>
          {badLink && (
            <p id={`${id}-bad`} className="error" role="alert">
              This is not the address of a web page
            </p>
          )}
          <div className="field">
            <label htmlFor={`${id}-price`}>Price ({currency})</label>
            <PriceInput
              id={`${id}-price`}
              value={product.price}
              onChange={(price) => change({ price })}
            />
          </div>
          <label className="check">
            <input
              type="checkbox"
              checked={product.owned === true}
              onChange={(e) => change({ owned: e.target.checked })}
            />
            I already have this
          </label>
          {product.link && (
            <a className="button" href={product.link} target="_blank" rel="noopener noreferrer">
              <ExternalLink size={16} /> Open the shop page
            </a>
          )}
        </div>
      )}
    </section>
  );
}
