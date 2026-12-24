// 3D-модель товару: паспорт Hettich і файл виробника. Будується по потребі — коли товар стоїть у виробі.
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three'; import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'; import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { articleOf, hettichUrls, MODEL_STATE, modelState, needPasport, withMiss, withModel, withPasport, type Pasport } from '../domain/model3d';
import { usedIds } from '../domain/catalogEdit';
import type { CatalogItem, Item } from '../domain/types';
import { fetchPasport, modelUrl, notFound, server, uploadStep, useServer } from '../server';
import { setDb, useDb } from '../store';
import { Badge, Button, FileButton, LinkButton, Note, toast } from './kit';

const today = () => new Date().toISOString().slice(0, 10);
const n = (v: number) => String(v).replace('.', ','), day = (d?: string) => d ? d.split('-').reverse().join('.') : '';
const MOUNT: Record<string, string> = { overlay: 'накладна', inset: 'вкладна', 'half overlay': 'напівнакладна' };
const ROWS: [keyof Pasport, string, (p: Pasport) => string | null][] = [
  ['cup', 'Чашка', p => p.cup != null ? `⌀${n(p.cup)} мм` + (p.cupDepth != null ? `, глибина ${n(p.cupDepth)}` : '') : null],
  ['doorMin', 'Товщина фасаду', p => p.doorMin != null && p.doorMax != null ? `${n(p.doorMin)}–${n(p.doorMax)} мм` : null],
  ['angle', 'Кут відкривання', p => p.angle != null ? `${n(p.angle)}°` : null],
  ['base', 'Планка', p => p.base != null ? `${n(p.base)} мм` : null],
  ['drill', 'Присадка чашки', p => p.drill ?? null],
  ['mounting', 'Монтаж', p => p.mounting ? MOUNT[p.mounting] || p.mounting : null],
  ['length', 'Довжина', p => p.length != null ? `${n(p.length)} мм` : null],
  ['kt', 'Мін. глибина корпусу KT', p => p.kt != null ? `${n(p.kt)} мм` : null],
  ['b1', 'Між отворами b1', p => p.b1 != null ? `${n(p.b1)} мм` : null],
  ['eb', 'Монтажна ширина EB', p => p.eb != null ? `${n(p.eb)} мм` : null],
  ['load', 'Навантаження', p => p.load != null ? `${n(p.load)} кг` : null],
];
/** Зміна товару від його поточного стану: відповідь сервера приходить пізніше, і старий знімок затер би паспорт. */
const put = (id: string, f: (c: CatalogItem) => CatalogItem) => setDb(d => ({ ...d, catalog: d.catalog.map(x => x.id === id ? f(x) : x) }));

