export interface Notice {
  key: string;
  icon: string;
  kind: string;
  label: string;
  image?: string | undefined;
}

export class Notifications {
  private readonly items: {
    notice: Notice;
    element: HTMLDivElement;
    timer: number;
  }[] = [];
  private readonly container: HTMLElement;

  constructor(container: HTMLElement) {
    this.container = container;
  }

  push(notice: Notice): void {
    const existing = this.items.find((item) => item.notice.key === notice.key);
    if (existing) {
      existing.notice = notice;
      existing.element.title = notice.label;
      existing.element.setAttribute('aria-label', notice.label);
      this.artwork(existing.element, notice);
      window.clearTimeout(existing.timer);
      existing.timer = window.setTimeout(() => this.remove(existing), 5000);
      return;
    }
    const element = document.createElement('div');
    element.className = 'notice';
    element.dataset.kind = notice.kind;
    element.title = notice.label;
    element.setAttribute('aria-label', notice.label);
    this.artwork(element, notice);
    this.container.append(element);
    const item = { notice, element, timer: 0 };
    item.timer = window.setTimeout(() => this.remove(item), 5000);
    this.items.push(item);
    if (this.items.length > 5) {
      const oldest = this.items.shift();
      if (oldest) {
        window.clearTimeout(oldest.timer);
        oldest.element.classList.add('leaving');
        window.setTimeout(() => oldest.element.remove(), 280);
      }
    }
    this.position();
  }

  clear(): void {
    for (const item of this.items) window.clearTimeout(item.timer);
    this.items.length = 0;
    this.container.replaceChildren();
    this.position();
  }

  refresh(kind: string, image: string | undefined): void {
    for (const item of this.items) {
      if (item.notice.kind !== kind) continue;
      item.notice = { ...item.notice, image };
      this.artwork(item.element, item.notice);
    }
  }

  private artwork(element: HTMLDivElement, notice: Notice): void {
    if (notice.image) {
      let image = element.querySelector('img');
      if (!image) {
        image = document.createElement('img');
        image.alt = '';
        element.replaceChildren(image);
      }
      image.src = notice.image;
    } else {
      element.innerHTML = `<svg viewBox="0 0 26 26" aria-hidden="true"><path d="${notice.icon}"></path></svg>`;
    }
  }

  private remove(item: {
    notice: Notice;
    element: HTMLDivElement;
    timer: number;
  }): void {
    const index = this.items.indexOf(item);
    if (index < 0) return;
    this.items.splice(index, 1);
    item.element.classList.add('leaving');
    window.setTimeout(() => item.element.remove(), 280);
    this.position();
  }

  private position(): void {
    this.container.style.setProperty(
      '--notice-count',
      String(this.items.length),
    );
    for (const [index, item] of this.items.entries())
      item.element.style.setProperty('--notice-index', String(index));
  }
}
