// 원정 밖의 진행: 스테이지 열림과 클리어 보상, 합류, 상점, 장비, 저장. 옛 HTML판 저장을 읽어 이어받는다(옛 저장은 고치지 않는다).
import { HEROES, ITEMS, GEAR, ARMOR, STAGES, ZONES, JOINS, TALES } from './data.js'
import { newMeta } from './board.js'

export const KEY = 'dice_phaser'
const OLD = ['dice_082', 'dice_081', 'dice_080', 'dice_079', 'dice_078', 'dice_077', 'dice_076', 'dice_075', 'dice_074', 'dice_073', 'dice_072', 'dice_071', 'dice_070', 'dice_069']
export const isOpen = (meta, id) => STAGES[id].need.every(n => meta.clr[n])
export const nextStage = meta => Object.keys(STAGES).find(id => isOpen(meta, id) && !meta.clr[id]) || null
// 이 스테이지에서 만나 합류하는 동료
export const joinOf = id => id === '1-1' ? 'dan' : id === '1-2' ? 'momo' : Object.keys(JOINS).find(h => JOINS[h] === id) || null

// 자유 탐험이 열렸는가. 동료를 처음 만나는 곳은 이야기 길을 깨서 동료가 합류한 뒤에 열린다
export const freeOpen = (meta, id) => { const h = joinOf(id); return !h || (!!meta.clr[id] && meta.recruits.includes(h)) }

// 스테이지를 깼을 때 보상 → 화면이 그릴 요약
export function clearStage(G) {
  const { meta, run: r } = G, id = r.stage, s = STAGES[id], first = !meta.clr[id], was = new Set(Object.keys(STAGES).filter(x => isOpen(meta, x))), out = { id, first, boss: !!s.boss, coins: 0, items: [], levels: [] }
  meta.clr[id] = (meta.clr[id] || 0) + 1; if (r.mode === 'story') meta.done[id] = 1
  out.coins = s.boss ? 15 : first ? 8 : 4; meta.coins += out.coins; r.coinsRun += out.coins
  if (s.boss) {
    meta.items.cdie = (meta.items.cdie || 0) + 1; out.items.push('cdie')
    r.party.forEach(p => { meta.lv[p.id] = (meta.lv[p.id] || 0) + 1; out.levels.push({ id: p.id, lv: meta.lv[p.id] + 1 }) })
  }
  out.opened = Object.keys(STAGES).filter(x => isOpen(meta, x) && !was.has(x))
  return out
}
// 클리어한 뒤 이어질 이야기 장면 (합류 → 장 마무리)
export function pendingScenes(meta, id) {
  const out = [], h = Object.keys(JOINS).find(x => JOINS[x] === id)
  if (h && !meta.told[h + 'Meet']) out.push(h + 'Meet')
  if (h && !meta.told[h + 'Join']) out.push(h + 'Join')
  if (TALES[id] && !meta.told[TALES[id]]) out.push(TALES[id])
  return out
}

export const buy = (meta, k) => { if (!ITEMS[k].price || meta.coins < ITEMS[k].price) return false; meta.coins -= ITEMS[k].price; meta.items[k] = (meta.items[k] || 0) + 1; return true }
export const toggleParty = (meta, id) => { const p = meta.party; if (p.includes(id)) { if (p.length < 2) return false; meta.party = p.filter(x => x !== id) } else { if (p.length > 2) return false; meta.party = [...p, id] } return true }
// 장비: kind gear 장신구 / armor 방어구. 같은 것을 다시 고르면 벗는다. 바람 깃털(3)은 옛 저장에서만 남아 있다
export function wear(meta, kind, id, k) { const box = meta[kind]; box[id] = box[id] === k ? 0 : k }
export const GEAR_SHOP = [1, 2], ARMOR_SHOP = [0, 1, 2]

// ---------- 저장 ----------
export function importOld(d) {
  const m = d?.meta; if (!m) return null
  const o = Object.assign(newMeta(), { recruits: (m.recruits || ['hero']).filter(id => HEROES[id]), coins: m.coins | 0, lv: { ...m.lv }, tips: { ...m.tips }, rolls: m.rolls | 0 })
  if (!o.recruits.includes('hero')) o.recruits.unshift('hero')
  o.party = (m.party || []).filter(id => o.recruits.includes(id)).slice(0, 3); if (!o.party.length) o.party = ['hero']
  for (const k in ITEMS) o.items[k] = m.items?.[k] | 0
  for (const id in m.gear || {}) if (GEAR[m.gear[id]]) o.gear[id] = m.gear[id]
  for (const id in m.armor || {}) if (ARMOR[m.armor[id]]) o.armor[id] = m.armor[id]
  if (m.w069) { for (const id in m.w069.clr) if (STAGES[id]) o.clr[id] = m.w069.clr[id] } else for (const id in STAGES) if (m.cleared?.[ZONES[STAGES[id].k].id]) o.clr[id] = 1
  for (const id in m.journey077?.done || {}) if (STAGES[id] && m.journey077.done[id]) o.done[id] = 1
  for (const id in m.journey077?.found || {}) if (STAGES[id]) o.found[id] = { ...m.journey077.found[id] }
  if (Object.keys(o.clr).length || o.recruits.includes('dan')) o.clr['0-1'] ||= 1
  for (const k of ['signal', 'bridge', 'pledge']) if (m.s072?.[k] || o.recruits.includes('dan')) o.told[k] = 1
  if (o.recruits.includes('momo')) o.told.momo = 1
  for (const h in JOINS) { if (m.s073?.[h] || o.recruits.includes(h)) o.told[h + 'Meet'] = 1; if (o.recruits.includes(h)) o.told[h + 'Join'] = 1 }
  for (const k of ['chapter1', 'trail']) if (m.w069?.told?.[k]) o.told[k] = 1
  if (Object.keys(o.clr).length) o.told.opening = 1
  return o
}
const readJSON = (box, k) => { try { return JSON.parse(box.getItem(k)) } catch { return null } }
// 저장을 읽는다 → {meta, run, from}. from이 있으면 옛 게임에서 이어받은 것
export function load(box) {
  const d = readJSON(box, KEY)
  if (d?.meta?.recruits) return { meta: Object.assign(newMeta(), d.meta), run: d.run || null }
  for (const k of OLD) { const meta = importOld(readJSON(box, k)); if (meta && (meta.recruits.length > 1 || Object.keys(meta.clr).length)) return { meta, run: null, from: k } }
  return { meta: newMeta(), run: null, fresh: true }
}
export function save(box, meta, run) { try { box.setItem(KEY, JSON.stringify({ meta, run })) } catch { /* 저장할 수 없는 환경 */ } }
