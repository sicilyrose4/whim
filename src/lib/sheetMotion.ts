/** Every overlay (a <dialog class="sheet">) slides up to open and slides back down to close.
 *  Opening is plain CSS; closing needs a moment before the dialog really closes, so close() on a sheet
 *  plays the slide first. Esc goes the same way, unless the sheet handles Esc itself. */
const OUT_MS = 380;

const pending = new WeakMap<HTMLDialogElement, number>();
const nativeClose = HTMLDialogElement.prototype.close;
const nativeShowModal = HTMLDialogElement.prototype.showModal;

function slidesOut(d: HTMLDialogElement) {
  return (
    d.open &&
    d.classList.contains('sheet') &&
    !d.classList.contains('is-leaving') && // Catch a whim's sheet already slides off on its own
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

HTMLDialogElement.prototype.close = function (this: HTMLDialogElement, value?: string) {
  if (!slidesOut(this)) return nativeClose.call(this, value);
  if (pending.has(this)) return;
  this.classList.add('is-closing');
  pending.set(
    this,
    window.setTimeout(() => {
      pending.delete(this);
      this.classList.remove('is-closing');
      nativeClose.call(this, value);
    }, OUT_MS),
  );
};

HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
  // opened again while still sliding away: stay open
  const t = pending.get(this);
  if (t !== undefined) {
    window.clearTimeout(t);
    pending.delete(this);
    this.classList.remove('is-closing');
    return;
  }
  return nativeShowModal.call(this);
};

// Esc: slide down too, unless the sheet's own handler took care of it
document.addEventListener(
  'cancel',
  (e) => {
    const d = e.target;
    if (!(d instanceof HTMLDialogElement) || !slidesOut(d)) return;
    let handled = false;
    const prevent = e.preventDefault.bind(e);
    e.preventDefault = () => { handled = true; prevent(); };
    prevent();
    window.setTimeout(() => { if (!handled && d.open) d.close(); }, 0);
  },
  true,
);