/** Паспорти по потребі: відкрили виріб — товари Hettich у ньому без паспорта отримують його з eShop, по одному. */
export function usePasports(it: Item) {
  const db = useDb(), key = needPasport(usedIds(it), db.catalog, today()).map(x => x.id).join();
  useEffect(() => { if (!key) return; let stop = false; void (async () => {
    if (!(await server())) return;
    for (const { id, a } of needPasport(usedIds(it), db.catalog, today())) { if (stop) return;
      try { const r = await fetchPasport(a); put(id, x => withPasport(x, r.pasport, r.url, today())) }
      catch (e) { if (notFound(e)) put(id, x => withMiss(x, today())); else return } }
  })(); return () => { stop = true } }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
}

export function ModelBlock({ c }: { c: CatalogItem }) {
  const a = articleOf(c), srv = useServer(), [busy, sb] = useState(''), m = c.model, st = modelState(c);
  if (!a) return null;
  const pas = async () => { sb('pas'); try { const r = await fetchPasport(a); put(c.id, x => withPasport(x, r.pasport, r.url, today())); toast('Розміри з Hettich записано', 'ok') } catch (e) { if (notFound(e)) put(c.id, x => withMiss(x, today())); toast((e as Error).message, 'bad') } sb('') };
  const step = async (f: File) => { sb('step'); try { const r = await uploadStep(a, f); put(c.id, x => withModel(x, r, today())); toast(`Модель додано: ${r.size.map(n).join(' × ')} мм`, 'ok') } catch (e) { toast((e as Error).message, 'bad') } sb('') };
  const rows = m?.pasport ? ROWS.map(([k, l, f]) => [k, l, f(m.pasport!)] as const).filter(r => r[2]) : [];
  return <section className="k-model" aria-labelledby={'mdl-' + c.id}>
    <h3 id={'mdl-' + c.id}>3D-модель <Badge tone={st === 'pryblyzno' ? 'warn' : 'info'}>{MODEL_STATE[st]}</Badge></h3>
    {rows.length > 0 && <dl className="k-model-dl">{rows.map(([k, l, v]) => <div key={k}><dt>{l}</dt><dd>{v}</dd></div>)}</dl>}
    {m?.pasport && <p className="k-mut k-small">Паспорт Hettich {a}, <a href={m.url} target="_blank" rel="noreferrer">сторінка eShop</a>, {day(m.at)}.</p>}
    {!m?.pasport && <p className="k-mut k-small">{m?.miss ? `На сторінках Hettich розмірів ${a} не знайшли (${day(m.miss)}). ` : ''}Без паспорта модель приблизна, а «чи влізе» — невідомо.</p>}
    {m?.file && <><ModelView file={m.file} srv={srv} /><p className="k-mut k-small">Модель виробника, габарит {m.size?.map(n).join(' × ')} мм, додано {day(m.fileAt)}. Лише для ваших проєктів: умови CADENAS забороняють збирати з цих файлів базу й передавати їх стороннім.</p></>}
    {srv ? <div className="k-model-act">
      <Button size="sm" loading={busy === 'pas'} onClick={pas}>{m?.pasport ? 'Оновити розміри' : 'Взяти розміри з Hettich'}</Button>
      <LinkButton size="sm" href={m?.url || hettichUrls(a)[0]} target="_blank" rel="noreferrer">Відкрити Hettich CAD</LinkButton>
      <FileButton size="sm" accept=".stp,.step" onFiles={f => f[0] && void step(f[0])}>{busy === 'step' ? 'Переводжу…' : m?.file ? 'Замінити STEP' : 'Додати STEP'}</FileButton>
    </div> : <Note>Паспорт і модель виробника додаються, коли програму запущено через npm run dev.</Note>}
    {srv && !m?.file && <p className="k-mut k-small">На сторінці товару: «Hettich CAD» → Formats → STEP AP214 → кнопка CAD. Завантажений файл додайте сюди.</p>}
  </section>;
}

/** Перегляд моделі виробника: обертання мишею, без розмітки шафи. Контекст WebGL звільняємо одразу: їх у браузері мало, а головна 3D-сцена теж потребує свого. */
function ModelView({ file, srv }: { file: string; srv: boolean }) {
  const box = useRef<HTMLDivElement>(null), [err, se] = useState('');
  useEffect(() => { const el = box.current; if (!el || !srv) return; let dead = false;
    const ren = new THREE.WebGLRenderer({ antialias: true, alpha: true }); ren.setPixelRatio(Math.min(2, devicePixelRatio)); el.appendChild(ren.domElement);
    const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(35, 1, 1, 5000), ctl = new OrbitControls(cam, ren.domElement), sun = new THREE.DirectionalLight('#ffffff', 1.6); sun.position.set(1, 2, 3); sc.add(new THREE.HemisphereLight('#ffffff', '#666666', 2.2), sun);
    const draw = () => { if (!dead) ren.render(sc, cam) }, fit = () => { const w = el.clientWidth || 320, h = el.clientHeight || 240; ren.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); draw() };
    const ro = new ResizeObserver(fit); ro.observe(el); fit(); ctl.addEventListener('change', draw);
    new GLTFLoader().load(modelUrl(file), g => { if (dead) return; const b = new THREE.Box3().setFromObject(g.scene), c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length(); g.scene.position.sub(c); sc.add(g.scene); cam.position.set(r * .9, r * .6, r * 1.1); ctl.target.set(0, 0, 0); ctl.update(); draw() }, undefined, () => { if (!dead) se('Файл моделі не знайдено в katalog/modeli. Додайте STEP ще раз.') });
    return () => { dead = true; ro.disconnect(); ctl.dispose(); sc.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); for (const x of ([] as THREE.Material[]).concat(m.material)) x.dispose() } }); ren.dispose(); ren.forceContextLoss(); el.innerHTML = '' } }, [file, srv]);
  return err ? <Note tone="warn">{err}</Note> : <div className="k-model-view" ref={box} role="img" aria-label="Модель виробника, обертається мишею" />;
}
