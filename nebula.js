// Background: a colored nebula with three star layers and a small lensing black hole at the top of the page.
// Scrolling moves the camera through the nebula, makes the stars streak and lifts the hole away;
// the mouse adds a little parallax. Falls back to a CSS gradient without WebGL.
(function () {
  const canvas = document.getElementById('sky');
  const gl = canvas && canvas.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: true });
  if (!gl) { document.body.classList.add('no-webgl'); return; }

  const vs = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const fs = `
precision highp float;
uniform vec2 R;
uniform float T, Scroll, Warp, HoleR, Flash;
uniform vec2 Hole, Mouse;
uniform sampler2D noise;
uniform sampler2D noiseD;
const float TAU = 6.2831853;

float n1(vec2 u){ return texture2D(noise, u).r; }
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

// Domain-warped clouds: two noise lookups bend the third.
vec3 nebula(vec2 u){
  vec2 q = vec2(n1(u * 0.23 + vec2(T * 0.002, 0.0)), n1(u * 0.23 + vec2(0.37, 0.71) - vec2(0.0, T * 0.0015)));
  float n = n1(u * 0.31 + q * 0.55);
  float m = n1(u * 0.62 - q * 0.4 + 0.5);
  float dens = smoothstep(0.38, 0.82, n);
  float wisps = smoothstep(0.5, 0.95, m) * dens;
  vec3 deep   = vec3(0.020, 0.024, 0.060);
  vec3 blue   = vec3(0.16, 0.30, 0.85);
  vec3 violet = vec3(0.50, 0.22, 0.85);
  vec3 pink   = vec3(0.95, 0.32, 0.62);
  vec3 c = mix(blue, violet, smoothstep(0.3, 0.75, q.x));
  c = mix(c, pink, smoothstep(0.52, 0.8, q.y) * 0.85);
  float detail = n1(u * 1.7 + q * 0.3);
  dens *= 0.7 + 0.6 * detail;
  vec3 col = deep + c * dens * 0.6 + vec3(0.75, 0.82, 1.0) * wisps * 0.3 * detail;
  // Dark dust lanes cut through the glow.
  col *= mix(1.0, 0.35, smoothstep(0.55, 0.85, n1(u * 0.9 + q)) * 0.8);
  return col;
}

float starLayer(vec2 p, float scale, float density, float streak){
  vec2 g = p * scale;
  vec2 id = floor(g);
  vec2 f = fract(g) - 0.5;
  float h = hash(id);
  if (h < 1.0 - density) return 0.0;
  vec2 o = vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5;
  vec2 d = f - o * 0.7;
  d.y /= 1.0 + streak;              // scrolling stretches stars into lines
  float tw = 0.65 + 0.35 * sin(T * (1.5 + h * 4.0) + h * 40.0);
  return smoothstep(0.09, 0.0, length(d)) * tw * (0.4 + 0.6 * h);
}

vec3 stars(vec2 p){
  float s = starLayer(p + vec2(0.0, Scroll * 0.15), 26.0, 0.10, Warp * 2.0) * 0.6
          + starLayer(p + vec2(3.7, Scroll * 0.35), 15.0, 0.08, Warp * 4.0) * 0.9
          + starLayer(p + vec2(7.1, Scroll * 0.7), 8.0, 0.06, Warp * 7.0) * 1.3;
  return vec3(0.85, 0.9, 1.0) * s;
}

vec3 background(vec2 p){
  vec2 cam = p + Mouse * 0.03 + vec2(0.0, Scroll * 0.22);
  return nebula(cam) + stars(p + Mouse * 0.015);
}

// The black hole is the app's own ray-traced one (Ui/BlackHole.hlsl): light is bent step by step around it
// and crosses a thin spinning disk. Rays that escape show the nebula where they end up pointing, so the
// lensed sky joins the rest of the page without a seam.
float dfbm(vec2 u){ return texture2D(noiseD, fract(u)).r; }

float diskPattern(float r, float a, float seed){
  float n = dfbm(vec2(a / TAU, r * 0.059 + seed));
  float rings = 0.5 + 0.5 * sin(r * 5.5 + n * 6.0);
  return mix(n, n * rings, 0.55);
}

vec4 disk(vec3 p, vec3 rd){
  float r = length(p.xz);
  const float IN = 3.0; const float OUT = 15.0;
  if (r < IN * 0.85 || r > OUT) return vec4(0.0);
  float ang = atan(p.z, p.x);
  float omega = 7.8 * pow(r, -1.5);
  const float CY = 24.0;
  float ph = fract(T / CY);
  float t1 = ph * CY; float t2 = fract(ph + 0.5) * CY;
  float w1 = 1.0 - abs(2.0 * ph - 1.0);
  float n = diskPattern(r, ang - omega * t1, 0.0) * w1 + diskPattern(r, ang - omega * t2, 0.5) * (1.0 - w1);
  float dens = smoothstep(IN * 0.85, IN * 1.3, r) * smoothstep(OUT, OUT * 0.45, r);
  float heat = pow(IN / r, 2.2);
  float br = dens * (0.25 + 1.6 * n * n) * (0.15 + 2.4 * heat);
  vec3 v = normalize(vec3(-p.z, 0.0, p.x)) * min(0.62, sqrt(0.5 / r));
  float D = 1.0 / max(0.25, 1.0 - dot(v, -rd));
  float boost = clamp(D * D * D, 0.12, 5.0);
  // White-hot near the hole, cooling to blue and violet outside, so it belongs to the nebula.
  vec3 tint = mix(vec3(0.70, 0.62, 1.0), vec3(1.0, 0.97, 0.95), smoothstep(0.08, 0.6, heat));
  tint = mix(tint, vec3(0.86, 0.92, 1.0), clamp((boost - 1.0) * 0.4, 0.0, 1.0));
  float alpha = clamp(dens * (0.35 + 0.9 * n) * (0.6 + heat), 0.0, 1.0);
  return vec4(tint * br * boost, alpha);
}

vec3 blackHole(vec2 s, vec2 p){
  float yaw = T * 0.05 + 0.5;
  float pitch = 0.11 + Mouse.y * 0.1;
  vec3 ro = 27.0 * vec3(cos(pitch) * sin(yaw), sin(pitch), cos(pitch) * cos(yaw));
  vec3 fw = normalize(-ro);
  vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(rt, fw);
  const float roll = -0.08;
  vec3 rt2 = rt * cos(roll) + up * sin(roll);
  vec3 up2 = up * cos(roll) - rt * sin(roll);
  vec3 rd = normalize(fw + (s.x * rt2 + s.y * up2) * 0.62);
  vec3 pos = ro; vec3 vel = rd;
  vec3 hc = cross(pos, vel); float h2 = dot(hc, hc);
  vec3 col = vec3(0.0); float alpha = 0.0; float glow = 0.0; bool captured = false;
  for (int i = 0; i < 200; i++){
    float r2 = dot(pos, pos); float r = sqrt(r2);
    if (r < 1.0){ captured = true; break; }
    if (r > 34.0 && dot(pos, vel) > 0.0) break;
    float dt = clamp(0.07 * r, 0.025, 0.7);
    vec3 prev = pos;
    vel += -1.5 * h2 * pos / (r2 * r2 * r) * dt;
    pos += vel * dt;
    glow += dt * exp(-(r - 1.5) * 2.2) * 0.07;
    if (prev.y * pos.y < 0.0){
      vec3 hit = mix(prev, pos, prev.y / (prev.y - pos.y));
      vec4 d = disk(hit, normalize(vel));
      col += (1.0 - alpha) * d.rgb;
      alpha += (1.0 - alpha) * d.a;
      if (alpha > 0.995) break;
    }
    float rr = length(pos.xz);
    glow += dt * 0.018 * exp(-abs(pos.y) * 3.0) * smoothstep(16.0, 4.0, rr) * smoothstep(2.4, 3.6, rr);
  }

  vec3 bg = vec3(0.0);
  if (!captured){
    // Back to a point on the page: an unbent ray lands exactly on its own pixel.
    vec3 v = normalize(vel);
    float f = dot(v, fw);
    vec2 sp = f > 0.08 ? vec2(dot(v, rt2), dot(v, up2)) / (f * 0.62) : s * 3.0;
    bg = background(Hole + sp * HoleR);
  }
  glow *= captured ? 0.12 : 1.0;
  col += (1.0 - alpha) * bg;
  col += vec3(0.92, 0.94, 1.0) * glow * (1.0 - alpha * 0.6) * 0.8;
  col += vec3(0.45, 0.5, 1.0) * glow * 0.3;
  return col * (1.0 + Flash * 1.2);
}

void main(){
  vec2 p = (gl_FragCoord.xy - 0.5 * R) / R.y;
  vec2 s = (p - Hole) / HoleR;

  // Rays are traced only around the hole; elsewhere light is not bent enough to see.
  float e = length(s * vec2(1.0 / 1.05, 1.0 / 0.62));
  vec3 col;
  if (e < 1.0){
    col = blackHole(s, p);
    col = mix(col, background(p), smoothstep(0.85, 1.0, e));
  } else {
    col = background(p);
  }

  // Tone map, vignette, grain.
  col = 1.0 - exp(-col * 1.45);
  vec2 sv = gl_FragCoord.xy / R - 0.5;
  col *= mix(0.55, 1.0, smoothstep(0.9, 0.2, length(sv * vec2(1.0, 1.25))));
  col += (hash(gl_FragCoord.xy + fract(T) * 91.0) - 0.5) * 0.02;
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

  function compile(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
    return sh;
  }
  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (e) { console.warn(e); document.body.classList.add('no-webgl'); return; }
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  // Two tileable fbm textures, so the shader needs one lookup per noise call: soft clouds for the nebula,
  // finer grain for the disk (the same as the app's NoiseTexture.cs).
  const N = 256;
  const lat = (p, x, y) => {
    let h = (x % p + p) % p * 374761393 + (y % p + p) % p * 668265263 + p * 1442695041;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };
  const vnoise = (u, v, p) => {
    const x = u * p, y = v * p, xi = Math.floor(x), yi = Math.floor(y);
    let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const a = lat(p, xi, yi), b = lat(p, xi + 1, yi), c = lat(p, xi, yi + 1), dd = lat(p, xi + 1, yi + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + dd) * fx * fy;
  };
  function fbmTexture(unit, basePeriod, octaves) {
    const data = new Uint8Array(N * N * 4);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let v = 0, amp = 0.5, per = basePeriod, tot = 0;
      for (let o = 0; o < octaves; o++) { v += vnoise(x / N, y / N, per) * amp; tot += amp; amp *= 0.5; per *= 2; }
      const g = Math.round(v / tot * 255), i = (y * N + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = g; data[i + 3] = 255;
    }
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  }
  fbmTexture(0, 4, 6);
  fbmTexture(1, 32, 5);

  const U = n => gl.getUniformLocation(prog, n);
  const uR = U('R'), uT = U('T'), uScroll = U('Scroll'), uWarp = U('Warp'), uHole = U('Hole'), uHoleR = U('HoleR'), uMouse = U('Mouse'), uFlash = U('Flash');
  gl.uniform1i(U('noise'), 0);
  gl.uniform1i(U('noiseD'), 1);

  const still = /[?&]still/.test(location.search);
  const reduce = still || matchMedia('(prefers-reduced-motion: reduce)').matches;
  let quality = 0.75, last = 0, slow = 0;
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5) * quality;
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * dpr));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * dpr));
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  addEventListener('resize', resize);
  resize();

  let mx = 0, my = 0, smx = 0, smy = 0;
  addEventListener('pointermove', e => { mx = e.clientX / innerWidth - 0.5; my = 0.5 - e.clientY / innerHeight; }, { passive: true });

  let t = 8, warp = 0, lastScroll = scrollY, flash = 0, scrollS = scrollY;
  window.bhFlash = () => { flash = 1; };

  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden) return;
    if (now - last < 1000 / 60) return;
    const dtMs = Math.min(now - last, 100); last = now;
    if (dtMs > 40 && dtMs < 100 && ++slow > 30 && quality > 0.35) { quality -= 0.1; slow = 0; resize(); }
    const dt = dtMs / 1000;

    warp += Math.abs(scrollY - lastScroll) * 0.0025; lastScroll = scrollY;
    warp *= Math.exp(-dt * 3); warp = Math.min(warp, 3);
    scrollS += (scrollY - scrollS) * Math.min(1, dt * 6);
    smx += (mx - smx) * Math.min(1, dt * 2.5); smy += (my - smy) * Math.min(1, dt * 2.5);
    flash *= Math.exp(-dt * 3);
    if (!reduce) t += dt;

    const aspect = canvas.width / canvas.height;
    const wide = canvas.clientWidth >= 900;
    const vh = scrollS / innerHeight;
    // Right of the headline on wide screens, behind it on phones; it rises out of view as the page scrolls.
    const hx = wide ? aspect * 0.5 * 0.4 : 0;
    const hy = (wide ? 0.05 : 0.17) + vh * 1.05;
    const holeR = wide ? 0.62 : 0.5;

    gl.uniform2f(uR, canvas.width, canvas.height);
    gl.uniform1f(uT, t);
    gl.uniform1f(uScroll, vh);
    gl.uniform1f(uWarp, reduce ? 0 : warp);
    gl.uniform2f(uHole, hx + smx * 0.02, hy + smy * 0.015);
    gl.uniform1f(uHoleR, holeR);
    gl.uniform2f(uMouse, smx, smy);
    gl.uniform1f(uFlash, flash);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  requestAnimationFrame(frame);
})();
