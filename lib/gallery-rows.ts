/** Spread any remainder across all rows, e.g. seven photos on a six-column screen become 4 + 3. */
export function galleryRowSizes(count: number, columns: number): number[] {
  const lines = Math.ceil(count / columns);
  return Array.from({ length: lines }, (_, i) => Math.ceil((count - i) / lines));
}

/** Enhance only the web gallery, leaving CSS columns as the no-script and native fallback. */
export function layoutGallery(list: HTMLDivElement | null) {
  if (!list || !getComputedStyle(list).getPropertyValue("--gallery-columns")) return;
  let pending = 0;
  function sizeRows() {
    pending = 0;
    if (!list) return;
    const columns = Number(getComputedStyle(list).getPropertyValue("--gallery-columns"));
    if (!columns) return;
    const cards = Array.from(list.children) as HTMLElement[];
    let start = 0;
    for (const count of galleryRowSizes(cards.length, columns)) {
      const row = cards.slice(start, start + count);
      const ratios = row.map(card => {
        const image = card.querySelector("img");
        return image?.naturalHeight ? image.naturalWidth / image.naturalHeight : 1;
      });
      const total = ratios.reduce((sum, ratio) => sum + ratio, 0);
      row.forEach((card, index) => {
        // Leave room for subpixel rounding. Flex-grow distributes it proportionally.
        card.style.setProperty("--photo-flex", `${ratios[index]} 0 ${99.9 * ratios[index] / total}%`);
      });
      start += count;
    }
    list.dataset.galleryRows = "";
  }
  function schedule() {
    if (!pending) pending = requestAnimationFrame(sizeRows);
  }
  // A failed preview removes its card. Resizing, cached and lazy loads all use the same pass.
  const changes = new MutationObserver(schedule);
  changes.observe(list, { childList: true });
  list.addEventListener("load", schedule, true);
  window.addEventListener("resize", schedule);
  sizeRows();
  return () => {
    changes.disconnect();
    list.removeEventListener("load", schedule, true);
    window.removeEventListener("resize", schedule);
    cancelAnimationFrame(pending);
  };
}
