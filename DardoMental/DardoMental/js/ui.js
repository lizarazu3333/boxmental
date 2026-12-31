// Paneles y botones 3D + puntero (rayo de los controles en RV, ratón en pantalla).
import * as THREE from 'three';
import { canvasTex, fitFont, wrapLines, roundRect } from './util.js';

const PX = 700; // píxeles por metro en las texturas

export class Button {
  constructor({ w, h, label, sub = '', onClick, color = '#2a2a3c', accent = '#c2185b', big = false }) {
    this.w = w; this.h = h; this.label = label; this.sub = sub; this.onClick = onClick;
    this.color = color; this.accent = accent; this.big = big; this.hover = false; this.selected = false; this.enabled = true;
    this.t = canvasTex(Math.round(w * PX), Math.round(h * PX));
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.t.tex, transparent: true, alphaTest: 0.08 }));
    this.mesh.userData.button = this;
    this.draw();
  }
  set(props) { Object.assign(this, props); this.draw(); }
  draw() {
    const { ctx: c, cv } = this.t, W = cv.width, H = cv.height;
    c.clearRect(0, 0, W, H);
    const bg = this.selected ? this.accent : this.color;
    c.fillStyle = bg; roundRect(c, 4, 4, W - 8, H - 8, Math.min(28, H / 4)); c.fill();
    if (this.hover) { c.lineWidth = 10; c.strokeStyle = '#ffd54f'; roundRect(c, 7, 7, W - 14, H - 14, Math.min(26, H / 4)); c.stroke(); }
    else if (!this.selected) { c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,0.25)'; roundRect(c, 5, 5, W - 10, H - 10, Math.min(27, H / 4)); c.stroke(); }
    c.fillStyle = this.enabled ? '#fff' : '#888'; c.textAlign = 'center'; c.textBaseline = 'middle';
    if (this.sub) {
      fitFont(c, this.label, W - 30, Math.round(H * 0.42), 800); c.fillText(this.label, W / 2, H * 0.38);
      c.fillStyle = this.selected ? '#fff' : '#c9ced8'; fitFont(c, this.sub, W - 24, Math.round(H * 0.24), 500); c.fillText(this.sub, W / 2, H * 0.74);
    } else { fitFont(c, this.label, W - 30, Math.round(H * (this.big ? 0.5 : 0.44)), 800); c.fillText(this.label, W / 2, H / 2 + 2); }
    this.t.tex.needsUpdate = true;
  }
}

export class Panel extends THREE.Group {
  constructor(w, h) {
    super();
    this.w = w; this.h = h; this.buttons = [];
    this.t = canvasTex(Math.round(w * PX), Math.round(h * PX));
    this.bg = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.t.tex, transparent: true }));
    this.add(this.bg);
    this.title = ''; this.lines = []; this.note = ''; this.noteColor = '#ffb74d';
    this.visible = false;
  }
  addButton(b, x, y) { b.mesh.position.set(x, y, 0.005); this.add(b.mesh); this.buttons.push(b); return b; }
  setContent({ title, lines, note, noteColor, titleY = 0.09, lineSize = 0.045 } = {}) {
    if (title !== undefined) this.title = title; if (lines !== undefined) this.lines = lines;
    if (note !== undefined) this.note = note; if (noteColor !== undefined) this.noteColor = noteColor;
    const { ctx: c, cv } = this.t, W = cv.width, H = cv.height;
    c.clearRect(0, 0, W, H);
    c.fillStyle = 'rgba(16,16,28,0.95)'; roundRect(c, 0, 0, W, H, 40); c.fill();
    c.lineWidth = 8; c.strokeStyle = '#4dd0e1'; roundRect(c, 5, 5, W - 10, H - 10, 36); c.stroke();
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    fitFont(c, this.title, W - 80, Math.round(0.075 * PX), 900); c.fillText(this.title, W / 2, titleY * PX);
    let y = titleY * PX + 0.085 * PX;
    c.font = `500 ${Math.round(lineSize * PX)}px system-ui, Roboto, sans-serif`;
    for (const line of this.lines) {
      c.fillStyle = '#e6e9ef';
      for (const l of wrapLines(c, line, W - 100)) { c.fillText(l, W / 2, y); y += lineSize * PX * 1.3; }
    }
    if (this.note) { c.fillStyle = this.noteColor; c.font = `600 ${Math.round(0.036 * PX)}px system-ui, sans-serif`; for (const l of wrapLines(c, this.note, W - 100)) { c.fillText(l, W / 2, y + 8); y += 0.036 * PX * 1.3; } }
    this.t.tex.needsUpdate = true;
  }
}

