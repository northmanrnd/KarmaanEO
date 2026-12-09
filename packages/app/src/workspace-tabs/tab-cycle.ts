/** MRU order stays fixed for one held-Control gesture; releasing commits the selection. */
export class TabCycle {
  private tabs: string[] = [];
  private recent: string[] = [];
  private active: string | null = null;
  private expected: string | null = null;
  private session: string[] | null = null;

  update(tabs: string[], active: string | null) {
    this.tabs = tabs;
    this.recent = this.recent.filter((id) => tabs.includes(id));
    if (this.session) this.session = this.session.filter((id) => tabs.includes(id));
    if (active !== this.active) {
      if (active !== this.expected) this.finish();
      this.active = active;
      if (!this.session) this.promote(active);
    }
    this.expected = null;
  }
  private promote(id: string | null) {
    if (id && this.tabs.includes(id))
      this.recent = [id, ...this.recent.filter((entry) => entry !== id)];
  }
  finish() {
    this.session = null;
    this.expected = null;
    this.promote(this.active);
  }
  step(delta: 1 | -1, mode: "tab-order" | "focus-history"): string | null {
    if (!this.tabs.length) return null;
    if (mode === "tab-order") this.finish();
    else
      this.session ??= [
        ...new Set([...(this.active ? [this.active] : []), ...this.recent, ...this.tabs]),
      ].filter((id) => this.tabs.includes(id));
    const order = this.session ?? this.tabs;
    const index = order.indexOf(this.active ?? "");
    const next = order[((index < 0 ? 0 : index) + delta + order.length) % order.length] ?? null;
    this.active = next;
    this.expected = next;
    return next;
  }
}
