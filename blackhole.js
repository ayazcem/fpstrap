// FPStrap'in arka planındaki beyaz kara deliğin WebGL hali (Ui/BlackHole.hlsl'den çevrildi).
(function () {
  const canvas = document.getElementById('bh');
  const gl = canvas && canvas.getContext('webgl', { antialias: false, premultipliedAlpha: false });
  if (!gl) { document.body.classList.add('no-webgl'); return; }

  const vs = 'attribute vec2 p;varying vec2 uv;void main(){uv=p*0.5+0.5;gl_Position=vec4(p,0.,1.);}';
  const fs = `
precision highp float;
varying vec2 uv;
uniform sampler2D noiseTex;
uniform float Time, Aspect, Scale, Pitch, Yaw, Boost;
uniform vec2 Center;
const float TAU = 6.2831853;
float hash3(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
float fbm(vec2 u){ return texture2D(noiseTex, fract(u)).r; }
float stars(vec3 d, float sc, float th){
  vec3 p = d*sc; vec3 id = floor(p); vec3 f = fract(p)-0.5; float h = hash3(id);
  vec3 o = vec3(hash3(id+1.3), hash3(id+2.7), hash3(id+4.1)) - 0.5;
  float r = length(f - o*0.6);
  float b = step(th, h) * (h-th)/(1.0-th);
  return smoothstep(0.16, 0.0, r) * b;
}
vec3 sky(vec3 d){
  float c = stars(d, 90.0, 0.965)*2.2 + stars(d, 210.0, 0.94);
  float n = fbm(vec2(atan(d.z, d.x)/TAU, d.y*0.5+0.37));
  return vec3(c) + vec3(0.9,0.93,1.0)*n*n*n*0.06;
}
float diskPattern(float r, float a, float seed){
  float n = fbm(vec2(a/TAU, r*0.059+seed));
  float rings = 0.5+0.5*sin(r*5.5+n*6.0);
  return mix(n, n*rings, 0.55);
}
vec4 disk(vec3 p, vec3 rd){
  float r = length(p.xz);
  const float IN = 3.0; const float OUT = 15.0;
  if (r < IN*0.85 || r > OUT) return vec4(0.0);
  float ang = atan(p.z, p.x);
  float omega = 7.8*pow(r, -1.5);
  const float T = 24.0;
  float ph = fract(Time/T);
  float t1 = ph*T; float t2 = fract(ph+0.5)*T;
  float w1 = 1.0-abs(2.0*ph-1.0);
  float n = diskPattern(r, ang-omega*t1, 0.0)*w1 + diskPattern(r, ang-omega*t2, 0.5)*(1.0-w1);
  float dens = smoothstep(IN*0.85, IN*1.3, r) * smoothstep(OUT, OUT*0.45, r);
  float heat = pow(IN/r, 2.2);
  float br = dens*(0.25+1.6*n*n)*(0.15+2.4*heat);
  vec3 v = normalize(vec3(-p.z, 0.0, p.x)) * min(0.62, sqrt(0.5/r));
  float D = 1.0/max(0.25, 1.0-dot(v, -rd));
  float boost = clamp(D*D*D, 0.12, 5.0);
  vec3 tint = mix(vec3(1.0,0.965,0.93), vec3(0.93,0.965,1.0), clamp((boost-1.0)*0.5, 0.0, 1.0));
  float alpha = clamp(dens*(0.35+0.9*n)*(0.6+heat), 0.0, 1.0);
  return vec4(tint*br*boost, alpha);
}
void main(){
  vec2 suv = vec2(uv.x, 1.0-uv.y);
  vec2 screen = vec2((suv.x-0.5)*Aspect, 0.5-suv.y);
  vec2 s = vec2((suv.x-Center.x)*Aspect, Center.y-suv.y)/Scale;
  float yaw = Yaw;
  float pitch = Pitch;
  vec3 ro = 27.0*vec3(cos(pitch)*sin(yaw), sin(pitch), cos(pitch)*cos(yaw));
  vec3 fw = normalize(-ro);
  vec3 rt = normalize(cross(fw, vec3(0.0,1.0,0.0)));
  vec3 up = cross(rt, fw);
  const float roll = -0.06;
  vec3 rt2 = rt*cos(roll)+up*sin(roll);
  vec3 up2 = up*cos(roll)-rt*sin(roll);
  vec3 rd = normalize(fw + (s.x*rt2 + s.y*up2)*0.62);
  vec3 pos = ro; vec3 vel = rd;
  vec3 hc = cross(pos, vel); float h2 = dot(hc, hc);
  vec3 col = vec3(0.0); float alpha = 0.0; float glow = 0.0; bool captured = false;
  for (int i = 0; i < 200; i++){
    float r2 = dot(pos,pos); float r = sqrt(r2);
    if (r < 1.0){ captured = true; break; }
    if (r > 34.0 && dot(pos, vel) > 0.0) break;
    float dt = clamp(0.07*r, 0.025, 0.7);
    vec3 prev = pos;
    vel += -1.5*h2*pos/(r2*r2*r)*dt;
    pos += vel*dt;
    glow += dt*exp(-(r-1.5)*2.2)*0.07;
    if (prev.y*pos.y < 0.0){
      vec3 hit = mix(prev, pos, prev.y/(prev.y-pos.y));
      vec4 d = disk(hit, normalize(vel));
      col += (1.0-alpha)*d.rgb;
      alpha += (1.0-alpha)*d.a;
      if (alpha > 0.995) break;
    }
    float rr = length(pos.xz);
    glow += dt*0.018*exp(-abs(pos.y)*3.0)*smoothstep(16.0,4.0,rr)*smoothstep(2.4,3.6,rr);
  }
  vec3 bg = captured ? vec3(0.0) : sky(normalize(vel));
  glow *= captured ? 0.12 : 1.0;
  col += (1.0-alpha)*bg;
  col += vec3(0.95,0.97,1.0)*glow*(1.0-alpha*0.6);
  col *= Boost;
  col += vec3(0.42,0.6,1.0)*glow*0.25;
  col = 1.0-exp(-col*1.35);
  col = pow(max(col, 0.0), vec3(0.9));
  float vig = smoothstep(1.25, 0.35, length(screen));
  col *= mix(0.55, 1.0, vig);
  col += (hash3(vec3(suv*1731.0, fract(Time)))-0.5)*0.018;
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

  // Tileable fbm texture (same idea as NoiseTexture.cs).
  const N = 256, data = new Uint8Array(N * N * 4);
  const lat = (p, x, y) => {
    let h = (x % p + p) % p * 374761393 + (y % p + p) % p * 668265263 + p * 1442695041;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };
  const vnoise = (u, v, p) => {
    const x = u * p, y = v * p, xi = Math.floor(x), yi = Math.floor(y);
    let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const a = lat(p, xi, yi), b = lat(p, xi + 1, yi), c = lat(p, xi, yi + 1), d = lat(p, xi + 1, yi + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let v = 0, amp = 0.5, per = 32, tot = 0;
    for (let o = 0; o < 5; o++) { v += vnoise(x / N, y / N, per) * amp; tot += amp; amp *= 0.5; per *= 2; }
    const g = Math.round(v / tot * 255), i = (y * N + x) * 4;
    data[i] = data[i + 1] = data[i + 2] = g; data[i + 3] = 255;
  }
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);

  const U = n => gl.getUniformLocation(prog, n);
  const uTime = U('Time'), uAspect = U('Aspect'), uCenter = U('Center'), uScale = U('Scale');
  const uPitch = U('Pitch'), uYaw = U('Yaw'), uBoost = U('Boost');
  gl.uniform1i(U('noiseTex'), 0);

  // The canvas sits fixed behind the whole page. Scrolling pulls the camera in and tilts it,
  // scroll speed spins the disk up, and the mouse nudges the hole.
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let quality = 0.6, last = 0;
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5) * quality;
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  window.addEventListener('resize', resize);
  resize();

  let mx = 0, my = 0, smx = 0, smy = 0;
  window.addEventListener('pointermove', e => {
    mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5;
  }, { passive: true });

  let lastScroll = scrollY, spinKick = 0, sp = 0;
  let diskT = 20, yaw = 0.5, flash = 0;
  window.bhFlash = () => { flash = 1; };

  let slow = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden) return;
    if (now - last < 1000 / 60) return;
    const dtMs = Math.min(now - last, 100); last = now;
    if (dtMs > 40 && dtMs < 100 && ++slow > 30 && quality > 0.3) { quality -= 0.1; slow = 0; resize(); }
    const dt = dtMs / 1000;

    const maxScroll = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    const p = Math.min(1, scrollY / maxScroll);
    sp += (p - sp) * Math.min(1, dt * 4);
    spinKick += Math.abs(scrollY - lastScroll) * 0.004; lastScroll = scrollY;
    spinKick *= Math.exp(-dt * 2.5); spinKick = Math.min(spinKick, 6);
    smx += (mx - smx) * Math.min(1, dt * 3); smy += (my - smy) * Math.min(1, dt * 3);
    flash *= Math.exp(-dt * 3);

    if (!reduce) { diskT += dt * (1 + spinKick); yaw += dt * (0.05 + spinKick * 0.06); }
    const narrow = canvas.clientWidth < 700;
    gl.uniform1f(uTime, diskT);
    gl.uniform1f(uYaw, yaw);
    gl.uniform1f(uPitch, 0.1 + sp * 0.42 - smy * 0.12);
    gl.uniform1f(uAspect, canvas.width / canvas.height);
    gl.uniform2f(uCenter, 0.5 + smx * 0.05, 0.5 + smy * 0.04);
    gl.uniform1f(uScale, (narrow ? 1.0 : 1.45) * (1 + sp * 1.3));
    gl.uniform1f(uBoost, 1 + flash * 2.5 + Math.min(spinKick, 3) * 0.08);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  requestAnimationFrame(frame);
})();