export class Pointer {
  constructor(renderer, camera, dom) {
    this.renderer = renderer; this.camera = camera; this.targets = []; this.enabled = true;
    this.onTrigger = null; this.onHoverSound = null; this.isBusy = () => false;
    this.ray = new THREE.Raycaster(); this.tmpM = new THREE.Matrix4(); this.mouse = new THREE.Vector2(); this.mouseHover = null;
    this.ctrls = [0, 1].map(i => {
      const ctrl = renderer.xr.getController(i);
      const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1)]);
      const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xffd54f }));
      line.scale.z = 3; ctrl.add(line);
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd54f }));
      const C = { i, ctrl, line, dot, hover: null };
      ctrl.addEventListener('selectstart', () => this._select(C));
      return C;
    });
    dom.addEventListener('pointermove', e => { this.mouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); this._mouseMove = true; });
    dom.addEventListener('pointerdown', e => {
      if (renderer.xr.isPresenting) return;
      this.mouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
      const b = this._hitMouse(); if (b) this._click(b); else if (this.onTrigger) this.onTrigger(null);
    });
  }
  setTargets(buttons) {
    for (const C of this.ctrls) { if (C.hover) C.hover.set({ hover: false }); C.hover = null; }
    if (this.mouseHover) { this.mouseHover.set({ hover: false }); this.mouseHover = null; }
    this.targets = buttons.filter(Boolean);
  }
  _meshes() { return this.targets.filter(b => b.enabled && this._visible(b.mesh)).map(b => b.mesh); }
  _owner(o) { while (o) { if (o.userData.button) return o.userData.button; o = o.parent; } return null; }
  _visible(o) { while (o) { if (!o.visible) return false; o = o.parent; } return true; }
  _click(b) { if (b && b.enabled && b.onClick) b.onClick(b); }
  _select(C) {
    if (!this.enabled || this.isBusy(C.i)) return;
    if (C.hover) this._click(C.hover); else if (this.onTrigger) this.onTrigger(C.i);
  }
  _hitMouse() {
    this.ray.setFromCamera(this.mouse, this.camera);
    const h = this.ray.intersectObjects(this._meshes(), true); return h.length ? this._owner(h[0].object) : null;
  }
  update() {
    const xr = this.renderer.xr.isPresenting;
    const showAny = xr && this.enabled && this.targets.length > 0;
    for (const C of this.ctrls) {
      const showRays = showAny && !this.isBusy(C.i);
      C.line.visible = showRays;
      let hit = null;
      if (showRays) {
        this.tmpM.identity().extractRotation(C.ctrl.matrixWorld);
        this.ray.ray.origin.setFromMatrixPosition(C.ctrl.matrixWorld);
        this.ray.ray.direction.set(0, 0, -1).applyMatrix4(this.tmpM);
        const h = this.ray.intersectObjects(this._meshes(), true);
        if (h.length) { hit = this._owner(h[0].object); C.line.scale.z = h[0].distance; } else C.line.scale.z = 3;
      }
      if (hit !== C.hover) { if (C.hover) C.hover.set({ hover: false }); if (hit) { hit.set({ hover: true }); this.onHoverSound && this.onHoverSound(); } C.hover = hit; }
    }
    if (!xr && this._mouseMove) {
      this._mouseMove = false;
      const hit = this.enabled ? this._hitMouse() : null;
      if (hit !== this.mouseHover) { if (this.mouseHover) this.mouseHover.set({ hover: false }); if (hit) hit.set({ hover: true }); this.mouseHover = hit; }
      this.renderer.domElement.style.cursor = hit ? 'pointer' : 'default';
    }
  }
}
