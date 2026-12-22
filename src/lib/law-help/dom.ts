/** 계산 결과를 화면에 그리는 작은 도구. 입력값은 항상 글자로만 넣는다(innerHTML 금지). */
type Child = Node | string | null | undefined | false

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  if (className) node.className = className
  for (const child of children) if (child) node.append(child)
  return node
}

export function list(items: string[]): HTMLUListElement {
  return el('ul', 'lh-list', ...items.map((t) => el('li', '', t)))
}

export function input(id: string): HTMLInputElement {
  return document.getElementById(id) as HTMLInputElement
}

export function select(id: string): HTMLSelectElement {
  return document.getElementById(id) as HTMLSelectElement
}

/** 화면낭독기에 읽어 줄 짧은 요약: 결과 상자마다 제목, 큰 글씨, 가능 여부. 그리고 안내 문장. */
function summarize(output: HTMLElement): string {
  let card: Element | null = null
  return [...output.querySelectorAll('.lh-big, .lh-status, .lh-empty')]
    .flatMap((node) => {
      const box = node.closest('.lh-result')
      const title = box && box !== card ? box.firstElementChild : null
      card = box
      return title && title !== node ? [title, node] : [node]
    })
    .map((node) => (node.textContent ?? '').trim().replace(/\.$/, ''))
    .join('. ')
}

const ANNOUNCE_DELAY = 700

/** 값이 바뀔 때마다 다시 계산한다. 계산이 실패하면 옛 결과를 남기지 않고 안내만 보인다. */
export function bindCalculator(form: HTMLFormElement, output: HTMLElement, render: () => Child[]): () => void {
  // 결과 전체를 live 로 두면 글자를 칠 때마다 전부 다시 읽는다. 요약만 따로 알린다.
  const status = el('p', 'sr-only')
  status.setAttribute('role', 'status')
  output.after(status)
  let last = ''
  let timer = 0
  let ready = false // 화면을 처음 열 때는 읽지 않는다
  const announce = () => {
    window.clearTimeout(timer)
    timer = window.setTimeout(() => {
      const text = summarize(output)
      if (text !== last) status.textContent = last = text
    }, ANNOUNCE_DELAY)
  }
  const update = () => {
    try {
      output.replaceChildren(...render().filter((c): c is Node | string => Boolean(c)))
    } catch {
      output.replaceChildren(el('p', 'lh-empty', '입력한 값을 계산하지 못했습니다. 날짜와 금액을 다시 확인할 수 있습니다.'))
    }
    if (ready) announce()
  }
  form.addEventListener('submit', (e) => e.preventDefault())
  form.addEventListener('input', update)
  form.addEventListener('change', update)
  update()
  last = summarize(output)
  ready = true
  return update
}
