import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { BLUE, EMPTY, RED } from './hex-engine.js';
import { getBoardTheme } from './themes.js';

export class HexRenderer {
  constructor(canvas, size, prefs, onHexClick) {
    this.canvas = canvas;
    this.size = size;
    this.theme = getBoardTheme(prefs.boardId);
    this.onHexClick = onHexClick;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    this.camera.position.set(0, 12.5, 9.5);

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.enablePan = false;
    this.controls.minDistance = 7;
    this.controls.maxDistance = 22;
    this.controls.maxPolarAngle = Math.PI / 2.2;

    this.scene.add(new THREE.HemisphereLight(0xf8fafc, 0x0f172a, 0.95));
    const key = new THREE.DirectionalLight(0xfffbeb, 1.45);
    key.position.set(5, 14, 7);
    key.castShadow = true;
    this.scene.add(key);

    this.hexMeshes = [];
    this._buildBoard();
    this._setupClick();
    this.resize();
  }

  _hexPos(r, c) {
    const R = 0.56;
    const dx = Math.sqrt(3) * R;
    const dz = 1.5 * R;
    const mid = (this.size - 1) / 2;
    const x = (c - mid) * dx + (r - mid) * (dx / 2);
    const z = (r - mid) * dz;
    return { x, z };
  }

  _buildBoard() {
    if (this.boardGroup) this.scene.remove(this.boardGroup);
    this.boardGroup = new THREE.Group();
    this.hexMeshes = [];

    const R = 0.52;
    const hexGeo = new THREE.CylinderGeometry(R, R * 1.04, 0.22, 6);

    for (let r = 0; r < this.size; r++) {
      for (let c = 0; c < this.size; c++) {
        const { x, z } = this._hexPos(r, c);
        const mat = new THREE.MeshStandardMaterial({ color: this.theme.tile, roughness: 0.45, metalness: 0.15 });
        const m = new THREE.Mesh(hexGeo, mat);
        m.position.set(x, 0, z);
        m.receiveShadow = true;
        m.castShadow = true;
        m.userData = { r, c };
        this.boardGroup.add(m);
        this.hexMeshes.push(m);

        // Edge indicators for Red (top/bottom) and Blue (left/right)
        if (r === 0 || r === this.size - 1) {
          const dot = new THREE.Mesh(
            new THREE.CylinderGeometry(0.1, 0.1, 0.04, 12),
            new THREE.MeshBasicMaterial({ color: this.theme.p1 })
          );
          dot.position.set(x, 0.12, z + (r === 0 ? -0.35 : 0.35));
          this.boardGroup.add(dot);
        }
        if (c === 0 || c === this.size - 1) {
          const dot = new THREE.Mesh(
            new THREE.CylinderGeometry(0.1, 0.1, 0.04, 12),
            new THREE.MeshBasicMaterial({ color: this.theme.p2 })
          );
          dot.position.set(x + (c === 0 ? -0.35 : 0.35), 0.12, z);
          this.boardGroup.add(dot);
        }
      }
    }
    this.scene.add(this.boardGroup);
  }

  _setupClick() {
    const ray = new THREE.Raycaster();
    const ptr = new THREE.Vector2();
    let down = null;
    this.canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
    this.canvas.addEventListener('pointerup', (e) => {
      if (!down) return;
      const dist = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      down = null;
      if (dist > 6) return;
      const rect = this.canvas.getBoundingClientRect();
      ptr.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ptr.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      ray.setFromCamera(ptr, this.camera);
      const hits = ray.intersectObjects(this.hexMeshes);
      if (hits.length > 0) {
        const { r, c } = hits[0].object.userData;
        this.onHexClick(r, c);
      }
    });
  }

  syncBoard(board, winningPath = []) {
    const winSet = new Set(winningPath.map(([r, c]) => `${r},${c}`));
    for (const m of this.hexMeshes) {
      const { r, c } = m.userData;
      const v = board[r][c];
      if (v === EMPTY) {
        m.material.color.setHex(this.theme.tile);
        m.material.emissive.setHex(0x000000);
        m.position.y = 0;
      } else {
        m.material.color.setHex(v === RED ? this.theme.p1 : this.theme.p2);
        m.material.emissive.setHex(winSet.has(`${r},${c}`) ? 0x333333 : 0x000000);
        m.position.y = winSet.has(`${r},${c}`) ? 0.14 : 0.06;
      }
    }
  }

  // Online guests play Blue, so their camera looks from the opposite side of the board.
  setPerspective(flipped) {
    this.camera.position.set(0, 12.5, flipped ? -9.5 : 9.5);
    this.controls.update();
  }

  setSize(size) { this.size = size; this._buildBoard(); }
  setTheme(boardId) { this.theme = getBoardTheme(boardId); this._buildBoard(); }
  resize() {
    const p = this.canvas.parentElement;
    if (!p || !p.clientWidth || !p.clientHeight) return;
    this.camera.aspect = p.clientWidth / p.clientHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(p.clientWidth, p.clientHeight, false);
  }
  renderLoop() {
    const tick = () => { requestAnimationFrame(tick); this.controls.update(); this.renderer.render(this.scene, this.camera); };
    requestAnimationFrame(tick);
  }
}
