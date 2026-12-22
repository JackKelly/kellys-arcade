import { passengerOffset } from "./boarding";
import * as T from "three";
import { stations, limits } from "./drive";
export function world(data, images, canvas) {
  const gl = new T.WebGLRenderer({
    canvas,
    antialias: devicePixelRatio < 1.4,
    powerPreference: "high-performance",
  });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(60, 1, 0.12, 1050);
  function resize() {
    let w = canvas.clientWidth,
      h = canvas.clientHeight;
    gl.setPixelRatio(
      Math.min(1.65, Math.sqrt(1750000 / (w * h)), devicePixelRatio),
    );
    gl.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = Math.max(
      42,
      Math.min(78, (2 * Math.atan(0.95 / camera.aspect) * 180) / Math.PI),
    );
    camera.updateProjectionMatrix();
  }
  resize();
  addEventListener("resize", resize);
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const route = new T.CatmullRomCurve3(data.route.map(([x, z]) => V(x, 0, z)));
  route.arcLengthDivisions = 12000;
  const pos = (s) => route.getPointAt(Math.max(0, Math.min(1, s / 8212)));
  const tangent = (s) =>
    pos(s + 5)
      .sub(pos(s - 5))
      .normalize();
  function at(s, l = 0, y = 0) {
    const p = pos(s),
      d = tangent(s);
    return p
      .addScaledVector(d, s < 0 ? s : s > 8212 ? s - 8212 : 0)
      .add(V(-d.z * l, y, d.x * l));
  }
  function tex(img) {
    const t = new T.Texture(img);
    t.colorSpace = T.SRGBColorSpace;
    t.needsUpdate = true;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 1;
    return t;
  }
  function paint(w, h, draw) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    draw(c.getContext("2d"));
    return tex(c);
  }
  const sky = tex(images.skyp);
  const dome = new T.Mesh(
    new T.SphereGeometry(940, 48, 24),
    new T.MeshBasicMaterial({ map: sky, side: T.BackSide, fog: false }),
  );
  scene.add(dome);
  scene.fog = new T.FogExp2(0xcbd5de, 0.00255);
  const sun = new T.DirectionalLight(0xffecce, 1.65);
  sun.position.set(-0.5, 1, 0.45);
  scene.add(new T.HemisphereLight(0xeaf2ff, 0xb7a598, 1.54), sun, sun.target);
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = T.PCFShadowMap;
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {
    left: -50,
    right: 50,
    bottom: -50,
    top: 50,
    near: 1,
    far: 210,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.045;
  sun.shadow.bias = -0.0003;
  let shadowCell = -99;
  let seed = 19;
  function rnd() {
    return (seed = (seed * 16807) % 2147483647) / 2147483647;
  }
  const brick = tex(images.red_brick_03),
    stone = tex(images.concrete_wall_004),
    gravel = tex(images.gravel);
  const slate = tex(images.roof_slates_02);
  const fronts = [
    images.red_brick_03,
    images.brown_brick_02,
    images.concrete_tile_facade,
  ].map((surface, type) =>
    paint(1024, 1024, (c) => {
      c.drawImage(surface, 0, 0, 1024, 1024);
      for (let j = 0; j < 3; j++) {
        c.fillStyle = "#170f0938";
        c.fillRect(0, j * 341, 1024, 17);
        c.fillStyle = "#fff3de55";
        c.fillRect(0, j * 341, 1024, 6);
      }
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 3; j++) {
          const x = i * 256 + 64,
            y = j * 341 + 67;
          c.fillStyle = "#352d29";
          c.fillRect(x - 8, y - 7, 150, 207);
          c.fillStyle = "#c0bcb1";
          c.fillRect(x, y, 132, 198);
          const g = c.createLinearGradient(x, y, x + 60, y + 190);
          g.addColorStop(0, "#687683");
          g.addColorStop(0.65, rnd() > 0.7 ? "#847666" : "#263038");
          g.addColorStop(1, "#131e25");
          c.fillStyle = g;
          c.fillRect(x + 6, y + 7, 120, 181);
          c.globalAlpha = 0.35;
          c.drawImage(
            images.skyp,
            i * 200,
            j * 45,
            280,
            365,
            x + 6,
            y + 7,
            120,
            181,
          );
          c.globalAlpha = 1;
          if (rnd() < 0.5) {
            c.fillStyle = "#e0d5ba90";
            c.fillRect(x + 6, y + 7, 120, 15 + rnd() * 96);
          }
          if (type === 2) {
            c.fillStyle = "#18232b";
            c.fillRect(x - 58, y, 58, 198);
            c.fillRect(x + 132, y, 58, 198);
          }
          c.fillStyle = "#110b0970";
          c.fillRect(x, y, 132, 12);
          c.fillRect(x, y, 8, 198);

          c.fillStyle = "#b5b4ae";
          c.fillRect(x + 63, y, 5, 190);
          c.fillRect(x, y + 65, 132, 6);
          c.fillRect(x - 12, y + 194, 156, 10);
        }
    }),
  );
  const sleepers = paint(512, 512, (c) => {
    c.drawImage(images.gravel, 0, 0, 512, 512);
    for (let i = 0; i < 6; i++) {
      c.fillStyle = "#4f4640";
      c.fillRect(67, i * 85, 378, 34);
      c.fillStyle = "#807972";
      c.fillRect(67, i * 85, 378, 27);
    }
  });
  const platform = paint(512, 512, (c) => {
    c.drawImage(images.concrete_wall_004, 0, 0, 512, 512);
    c.strokeStyle = "#343131";
    c.lineWidth = 2;
    for (let i = 0; i < 512; i += 128) {
      c.strokeRect(i, 0, 128, 512);
      c.strokeRect(0, i, 512, 128);
    }
  });
  const base = new T.Mesh(
    new T.PlaneGeometry(7500, 5000),
    new T.MeshBasicMaterial({ map: tex(images.london) }),
  );
  base.rotation.x = -Math.PI / 2;
  base.position.set(-2750, -7, -1000);
  scene.add(base);
  const mats = new Map();
  function mat(map) {
    if (!mats.has(map))
      mats.set(
        map,
        new T.MeshLambertMaterial({
          map: map || null,
          vertexColors: true,
          side: T.DoubleSide,
        }),
      );
    return mats.get(map);
  }
  const blocks = new Map(),
    col = new T.Color();
  let current = 0;
  function group(key) {
    if (!blocks.has(key)) blocks.set(key, { batches: new Map(), objects: [] });
    return blocks.get(key);
  }
  function quad(a, b, c, d, color, map = null, w = 1, h = 1) {
    const batches = group(current).batches;
    if (!batches.has(map))
      batches.set(map, { p: [], uv: [], colors: [], indices: [] });
    const { p, uv, colors, indices } = batches.get(map),
      i = p.length / 3;
    col.set(color);
    for (const v of [a, b, c, d]) {
      p.push(v.x, v.y, v.z);
      colors.push(col.r, col.g, col.b);
    }
    uv.push(0, 0, w, 0, w, h, 0, h);
    indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  function beam(a, b, width, height, color, map = null, tile = 3) {
    const dx = b.x - a.x,
      dz = b.z - a.z,
      len = Math.hypot(dx, dz) || 0.01;
    const r = V(-dz / len, 0, dx / len).multiplyScalar(width / 2),
      up = V(0, height, 0);
    const p = a.clone().sub(r),
      q = a.clone().add(r),
      u = b.clone().add(r),
      v = b.clone().sub(r);
    const [P, Q, U, W] = [p, q, u, v].map((x) => x.clone().add(up));
    quad(P, Q, U, W, color, map, width / tile, len / tile);
    if (height > 0.001) {
      quad(p, v, W, P, color, map, len / tile, height / tile);
      quad(u, q, Q, U, color, map, len / tile, height / tile);
      quad(q, p, P, Q, color, map, width / tile, height / tile);
      quad(v, u, U, W, color, map, width / tile, height / tile);
      if (a.y > 1) quad(p, q, u, v, color, map, width / tile, len / tile);
    }
  }
  function along(s, e, l, y, w, h, c, m, t) {
    beam(at(s, l, y), at(e, l, y), w, h, c, m, t);
  }
  function across(s, l, r, y, w, h, c, m, t) {
    beam(at(s, l, y), at(s, r, y), w, h, c, m, t);
  }
  function pole(s, l, y, h, w, c) {
    along(s - w / 2, s + w / 2, l, y, w, h, c);
  }
  function sign(s, l, y, width, height, text, bg = "#172d43", fg = "white") {
    const W = Math.round((160 * width) / height);
    const map = paint(W, 160, (c) => {
      c.fillStyle = bg;
      c.fillRect(0, 0, 768, 160);
      c.fillStyle = fg;
      c.textAlign = "center";
      c.font = "bold 96px sans-serif";
      c.fillText(text, W / 2, 114, W - 10);
    });
    const obj = new T.Mesh(
      new T.PlaneGeometry(width, height),
      new T.MeshBasicMaterial({ map }),
    );
    obj.position.copy(at(s - 0.2, l, y));
    obj.lookAt(at(s - 8, l, y));
    group(current).objects.push(obj);
    scene.add(obj);
  }
  const centers = Array.from({ length: 83 }, (_, i) => pos(i * 100));
  function nearest(x, z) {
    let best = Infinity,
      key = 0;
    for (let i = 0; i < centers.length; i++) {
      let p = centers[i],
        d = (x - p.x) ** 2 + (z - p.z) ** 2;
      if (d < best) {
        key = i;
        best = d;
      }
    }
    return key;
  }
  for (const [h, points] of data.buildings) {
    const [x, z] = points[0];
    current = nearest(x, z);
    const c = [0xffffff, 0xd8d1c7, 0xc2b2a6, 0xb89983, 0xe4c9ae][
      Math.floor(rnd() * 5)
    ];
    const top = h - 5;
    const type = h > 18 ? 2 : rnd() < 0.45 ? 1 : 0;
    const front = fronts[type];
    const near = centers[current].distanceTo(V(x, 0, z)) < 103;
    const pitched = near && h < 15 && points.length <= 12;
    const ridge = V(0, top + 2, 0);
    for (const [u, v] of points.slice(1)) {
      ridge.x += u / (points.length - 1);
      ridge.z += v / (points.length - 1);
    }

    const contour = points.map(([x, z]) => new T.Vector2(x, z));
    for (let j = 1; j < points.length; j++) {
      let a = V(points[j - 1][0], -7, points[j - 1][1]),
        b = V(points[j][0], -7, points[j][1]);
      const A = V(a.x, top, a.z),
        B = V(b.x, top, b.z);
      if (pitched && A.distanceTo(ridge) < 18) {
        quad(A, B, ridge, ridge, 0xa3a5ad, slate, A.distanceTo(B) / 4, 1.3);
        if (j === 1) {
          const foot = A.clone().lerp(ridge, 0.59);
          beam(
            foot,
            foot.clone().add(V(0.84, 0, 0)),
            0.65,
            1.6,
            0xbe8870,
            brick,
          );
          for (const dx of [0.16, 0.64])
            beam(
              foot.clone().add(V(dx, 1.6, 0)),
              foot.clone().add(V(dx + 0.16, 1.6, 0)),
              0.2,
              0.46,
              0x9b5036,
            );
        }
      }
      if (near && A.distanceTo(B) > 2) beam(A, B, 0.23, 0.2, 0x484442);
      quad(
        a,
        b,
        V(b.x, top, b.z),
        V(a.x, top, a.z),
        c,
        front,
        Math.max(0.25, Math.round(a.distanceTo(b) / 2.5) / 4),
        Math.ceil(h / 3) / 3,
      );
    }
    const tris = T.ShapeUtils.triangulateShape(contour, []);
    for (const [a, b, c] of tris) {
      const p = (i) => V(contour[i].x, top, contour[i].y);
      quad(p(a), p(b), p(c), p(c), 0x56524d);
    }
  }
  for (const points of data.roads)
    for (let i = 1; i < points.length; i++) {
      const [x, z] = points[i - 1],
        [u, v] = points[i];
      current = nearest(x, z);
      beam(V(x, -6.98, z), V(u, -6.98, v), 7, 0, 0x554f49);
    }
  function track(a, b, other) {
    const dir = b.clone().sub(a).normalize(),
      R = V(-dir.z, 0, dir.x);
    const line = (l, y, w, h, c, m, t) => {
      const offset = R.clone().multiplyScalar(l);
      offset.y = y;
      beam(a.clone().add(offset), b.clone().add(offset), w, h, c, m, t);
    };
    line(
      0,
      -0.61,
      3.7,
      0.36,
      other ? 0xf1e4d8 : 0xffffff,
      other ? sleepers : gravel,
      other ? 3.7 : 4.8,
    );
    for (const k of [-0.718, 0.718]) {
      line(k, -0.17, 0.12, 0.14, 0x422f25);
      line(k, -0.03, 0.075, 0.035, 0xcac8bf);
    }
    if (!other) {
      line(1.24, -0.12, 0.1, 0.19, 0x69564a);
      line(1.24, 0.07, 0.1, 0.02, 0xe0dace);
    }
  }
  for (const points of data.tracks)
    for (let i = 1; i < points.length; i++) {
      const [x, z] = points[i - 1],
        [u, v] = points[i];
      current = nearest(x, z);
      const steps = Math.ceil(Math.hypot(x - u, z - v) / 32);
      for (let i = 0; i < steps; i++) {
        const p = V(x, -0.055, z),
          q = V(u, -0.055, v),
          a = p.clone().lerp(q, i / steps),
          b = p.lerp(q, (i + 1) / steps);
        current = nearest(a.x, a.z);
        if (centers[current].distanceTo(a) < 80) track(a, b, true);
      }
    }
  const ivy = paint(512, 512, (c) => {
    c.drawImage(images.leafy_grass, 0, 0, 512, 512);
    c.globalCompositeOperation = "destination-in";
    c.beginPath();
    c.moveTo(0, 0);
    for (let x = 0; x <= 512; x += 4)
      c.lineTo(
        x,
        185 + 90 * Math.sin(x * 0.06) + 65 * Math.sin(x * 0.024) + rnd() * 110,
      );
    c.lineTo(512, 0);
    c.fill();
  });
  mat(ivy).alphaTest = 0.45;
  const tunnels = [
    [1052, 1171],
    [1359, 1381],
    [1474, 1530],
  ];
  for (let s = -60; s < 8220; s += 4) {
    current = Math.max(0, Math.round(s / 100));
    track(at(s), at(s + 4), false);
    const bridge = s >= 6808 && s < 7092;
    const cutting = s >= 312 && s < 1980;
    along(
      s,
      s + 4,
      0,
      -0.94,
      bridge ? 31 : s > 7600 ? 100 : 19,
      0.3,
      0x867869,
      gravel,
    );
    for (const k of [-1, 1]) {
      const l = k * (cutting ? 8 : 7);
      if (cutting) along(s, s + 4, l, -1, 0.5, 6, 0x997c67, brick);
      else if (bridge) {
        along(s, s + 4, k * 14, 0, 0.25, 1.2, 0x585c5c);
        pole(s, k * 14, 0, 3, 0.25, 0x75797a);
      } else if (s < 7650)
        along(s, s + 4, l, -0.85, 0.36, 1.22, 0x917768, brick);
      if (cutting) {
        along(s, s + 4, l, 5, 0.72, 0.22, 0xa29783, stone);
        if (s % 8 === 0)
          along(
            s - 0.31,
            s + 0.31,
            l - k * 0.26,
            -0.6,
            0.62,
            5.7,
            0x977b6e,
            brick,
          );
        if (s % 12 === 0) pole(s, l - k * 0.56, -0.45, 5.55, 0.105, 0x393b37);
        if (rnd() < 0.36) {
          const side = l - k * 0.42;
          quad(
            at(s, side, 3.5),
            at(s + 4, side, 3.5),
            at(s + 4, side, 5.25),
            at(s, side, 5.25),
            0x819362,
            ivy,
          );
        }
        for (const y of [0.62, 0.79])
          along(s, s + 4, l - k * 0.64, y, 0.08, 0.08, 0x2a2824);
      } else if (!bridge && s < 7650) {
        along(s, s + 4, l, 0.37, 0.51, 0.12, 0xaaa393, stone);
        if (s % 8 === 0) pole(s, l, 0.48, 1.32, 0.075, 0x444746);
        for (const y of [0.85, 1.35, 1.74])
          along(s, s + 4, l, y, 0.045, 0.046, 0x464d50);
      }
      if (bridge) {
        const left = at(s, k * 14, 1),
          right = at(s + 4, k * 14, 1);
        const high = at(s + 2, k * 14, 3);
        beam(left, high, 0.19, 0.2, 0x414947);
        beam(high, right, 0.19, 0.2, 0x414947);
        along(s, s + 4, k * 14, 3, 0.3, 0.23, 0x484f4c);
      }
    }
    if (tunnels.some(([a, b]) => s >= a && s < b)) {
      along(s, s + 4, 0, 5.2, 17, 2, 0x3e3028, brick);
      if (s % 12 === 0) along(s, s + 1, -3, 5, 0.22, 0.15, 0xffe1ae);
    }
  }
  // Pool fasteners for the immediate foreground instead of modelling the full 8 km.
  const fittings = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshLambertMaterial(),
    112 * 7,
  );
  fittings.frustumCulled = false;
  scene.add(fittings);
  const partMatrix = new T.Object3D();
  let lastSleeper = -1;
  function updateFittings(s) {
    const start = Math.max(0, Math.floor((s + 50) / 0.67) - 3);
    if (lastSleeper === start) return;
    let count = 0;
    for (let i = start; i < start + 112; i++) {
      const distance = -50 + i * 0.67,
        p = at(distance),
        d = tangent(distance);
      partMatrix.rotation.y = Math.atan2(-d.x, -d.z);
      function clip(x, y, w, h, length, color) {
        partMatrix.position.set(p.x - d.z * x, y, p.z + d.x * x);
        partMatrix.scale.set(w, h, length);
        partMatrix.updateMatrix();
        fittings.setMatrixAt(count, partMatrix.matrix);
        if (lastSleeper === -1) fittings.setColorAt(count, col.set(color));
        count++;
      }
      for (const k of [-0.718, 0.718]) {
        clip(k, -0.143, 0.44, 0.035, 0.23, 0x493627);
        for (const dx of [-0.129, 0.129])
          clip(k + dx, -0.099, 0.081, 0.066, 0.14, 0x89563a);
      }
      if (i % 4 === 0) clip(1.24, -0.085, 0.21, 0.17, 0.19, 0x938779);
      else clip(1.24, -0.12, 0, 0, 0, 0x938779);
    }
    fittings.instanceMatrix.needsUpdate = true;
    lastSleeper = start;
  }
  for (let s = -50; s < 8220; s += 0.67) {
    current = Math.max(0, Math.round(s / 100));
    across(
      s,
      -1.29,
      1.29,
      -0.245,
      0.245,
      0.09,
      rnd() > 0.42 ? 0xc7bcab : 0xa99a88,
      stone,
    );
  }
  // Tree cards with layered, translucent leaf clusters, placed at mapped trees and cutting edges.
  const leaves = paint(512, 512, (c) => {
    c.fillStyle = "#382f26";
    c.fillRect(246, 222, 19, 290);
    for (let j = 0; j < 145; j++) {
      let a = rnd() * 6.28,
        r = 180 * Math.sqrt(rnd()),
        x = 256 + r * Math.sin(a),
        y = 210 + r * Math.cos(a) * 0.85;
      c.strokeStyle = "#403a2f";
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(254, 380);
      c.lineTo(x, y);
      c.stroke();
      const light = rnd() * 17 + 9;
      for (let i = 0; i < 460; i++) {
        let u = rnd() * 6.28,
          h = rnd() * 54;
        c.fillStyle =
          "hsl(" +
          (70 + rnd() * 35) +
          ",34%," +
          (light + 12 * Math.sin(u) + rnd() * 12) +
          "%)";
        c.fillRect(
          x + h * Math.cos(u),
          y - h * Math.sin(u),
          rnd() * 7 + 2,
          rnd() * 6 + 2,
        );
      }
    }
  });
  mat(leaves).alphaTest = 0.46;
  function tree(x, z, y, size) {
    for (const a of [0, 1.57]) {
      const u = (Math.cos(a) * size) / 2,
        v = (Math.sin(a) * size) / 2;
      quad(
        V(x - u, y, z - v),
        V(x + u, y, z + v),
        V(x + u, y + size, z + v),
        V(x - u, y + size, z - v),
        0xffffff,
        leaves,
      );
    }
  }
  for (const [x, z] of data.trees) {
    current = nearest(x, z);
    const p = centers[current],
      d = tangent(current * 100);
    if (Math.abs((x - p.x) * d.z - (z - p.z) * d.x) > 12)
      tree(x, z, -7, 10 + rnd() * 10);
  }
  for (let s = 240; s < 6350; s += 5 + rnd() * 12) {
    current = Math.round(s / 100);
    let p = at(s, (rnd() > 0.5 ? 1 : -1) * (12 + rnd() * 10));
    tree(p.x, p.z, s < 1980 ? 1 : -6, 9 + rnd() * 9);
  }
  // Battersea Power Station and its four fluted chimneys.
  current = 66;
  for (const x of [-5231, -5128])
    for (const z of [-1365, -1255]) {
      const chimney = new T.Mesh(
        new T.CylinderGeometry(3.8, 5.7, 54, 24),
        new T.MeshLambertMaterial({ color: 0xe2ddd4 }),
      );
      chimney.position.set(x, 65, z);
      scene.add(chimney);
      beam(V(x, 0, z - 9), V(x, 0, z + 9), 18, 41, 0xae7254, brick);
    }
  const ripples = tex(images.concrete_wall_004);
  ripples.repeat.set(25, 55);
  const water = new T.Mesh(
    new T.PlaneGeometry(1800, 290),
    new T.MeshLambertMaterial({ color: 0x898776, map: ripples }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(-5358, -6, -1631);
  scene.add(water);
  const passengers = [];
  const limb = new T.SphereGeometry(0.5, 9, 7);
  for (const [index, [name, stop, number]] of stations.entries()) {
    const first = [-110, 1258, 7995][index],
      end = [28, 1423, 8220][index];
    for (let s = first; s < end; s += 4) {
      current = Math.max(0, Math.round(s / 100));
      along(s, s + 4, -3.6, -0.85, 4, 1.74, 0xe0ded8, platform, 4);
      along(s, s + 4, -1.59, 0.59, 0.08, 0.15, 0x44433c);
      along(s, s + 4, -2.14, 0.9, 0.34, 0.02, 0xb69d78, stone);
      along(s, s + 4, -5.45, 0.88, 0.14, 1.2, 0x797a71, stone);
      if ((s - first) % 8 === 0) {
        pole(s, -5.4, 2, 1.02, 0.08, 0x393d40);
        along(s, s + 8, -5.4, 3, 0.08, 0.08, 0x474848);
      }
      along(s, s + 4, -1.77, 0.9, 0.32, 0.02, 0xf4f1dd);
      along(s, s + 4, -2.42, 0.91, 0.11, 0.015, 0xffcd45);
      if (s < end - 12 || index === 2) {
        along(s, s + 4, -3.97, 4.56, 5, 0.23, 0x525758);
        along(s, s + 4, -1.54, 4.38, 0.16, 0.38, 0xeee5cf);
        along(s, s + 4, -2.65, 4.46, 0.1, 0.12, 0xfff9e9);
        if ((s - first) % 12 === 0) {
          pole(s, -4, 0.89, 3.68, 0.16, 0x235458);
          across(s, -5.6, -1.55, 4.18, 0.17, 0.22, 0x305757);
          if ((s - first) % 36 === 0 || s === 10)
            sign(s, -3.65, 3.5, 3.6, 0.72, name);
        }
      }
      if (rnd() < 0.65 && index !== 2 && s < stop + 17) {
        const waiting = -3.03 - rnd() * 0.52,
          p = at(s, waiting, 0.92),
          person = new T.Group();
        const coat = [0x26333a, 0x453a31, 0x7b3d39, 0x536676, 0x907759][
          Math.floor(rnd() * 5)
        ];
        const skin = [0xae7556, 0xe2ac85, 0x734936][Math.floor(rnd() * 3)];
        function part(x, y, z, w, h, d, color, angle = 0) {
          const mesh = new T.Mesh(limb, new T.MeshLambertMaterial({ color }));
          mesh.scale.set(w, h, d);
          mesh.position.set(x, y, z);
          mesh.rotation.z = angle;
          person.add(mesh);
        }
        for (const k of [-1, 1]) {
          part(k * 0.105, 0.48, 0, 0.175, 0.97, 0.21, 0x23262a);
          part(k * 0.105, 0.06, 0.048, 0.17, 0.13, 0.29, 0x161512);
          part(k * 0.239, 1.125, 0, 0.14, 0.65, 0.18, coat, k * 0.12);
          part(k * 0.27, 0.82, 0, 0.11, 0.16, 0.1, skin);
        }
        part(0, 1.13, 0, 0.51, 0.84, 0.34, coat);
        part(0, 1.593, 0, 0.222, 0.322, 0.25, skin);
        part(0, 1.68, -0.026, 0.234, 0.194, 0.26, 0x2a201c);
        part(0, 1.14, -0.2, 0.35, 0.5, 0.22, 0x282424);
        person.rotation.y = rnd() * 1.5 - 1.5;
        person.scale.setScalar(0.94 + rnd() * 0.14);
        person.position.copy(p);
        scene.add(person);
        passengers.push({ person, index, r: rnd(), s, waiting });
      }
    }
    current = Math.round(stop / 100);
    pole(stop + 4, -2, 0.89, 1.8, 0.07, 0x373b41);
    sign(stop + 4, -2, 2.4, 0.54, 0.58, "S", "#143775");
  }
  for (let s = 7970; s < 8220; s += 5) {
    current = Math.round(s / 100);
    for (let i = -4; i < 4; i++) {
      const y = 15 - Math.abs(i + 0.5) * 1.7;
      along(s, s + 5, i * 5 + 2.5, y, 5.1, 0.32, i % 2 ? 0x87867b : 0xc7d3d5);
      across(s, i * 5, i * 5 + 5, y - 0.44, 0.23, 0.48, 0x3a4648);
      pole(s, i * 5, y - 1.88, 2, 0.19, 0x434747);
    }
    if (s % 15 === 0) {
      across(s, -20, 20, 7.3, 0.27, 0.4, 0x354141);
      for (const k of [-1, 1]) pole(s, k * 18, -0.65, 9, 0.4, 0x374241);
    }
    for (const l of [-13, 10, 20]) {
      along(s, s + 5, l, -1, 4, 1.9, 0xc1bcb3, platform, 4);
      along(s, s + 5, l - 1.7, 0.91, 0.14, 0.02, 0xffce49);
      if (s % 20 === 0) pole(s, l, 0.9, 6.5, 0.26, 0x48504f);
    }
  }
  current = 82;
  across(8220, -15, 15, 0, 0.8, 7, 0x736b5e, brick);
  sign(8218, 0, 4, 8, 1.5, "London Victoria");
  across(8219, -1.45, 1.45, 0.45, 0.52, 0.62, 0xbc2826);
  for (const [s, m] of limits.slice(1)) {
    current = Math.round(s / 100);
    pole(s, 2.22, -0.4, 2.7, 0.055, 0x767576);
    sign(s, 2.22, 2.3, 0.75, 0.58, String(m), "#fcf6e8", "#24241e");
  }
  for (const s of [
    85, 678, 1555, 2328, 2870, 3410, 4170, 4910, 5610, 6248, 7170, 7630, 7900,
  ]) {
    current = Math.round(s / 100);
    pole(s, 2.45, -0.43, 4, 0.14, 0x605e53);
    pole(s, 2.45, 2.5, 1.56, 0.55, 0x171c1e);
    const light = new T.Mesh(
      new T.SphereGeometry(0.145, 10, 8),
      new T.MeshBasicMaterial({ color: s > 7500 ? 0xffbd23 : 0x34ff74 }),
    );
    light.position.copy(at(s - 0.32, 2.45, 3.61));
    scene.add(light);
  }
  for (const block of blocks.values()) {
    for (const [map, batch] of block.batches) {
      const geom = new T.BufferGeometry();
      for (const [name, data, size] of [
        ["position", batch.p, 3],
        ["color", batch.colors, 3],
        ["uv", batch.uv, 2],
      ])
        geom.setAttribute(name, new T.Float32BufferAttribute(data, size));
      geom.setIndex(batch.indices);
      geom.computeVertexNormals();
      const mesh = new T.Mesh(geom, mat(map));
      mesh.receiveShadow = true;
      mesh.castShadow = map !== gravel && map !== sleepers;
      scene.add(mesh);
      block.objects.push(mesh);
    }
    block.batches.clear();
  }
  return (run) => {
    const s = run.s;
    updateFittings(s);
    for (const [k, b] of blocks)
      for (const obj of b.objects)
        obj.visible = k * 100 > s - 180 && k * 100 < s + 770;
    for (const { person, index, r, waiting, s: loc } of passengers) {
      const offset = passengerOffset(
        waiting,
        r,
        index === run.stop ? run.doors : "closed",
        run.timer,
        run.target[3],
      );
      person.visible =
        loc > s - 90 && loc < s + 220 && index >= run.stop && offset !== null;
      if (person.visible) person.position.copy(at(loc, offset, 0.92));
    }
    const dark = tunnels.some(([a, b]) => s > a && s < b);
    scene.fog.density = dark ? 0.005 : 0.00255;
    camera.position.copy(
      at(s, -0.32, 2.91 + Math.sin(s * 2.1) * Math.min(0.008, run.v * 0.001)),
    );
    const d = tangent(s);
    camera.lookAt(
      camera.position
        .clone()
        .addScaledVector(d, 20)
        .add(V(0, -2.2 + run.a * 0.1, 0)),
    );
    dome.position.copy(camera.position);
    const cell = Math.floor(s / 18);
    gl.shadowMap.autoUpdate = false;
    if (shadowCell !== cell) {
      shadowCell = cell;
      gl.shadowMap.needsUpdate = true;
      sun.target.position.copy(at(cell * 18 + 30));
      sun.position.copy(sun.target.position).add(V(-62, 88, 45));
    }
    gl.render(scene, camera);
  };
}
