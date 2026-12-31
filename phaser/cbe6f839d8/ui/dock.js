// 필드와 전투가 함께 쓰는 아래쪽: 동료 카드와 아이템 단추
import { HEROES } from '../core/data.js'
import { screen } from './screen.js'
import { vista } from './arena.js'
import { C, nine, icon, text, measure, bar, face, mini, outlined, doll, dot } from './kit.js'
import { tick } from '../sound.js'

export const CARD_H = 66, DOCK_H = 212
// 동료 카드: 얼굴, 체력, 마나 방울, 남은 눈. picked 고른 동료, tap(번호)
export function drawCards(ui, { picked, tap, aim = [], can = () => true, wait = () => 0, mark = () => false }) {
  const { G } = ui, r = G.run, back = ui.put('back'), n = r.party.length, gap = 4, w = Math.min(190, Math.floor((screen.w - 8 - gap * (n - 1)) / n)), x0 = (screen.w - w * n - gap * (n - 1)) >> 1, y = screen.h - CARD_H - 4
  r.party.forEach((p, i) => {
    const x = x0 + i * (w + gap), st = G.stat(p.id), dead = p.hp <= 0, g = ui.add.graphics(), sp = HEROES[p.id].sp
    back(nine(ui, 'panel', picked === i ? 3 : 2, x, y, w, CARD_H), g)
    const head = face(ui, p.id, x + 5, y + 5); if (dead) head.setTint(0x55607c); back(head)
    const bx = x + 48, bw = w - 55, low = p.hp <= st.hp * 0.3
    back(icon(ui, 'heart', bx - 2, y + 5).setTint(dead ? 0x55607c : 0xffffff), text(ui, bx + 16, y + 8, String(p.hp), { f: 'g11b', color: low ? C.red : C.white }), text(ui, bx + 17 + measure(ui, 'g11b', String(p.hp)), y + 10, '/' + st.hp, { f: 'g9', color: C.mist }), bar(ui, 1, bx, y + 22, bw, p.hp / st.hp))
    for (let k = 0; k < st.mp; k++) { // 마나는 방울 하나하나로 센다
      const mx = bx + k * 7; if (mx + 6 > x + w - 4) break
      g.fillStyle(C.ink).fillRect(mx, y + 32, 6, 7).fillStyle(k < p.mp ? C.teal : 0x213352).fillRect(mx + 1, y + 33, 4, 5); if (k < p.mp) g.fillStyle(C.white).fillRect(mx + 1, y + 33, 1, 2)
    }
    const faces = HEROES[p.id].faces.slice().sort((a, b) => a - b), left = p.bag.slice(), got = (p.lap || []).slice(), cw = Math.min(17, Math.floor((w - 10) / 6)), cx = x + ((w - cw * 6) >> 1)
    faces.forEach((v, k) => { const j = left.indexOf(v), on = j >= 0; if (on) left.splice(j, 1); back(mini(ui, g, cx + k * cw, y + 44, v, { on: on && !dead, hit: sp.includes(v), w: cw - 1, h: 16, f: cw > 14 ? 'g11b' : 'g9' })); const s = got.indexOf(v), full = s >= 0; if (full) got.splice(s, 1)
      g.fillStyle(full ? C.gold : 0x213352).fillRect(cx + k * cw + 1, y + 61, cw - 3, 2); if (on && !dead && mark(i, v)) g.fillStyle(C.teal).fillRect(cx + k * cw + 1, y + 41, cw - 3, 2) }) // 아래 금줄: 써 본 눈, 위 푸른 줄: 이어지는 눈
    const plus = wait(i); if (plus && !dead) back(outlined(ui, x + 6, y + 27, '+' + plus, { f: 'g11b', color: C.teal }))
    if (aim.includes(i)) back(icon(ui, 'target', x + w - 18, y - 6)) // 적이 노리는 동료
    if (tap && !dead && can(i)) ui.area(x, y, w, CARD_H, () => tap(i), { id: 'card' + i, name: HEROES[p.id].name })
  })
  return y
}
// 인물 띠: 지금 움직이는 동료의 컷인 그림을 얼굴 높이에서 잘라 보여 준다. notes: [[그림, 글자, 색], …]
const FACE_Y = { hero: 22, dan: 44, momo: 34, whi: 36, doto: 40, lulu: 34, sol: 48, kong: 56, star: 38 }
export const STRIP = 62
// calm: 가까이 적이 없으면 지역 풍경 속을 함께 걷는 모습, 아니면 놀란 얼굴 컷인
export function drawStrip(ui, i, y, h, notes = [], calm = null) {
  const { G } = ui, id = G.P(i).id, st = G.stat(id), add = ui.put('back'), w = screen.w - 8, x = 4, key = `c-${id}-encounter`, cw = Math.min(216, w - 124), ch = h - 8
  add(nine(ui, 'panel', 2, x, y, w, h))
  if (calm) {
    const g = ui.add.graphics(), vx = x + w - 4 - cw, foot = y + h - 8, rest = G.run.party.map((p, k) => k).filter(k => k !== i && G.P(k).hp > 0)
    add(ui.add.image(vx, y + 4, vista(ui, calm, Math.ceil(cw / screen.f / 2) * 2, Math.ceil(ch / screen.f / 2) * 2)).setOrigin(0).setScale(screen.f).setCrop(0, 0, cw / screen.f, ch / screen.f), g); g.fillStyle(C.ink).fillRect(vx - 1, y + 4, 1, ch)
    rest.concat(i).forEach((k, n) => { const cx = vx + (cw >> 1) + (k === i ? 14 : n ? -62 : -26), fy = foot - (k === i ? 0 : 4); const z = screen.S > 1 ? screen.f : 0.5, d = doll(ui, G.P(k).id, cx, fy, 32).setScale(z), over = Math.max(0, Math.ceil((y + 4 - fy) / z / 2) * 2 + 92); add(dot(ui, 'shadow', cx, fy - 1), d.setCrop(0, over, 96, 96 - over)) })
  } else if (ui.textures.exists(key)) { const cx = cw < 216 ? Math.min(216 - cw, { doto: 0, lulu: 30, dan: 40, kong: 30 }[id] ?? 0) : 0, top = Math.min(144 - ch, FACE_Y[id]); add(ui.add.image(x + w - 4 - cw - cx, y + 4 - top, key).setOrigin(0).setCrop(cx, top, cw, ch)); const g = ui.add.graphics(); g.fillStyle(C.ink).fillRect(x + w - 5 - cw, y + 4, 1, ch); add(g) } else add(doll(ui, id, x + w - 68, y + h - 8, 32))
  add(text(ui, x + 12, y + 9, st.name, { f: 'g14b', color: C.gold }), text(ui, x + 13 + measure(ui, 'g14b', st.name) + 5, y + 13, HEROES[id].job, { f: 'g9', color: C.mist }))
  let nx = x + 11; for (const [ic, s, c] of notes) { add(icon(ui, ic, nx, y + h - 29), text(ui, nx + 17, y + h - 26, s, { f: 'g11b', color: c || C.cream })); nx += (notes.length > 2 ? 21 : 24) + measure(ui, 'g11b', s) }
}
// 물약, 무게추, 별자리 주사위. 게이지 양옆의 빈 구석에 놓는다
export function drawItems(ui, y, { off, potion, roll, star = true }) {
  const { G } = ui, m = G.meta.items, front = ui.put('front'), flip = k => () => { G[k] = !G[k]; tick(); ui.refresh() }
  ui.button(front, 4, y, 36, 34, '', { icon: 'potion', count: m.potion, off: off || !m.potion, id: 'potion', name: '물약', tap: potion })
  ui.button(front, 42, y, 36, 34, '', { icon: 'weight', count: m.weight, on: G.weight, off: !roll || !m.weight, id: 'weight', name: '무게추: 다음 게이지를 아주 느리게', tap: flip('weight') })
  if (m.cdie) ui.button(front, screen.w - 40, y, 36, 34, '', { icon: 'item', count: m.cdie, on: G.cdie && star, off: !roll || !star, id: 'cdie', name: '별자리 주사위', tap: flip('cdie') })
}
// 물약을 누구에게 줄지 고르는 창
export async function givePotion(ui) {
  const { G } = ui, r = G.run, can = r.party.map((p, i) => p.hp < G.stat(p.id).hp)
  const k = await ui.ask({ title: '물약', close: true, art: (add, x, y) => { add(icon(ui, 'potion', x - 28, y), icon(ui, 'heart', x - 2, y), text(ui, x + 17, y + 2, '+6', { f: 'g14b', color: C.gold })); return 24 },
    buttons: r.party.map((p, i) => ({ label: `${HEROES[p.id].name}  ${p.hp}/${G.stat(p.id).hp}`, icon: 'heart', off: !can[i] })) })
  if (k < 0) return null
  const n = G.potion(k); return n ? { i: k, n } : null
}
