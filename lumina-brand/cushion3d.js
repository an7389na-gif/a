// LUMINA Shared WebGL Modules:
// 1) initCausticCanvas(canvas) — Prismatic water-caustic light wave effect (Image 3 style)
// 2) initLuminaCushion3D(canvas, btns) — Interactive 3D LUMINA Clear Refill Cushion

window.initCausticCanvas = function(canvas) {
  if (!canvas) return;
  const gl = canvas.getContext('webgl', { antialias: true, alpha: true });
  if (!gl) return;

  const vs = `
    attribute vec2 aPos;
    varying vec2 vUV;
    void main() {
      vUV = aPos * 0.5 + 0.5;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;
  const fs = `
    precision mediump float;
    varying vec2 vUV;
    uniform float uTime;
    uniform vec2 uRes;

    float causticPattern(vec2 p, float t) {
      vec2 q = p;
      q.x += 0.35 * sin(p.y * 2.1 + t * 0.55);
      q.y += 0.35 * cos(p.x * 1.9 - t * 0.45);
      float w1 = sin(q.x * 3.4 + q.y * 2.2 + t * 0.7);
      float w2 = cos(q.x * 2.3 - q.y * 3.6 - t * 0.6);
      float w3 = sin((q.x + q.y) * 4.2 + t * 0.5);
      float v = abs(w1 + w2 * 0.8 + w3 * 0.5) / 2.3;
      return pow(clamp(1.0 - v, 0.0, 1.0), 3.4);
    }

    void main() {
      vec2 aspect = vec2(uRes.x / max(1.0, uRes.y), 1.0);
      vec2 p = (vUV - 0.5) * aspect * 2.2;
      float t = uTime * 0.65;

      // Chromatic dispersion across caustic light waves (cool aqua vs warm champagne prism)
      float cR = causticPattern(p + vec2(0.028, 0.015), t);
      float cG = causticPattern(p, t);
      float cB = causticPattern(p - vec2(0.028, 0.015), t);

      vec3 baseWater = mix(vec3(0.76, 0.86, 0.91), vec3(0.90, 0.95, 0.96), vUV.y * 0.7 + 0.3 * (1.0 - vUV.x));
      // Add subtle sage-mint depth from brand palette
      baseWater = mix(baseWater, vec3(0.81, 0.90, 0.87), 0.25 * sin(vUV.x * 3.14 + t * 0.3));

      vec3 prism = vec3(
        cR * 1.05 + cG * 0.22,
        cG * 0.98 + cB * 0.16,
        cB * 1.08 + cR * 0.10
      );
      vec3 glow = mix(vec3(0.65, 0.88, 0.94), vec3(1.0, 0.96, 0.88), cR * 0.7);
      vec3 col = baseWater + prism * glow * 0.62;

      // Soft sun-flare bloom upper-left / center-left
      float flare = exp(-length(p - vec2(-0.35, 0.15)) * 1.9) * 0.28;
      col += vec3(1.0, 0.98, 0.92) * flare;

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `;

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  }
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, vs));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(prog);
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const uTime = gl.getUniformLocation(prog, 'uTime');
  const uRes = gl.getUniformLocation(prog, 'uRes');

  function render(now) {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.floor(canvas.clientWidth * dpr);
    const h = Math.floor(canvas.clientHeight * dpr);
    if (w > 0 && h > 0) {
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w; canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
      gl.uniform1f(uTime, now * 0.001);
      gl.uniform2f(uRes, w, h);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    requestAnimationFrame(render);
  }
  requestAnimationFrame(render);
};

window.initLuminaCushion3D = function(canvas, btns) {
  if (!canvas) return;
  const gl = canvas.getContext('webgl', { antialias: true, alpha: true, preserveDrawingBuffer: true });
  if (!gl) return;

  const M4 = {
    ident() { return new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]); },
    mul(a, b) {
      const o = new Float32Array(16);
      for (let c = 0; c < 4; c++) {
        for (let r = 0; r < 4; r++) {
          o[c*4+r] = a[r]*b[c*4] + a[4+r]*b[c*4+1] + a[8+r]*b[c*4+2] + a[12+r]*b[c*4+3];
        }
      }
      return o;
    },
    translate(x, y, z) { const m = M4.ident(); m[12]=x; m[13]=y; m[14]=z; return m; },
    rotX(a) { const c=Math.cos(a), s=Math.sin(a), m=M4.ident(); m[5]=c; m[6]=s; m[9]=-s; m[10]=c; return m; },
    rotY(a) { const c=Math.cos(a), s=Math.sin(a), m=M4.ident(); m[0]=c; m[2]=-s; m[8]=s; m[10]=c; return m; },
    rotZ(a) { const c=Math.cos(a), s=Math.sin(a), m=M4.ident(); m[0]=c; m[1]=s; m[4]=-s; m[5]=c; return m; },
    perspective(fov, aspect, near, far) {
      const f = 1 / Math.tan(fov / 2), nf = 1 / (near - far);
      return new Float32Array([f/aspect,0,0,0, 0,f,0,0, 0,0,(far+near)*nf,-1, 0,0,2*far*near*nf,0]);
    },
    lookAt(eye, target, up) {
      let zx=eye[0]-target[0], zy=eye[1]-target[1], zz=eye[2]-target[2];
      let zl=Math.hypot(zx,zy,zz)||1; zx/=zl; zy/=zl; zz/=zl;
      let xx=up[1]*zz-up[2]*zy, xy=up[2]*zx-up[0]*zz, xz=up[0]*zy-up[1]*zx;
      let xl=Math.hypot(xx,xy,xz)||1; xx/=xl; xy/=xl; xz/=xl;
      let yx=zy*xz-zz*xy, yy=zz*xx-zx*xz, yz=zx*xy-zy*xx;
      return new Float32Array([
        xx,yx,zx,0, xy,yy,zy,0, xz,yz,zz,0,
        -(xx*eye[0]+xy*eye[1]+xz*eye[2]), -(yx*eye[0]+yy*eye[1]+yz*eye[2]), -(zx*eye[0]+zy*eye[1]+zz*eye[2]), 1
      ]);
    },
    normalMat3(m) {
      const a00=m[0],a01=m[1],a02=m[2], a10=m[4],a11=m[5],a12=m[6], a20=m[8],a21=m[9],a22=m[10];
      const b01=a22*a11-a12*a21, b11=-a22*a10+a12*a20, b21=a21*a10-a11*a20;
      let det = a00*b01 + a01*b11 + a02*b21;
      if (!det) return new Float32Array([1,0,0, 0,1,0, 0,0,1]);
      det = 1/det;
      return new Float32Array([
        b01*det, (-a22*a01+a02*a21)*det, (a12*a01-a02*a11)*det,
        b11*det, (a22*a00-a02*a20)*det, (-a12*a00+a02*a10)*det,
        b21*det, (-a21*a00+a01*a20)*det, (a11*a00-a01*a10)*det
      ]);
    },
    transformPt(m, p) {
      const x=p[0], y=p[1], z=p[2];
      return [m[0]*x+m[4]*y+m[8]*z+m[12], m[1]*x+m[5]*y+m[9]*z+m[13], m[2]*x+m[6]*y+m[10]*z+m[14]];
    }
  };

  class MeshBuilder {
    constructor() { this.pos=[]; this.norm=[]; this.ao=[]; this.uv=[]; this.idx=[]; }
    vCount() { return this.pos.length / 3; }
    addVert(x, y, z, nx, ny, nz, ao = 1.0, u = 0.0, v = 0.0) {
      const l = Math.hypot(nx, ny, nz) || 1;
      this.pos.push(x, y, z); this.norm.push(nx/l, ny/l, nz/l);
      this.ao.push(ao); this.uv.push(u, v);
      return this.vCount() - 1;
    }
    addTri(a, b, c) { this.idx.push(a, b, c); }
    addFlatTri(p0, p1, p2, ao0=1, ao1=1, ao2=1) {
      const ux=p1[0]-p0[0], uy=p1[1]-p0[1], uz=p1[2]-p0[2];
      const vx=p2[0]-p0[0], vy=p2[1]-p0[1], vz=p2[2]-p0[2];
      const nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx;
      const a=this.addVert(p0[0],p0[1],p0[2],nx,ny,nz,ao0);
      const b=this.addVert(p1[0],p1[1],p1[2],nx,ny,nz,ao1);
      const c=this.addVert(p2[0],p2[1],p2[2],nx,ny,nz,ao2);
      this.addTri(a, b, c);
    }
    addFlatQuad(p0, p1, p2, p3, ao0=1, ao1=1, ao2=1, ao3=1) {
      this.addFlatTri(p0, p1, p2, ao0, ao1, ao2);
      this.addFlatTri(p0, p2, p3, ao0, ao2, ao3);
    }
    addBox(x0, y0, z0, x1, y1, z1, ao=1.0) {
      this.addFlatQuad([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1], ao,ao,ao,ao);
      this.addFlatQuad([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0], ao,ao,ao,ao);
      this.addFlatQuad([x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0], ao,ao,ao,ao);
      this.addFlatQuad([x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1], ao,ao,ao,ao);
      this.addFlatQuad([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1], ao,ao,ao,ao);
      this.addFlatQuad([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0], ao,ao,ao,ao);
    }
    addLathe(profile, segs=72, startA=0, endA=Math.PI*2, flip=false, uvScale=0) {
      for (let i=0; i<profile.length-1; i++) {
        const p0=profile[i], p1=profile[i+1];
        const dr=p1.r-p0.r, dy=p1.y-p0.y, len=Math.hypot(dr, dy);
        if (len<1e-6) continue;
        let nr=dy/len, ny=-dr/len;
        if (flip) { nr=-nr; ny=-ny; }
        const base=this.vCount();
        for (let s=0; s<=segs; s++) {
          const a=startA+(endA-startA)*(s/segs), ca=Math.cos(a), sa=Math.sin(a);
          const n0r=p0.nr!==undefined?p0.nr:nr, n0y=p0.ny!==undefined?p0.ny:ny;
          const n1r=p1.nr!==undefined?p1.nr:nr, n1y=p1.ny!==undefined?p1.ny:ny;
          const x0=p0.r*ca, z0=p0.r*sa, x1=p1.r*ca, z1=p1.r*sa;
          this.addVert(x0,p0.y,z0, n0r*ca,n0y,n0r*sa, p0.ao??1, uvScale?x0*uvScale+0.5:0, uvScale?z0*uvScale+0.5:0);
          this.addVert(x1,p1.y,z1, n1r*ca,n1y,n1r*sa, p1.ao??1, uvScale?x1*uvScale+0.5:0, uvScale?z1*uvScale+0.5:0);
        }
        for (let s=0; s<segs; s++) {
          const i0=base+s*2, i1=i0+1, i2=i0+2, i3=i0+3;
          if (!flip) { this.addTri(i0,i1,i3); this.addTri(i0,i3,i2); }
          else { this.addTri(i0,i3,i1); this.addTri(i0,i2,i3); }
        }
      }
    }
    addCylinderX(x0, x1, r0, r1, segs=36, cap0=true, cap1=true, cy=0, cz=0, ao=1.0) {
      const dx=x1-x0, dr=r1-r0, len=Math.hypot(dx, dr)||1;
      const nx=-dr/len, nr=dx/len, base=this.vCount();
      for (let s=0; s<=segs; s++) {
        const a=(s/segs)*Math.PI*2, ca=Math.cos(a), sa=Math.sin(a);
        this.addVert(x0, cy+r0*ca, cz+r0*sa, nx, nr*ca, nr*sa, ao);
        this.addVert(x1, cy+r1*ca, cz+r1*sa, nx, nr*ca, nr*sa, ao);
      }
      for (let s=0; s<segs; s++) { const i0=base+s*2; this.addTri(i0,i0+1,i0+3); this.addTri(i0,i0+3,i0+2); }
      if (cap0 && r0>1e-4) {
        const c=this.addVert(x0,cy,cz,-1,0,0,ao), ring=this.vCount();
        for (let s=0; s<=segs; s++) { const a=(s/segs)*Math.PI*2; this.addVert(x0,cy+r0*Math.cos(a),cz+r0*Math.sin(a),-1,0,0,ao); }
        for (let s=0; s<segs; s++) this.addTri(c, ring+s+1, ring+s);
      }
      if (cap1 && r1>1e-4) {
        const c=this.addVert(x1,cy,cz,1,0,0,ao), ring=this.vCount();
        for (let s=0; s<=segs; s++) { const a=(s/segs)*Math.PI*2; this.addVert(x1,cy+r1*Math.cos(a),cz+r1*Math.sin(a),1,0,0,ao); }
        for (let s=0; s<segs; s++) this.addTri(c, ring+s, ring+s+1);
      }
    }
    addExtrudedXZ(ptsIn, y0, y1, bevel=0, aoSide=1, aoTop=1, aoBot=0.85) {
      let pts = ptsIn.map(p=>[p[0],p[1]]), area=0;
      for (let i=0; i<pts.length; i++) { const a=pts[i], b=pts[(i+1)%pts.length]; area += a[0]*b[1]-b[0]*a[1]; }
      if (area>0) pts.reverse();
      const n=pts.length, cx=pts.reduce((s,p)=>s+p[0],0)/n, cz=pts.reduce((s,p)=>s+p[1],0)/n;
      const shrink=(p,b)=>{ if (!b) return [p[0],p[1]]; const dx=cx-p[0], dz=cz-p[1], l=Math.hypot(dx,dz)||1; return [p[0]+(dx/l)*b, p[1]+(dz/l)*b]; };
      const ptsTop=bevel>0?pts.map(p=>shrink(p,bevel)):pts, ptsBot=bevel>0?pts.map(p=>shrink(p,bevel)):pts;
      const addStrip=(rA,yA,rB,yB,aA,aB)=>{ for (let i=0;i<n;i++){ const j=(i+1)%n; this.addFlatQuad([rA[i][0],yA,rA[i][1]],[rA[j][0],yA,rA[j][1]],[rB[j][0],yB,rB[j][1]],[rB[i][0],yB,rB[i][1]],aA,aA,aB,aB); } };
      if (bevel>0) { addStrip(ptsBot,y0,pts,y0+bevel,aoBot,aoSide); addStrip(pts,y0+bevel,pts,y1-bevel,aoSide,aoSide); addStrip(pts,y1-bevel,ptsTop,y1,aoSide,aoTop); }
      else addStrip(pts,y0,pts,y1,aoBot,aoTop);
      const cTop=this.addVert(cx,y1,cz,0,1,0,aoTop), tS=this.vCount();
      for (let i=0;i<n;i++) this.addVert(ptsTop[i][0],y1,ptsTop[i][1],0,1,0,aoTop);
      for (let i=0;i<n;i++) this.addTri(cTop, tS+i, tS+(i+1)%n);
      const cBot=this.addVert(cx,y0,cz,0,-1,0,aoBot), bS=this.vCount();
      for (let i=0;i<n;i++) this.addVert(ptsBot[i][0],y0,ptsBot[i][1],0,-1,0,aoBot);
      for (let i=0;i<n;i++) this.addTri(cBot, bS+(i+1)%n, bS+i);
    }
    addEllipsoid(cx, cy, cz, rx, ry, rz, segs=18, rings=10) {
      const rows=[];
      for (let r=0; r<=rings; r++) {
        const phi=-Math.PI*0.5+Math.PI*(r/rings), cp=Math.cos(phi), sp=Math.sin(phi), row=[];
        for (let s=0; s<=segs; s++) {
          const th=(s/segs)*Math.PI*2, ct=Math.cos(th), st=Math.sin(th);
          row.push(this.addVert(cx+rx*cp*ct, cy+ry*sp, cz+rz*cp*st, cp*ct/rx, sp/ry, cp*st/rz, 1.0));
        }
        rows.push(row);
      }
      for (let r=0; r<rings; r++) for (let s=0; s<segs; s++) {
        this.addTri(rows[r][s], rows[r+1][s], rows[r+1][s+1]);
        this.addTri(rows[r][s], rows[r+1][s+1], rows[r][s+1]);
      }
    }
    toBuffers() {
      return { positions:new Float32Array(this.pos), normals:new Float32Array(this.norm), ao:new Float32Array(this.ao), uvs:new Float32Array(this.uv), indices:new Uint16Array(this.idx) };
    }
  }

  function createLuminaTexture() {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d'), cx = 256, cy = 256;
    const bg = ctx.createRadialGradient(210, 175, 20, cx, cy, 260);
    bg.addColorStop(0, '#fcfdfc'); bg.addColorStop(0.55, '#f1f3f1');
    bg.addColorStop(0.88, '#e3e7e6'); bg.addColorStop(1, '#d7dddc');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 4; i++) {
      const g = ctx.createRadialGradient(180+i*35, 190+i*25, 10, 220+i*20, 220+i*18, 170-i*20);
      g.addColorStop(0, 'rgba(255,255,255,0.45)');
      g.addColorStop(0.45, 'rgba(205,218,224,0.16)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, 248, 0, Math.PI*2); ctx.fill();
    }

    function drawLeaf(x, y, ang, len, wid, alpha) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
      const lg = ctx.createLinearGradient(0, -wid, len, wid);
      lg.addColorStop(0, `rgba(98, 128, 102, ${Math.min(1, alpha * 1.18)})`);
      lg.addColorStop(0.55, `rgba(86, 118, 92, ${Math.min(1, alpha * 1.08)})`);
      lg.addColorStop(1, `rgba(132, 158, 128, ${Math.min(1, alpha * 0.85)})`);
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.moveTo(0,0); ctx.quadraticCurveTo(len*0.45,-wid,len,0); ctx.quadraticCurveTo(len*0.45,wid,0,0); ctx.fill();
      ctx.strokeStyle = `rgba(72, 98, 76, ${alpha*0.72})`; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(2,0); ctx.quadraticCurveTo(len*0.5,-wid*0.12,len*0.9,0); ctx.stroke();
      ctx.restore();
    }
    function drawBranch(side) {
      const steps = 11, rBase = 204;
      ctx.save(); ctx.strokeStyle = 'rgba(94, 122, 98, 0.72)'; ctx.lineWidth = 2.0; ctx.beginPath();
      for (let i=0; i<=40; i++) {
        const t=i/40, a=Math.PI*0.5+side*(0.48+t*2.48), r=rBase+Math.sin(t*Math.PI*2)*4;
        const px=cx+r*Math.cos(a), py=cy+r*Math.sin(a);
        if (i===0) ctx.moveTo(px,py); else ctx.lineTo(px,py);
      }
      ctx.stroke(); ctx.restore();
      for (let i=0; i<steps; i++) {
        const t=i/(steps-1), a=Math.PI*0.5+side*(0.52+t*2.42), r=rBase+Math.sin(t*Math.PI*2)*3;
        const sx=cx+r*Math.cos(a), sy=cy+r*Math.sin(a), tangent=a+side*Math.PI*0.5, sc=0.8+0.35*Math.sin(t*Math.PI);
        drawLeaf(sx, sy, tangent-side*0.42, 34*sc, 10*sc, 0.82);
        if (i>0 && i<steps-1) drawLeaf(sx, sy, tangent+side*0.48, 28*sc, 8.5*sc, 0.68);
      }
    }
    drawBranch(-1); drawBranch(1);
    ctx.save(); ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.font='600 24px Georgia, "Times New Roman", serif';
    ctx.fillStyle='rgba(72, 92, 102, 0.96)';
    const word='LUMINA', startX=cx-44;
    for (let i=0; i<word.length; i++) ctx.fillText(word[i], startX+i*17.6, cy+166);
    ctx.restore();

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);
    return tex;
  }

  const R_OUT = 38.0, SLOT_DEG = 81 * Math.PI / 180;
  const Z_CHORD = R_OUT * Math.sin(SLOT_DEG), X_BULKHEAD = 2.0, HINGE_Y = 21.8, HINGE_Z = -38.4;

  function dishY(r) {
    if (r <= 10.0) return 17.5 + 0.5 * Math.pow(r / 10.0, 2);
    if (r <= 28.5) { const t=(r-10)/18.5, s=t*t*(3-2*t); return 18.0 + 4.45 * s; }
    return 22.45;
  }
  function dishNormalR(r) {
    const eps=0.05, dy=dishY(r+eps)-dishY(Math.max(0,r-eps)), dr=(r+eps)-Math.max(0,r-eps), sl=dy/dr, l=Math.hypot(sl,1);
    return [-sl/l, 1/l];
  }

  function buildLowerBase() {
    const mb = new MeshBuilder(), N_SOLID = 56, aStart = SLOT_DEG, aEnd = Math.PI*2-SLOT_DEG;
    mb.addLathe([
      {r:34.5,y:0,ao:0.9},{r:36.2,y:0.25,ao:0.94},{r:37.5,y:1,ao:0.98},{r:38,y:2.2,ao:1},
      {r:38,y:20.4,ao:1},{r:37.5,y:20.6,ao:0.98},{r:37.4,y:22,ao:1},{r:36,y:22.1,ao:1},
      {r:33.4,y:22.1,ao:0.98},{r:33.2,y:14.8,ao:0.92},{r:34.5,y:14.5,ao:0.9}
    ], N_SOLID, aStart, aEnd, false);

    const N_SLOT = 38;
    mb.addLathe([
      {r:33.2,y:14.8,ao:0.92},{r:38,y:14.8,ao:0.96},{r:38,y:20.4,ao:1},{r:37.5,y:20.6,ao:0.98},
      {r:37.4,y:22,ao:1},{r:36,y:22.1,ao:1},{r:33.4,y:22.1,ao:0.98},{r:33.2,y:14.8,ao:0.92}
    ], N_SLOT, -SLOT_DEG, SLOT_DEG, false);

    for (let s=0; s<N_SLOT; s++) {
      const a0=-SLOT_DEG+(2*SLOT_DEG)*(s/N_SLOT), a1=-SLOT_DEG+(2*SLOT_DEG)*((s+1)/N_SLOT);
      const c0=Math.cos(a0), s0=Math.sin(a0), c1=Math.cos(a1), s1=Math.sin(a1);
      const z0=R_OUT*s0, z1=R_OUT*s1, xIn=X_BULKHEAD;
      const xB0=Math.min(xIn,36.2*c0), xB1=Math.min(xIn,36.2*c1);
      mb.addFlatQuad([xIn,1.7,z0],[xIn,1.7,z1],[R_OUT*c1,1.7,z1],[R_OUT*c0,1.7,z0],0.85,0.85,0.95,0.95);
      mb.addFlatQuad([R_OUT*c0,0.9,z0],[R_OUT*c0,1.7,z0],[R_OUT*c1,1.7,z1],[R_OUT*c1,0.9,z1],0.95,1,1,0.95);
      mb.addFlatQuad([36.2*c0,0,36.2*s0],[R_OUT*c0,0.9,z0],[R_OUT*c1,0.9,z1],[36.2*c1,0,36.2*s1],0.88,0.95,0.95,0.88);
      mb.addFlatQuad([xB0,0,z0],[36.2*c0,0,36.2*s0],[36.2*c1,0,36.2*s1],[xB1,0,z1],0.85,0.88,0.88,0.85);
    }
    const botC = mb.addVert(0,0,0,0,-1,0,0.85);
    for (let s=0; s<N_SOLID; s++) {
      const a0=aStart+(aEnd-aStart)*(s/N_SOLID), a1=aStart+(aEnd-aStart)*((s+1)/N_SOLID);
      mb.addTri(botC, mb.addVert(34.5*Math.cos(a0),0,34.5*Math.sin(a0),0,-1,0,0.88), mb.addVert(34.5*Math.cos(a1),0,34.5*Math.sin(a1),0,-1,0,0.88));
    }
    mb.addFlatTri([0,0,0],[X_BULKHEAD,0,-Z_CHORD],[X_BULKHEAD,0,Z_CHORD],0.85,0.85,0.85);
    for (const sign of [-1,1]) {
      const ang=sign*SLOT_DEG, xo=R_OUT*Math.cos(ang), zo=R_OUT*Math.sin(ang);
      if (sign>0) {
        mb.addFlatQuad([X_BULKHEAD,1.7,zo],[X_BULKHEAD,14.8,zo],[xo,14.8,zo],[xo,1.7,zo],0.78,0.82,0.95,0.92);
        mb.addFlatQuad([xo-1.4,1.7,zo],[xo-1.4,14.8,zo],[xo,14.8,zo],[xo,1.7,zo],0.9,0.9,1,1);
      } else {
        mb.addFlatQuad([X_BULKHEAD,1.7,zo],[xo,1.7,zo],[xo,14.8,zo],[X_BULKHEAD,14.8,zo],0.78,0.92,0.95,0.82);
        mb.addFlatQuad([xo-1.4,1.7,zo],[xo,1.7,zo],[xo,14.8,zo],[xo-1.4,14.8,zo],0.9,1,1,0.9);
      }
    }
    mb.addFlatQuad([X_BULKHEAD,1.7,-Z_CHORD],[X_BULKHEAD,14.8,-Z_CHORD],[X_BULKHEAD,14.8,Z_CHORD],[X_BULKHEAD,1.7,Z_CHORD],0.7,0.75,0.75,0.7);
    mb.addBox(-3.4,19.4,37.2, 3.4,22.3,39.3, 1.0);
    mb.addBox(-5.2,17.4,37.3, 5.2,19.6,38.5, 0.95);
    mb.addBox(-9.5,19.2,-39.6, -5.2,22.4,-36.8, 0.95);
    mb.addBox( 5.2,19.2,-39.6,  9.5,22.4,-36.8, 0.95);
    mb.addCylinderX(-9.0, 9.0, 1.3, 1.3, 18, true, true, HINGE_Y, HINGE_Z, 0.92);
    return mb.toBuffers();
  }

  function buildBaseInner() {
    const mb = new MeshBuilder(), N_SOLID=56, aStart=SLOT_DEG, aEnd=Math.PI*2-SLOT_DEG;
    mb.addLathe([
      {r:0,y:1.7,ao:0.85},{r:34.2,y:1.7,ao:0.9},{r:34.4,y:2.3,ao:0.95},{r:34.4,y:19.8,ao:1},
      {r:33.4,y:20.4,ao:1},{r:32.8,y:14.8,ao:0.92},{r:0,y:14.8,ao:0.88}
    ], N_SOLID, aStart, aEnd, false);
    mb.addLathe([
      {r:33,y:14.8,ao:0.9},{r:34.4,y:14.8,ao:0.94},{r:34.4,y:20,ao:1},{r:33.4,y:20.4,ao:1},{r:33,y:14.8,ao:0.9}
    ], 32, -SLOT_DEG, SLOT_DEG, false);

    const xEnd=34.4*Math.cos(SLOT_DEG), zEnd=34.4*Math.sin(SLOT_DEG);
    mb.addFlatTri([0,1.7,0],[X_BULKHEAD,1.7,-zEnd],[X_BULKHEAD,1.7,zEnd],0.85,0.85,0.85);
    mb.addFlatTri([0,1.7,0],[X_BULKHEAD,1.7,zEnd],[xEnd,1.7,zEnd],0.85,0.85,0.88);
    mb.addFlatTri([0,1.7,0],[xEnd,1.7,-zEnd],[X_BULKHEAD,1.7,-zEnd],0.85,0.88,0.85);
    mb.addFlatTri([0,14.8,0],[X_BULKHEAD,14.8,zEnd],[X_BULKHEAD,14.8,-zEnd],0.88,0.88,0.88);
    mb.addFlatTri([0,14.8,0],[xEnd,14.8,zEnd],[X_BULKHEAD,14.8,zEnd],0.88,0.9,0.88);
    mb.addFlatTri([0,14.8,0],[X_BULKHEAD,14.8,-zEnd],[xEnd,14.8,-zEnd],0.88,0.88,0.9);
    for (const sign of [-1,1]) {
      const zo=sign*zEnd;
      if (sign>0) mb.addFlatQuad([X_BULKHEAD,1.7,zo],[X_BULKHEAD,14.8,zo],[xEnd,14.8,zo],[xEnd,1.7,zo],0.82,0.86,0.96,0.92);
      else mb.addFlatQuad([X_BULKHEAD,1.7,zo],[xEnd,1.7,zo],[xEnd,14.8,zo],[X_BULKHEAD,14.8,zo],0.82,0.92,0.96,0.86);
    }
    mb.addFlatQuad([X_BULKHEAD,1.7,-zEnd],[X_BULKHEAD,14.8,-zEnd],[X_BULKHEAD,14.8,zEnd],[X_BULKHEAD,1.7,zEnd],0.78,0.84,0.84,0.78);
    mb.addCylinderX(X_BULKHEAD-0.3, X_BULKHEAD+0.5, 5.4, 5.1, 28, true, true, 8.15, 0, 0.82);
    return mb.toBuffers();
  }

  function buildDish() {
    const mb = new MeshBuilder(), N_HOLES=12, R_IN=3.2, R_HC=5.8, R_H=0.62, R_OUT_R=9.8;
    for (let k=0; k<N_HOLES; k++) {
      const aC=(k/N_HOLES)*Math.PI*2, aH=Math.PI/N_HOLES;
      const c0=mb.addVert(0,dishY(0),0,0,1,0,0.98);
      for (let i=0; i<4; i++) {
        const a0=aC-aH+(2*aH)*(i/4), a1=aC-aH+(2*aH)*((i+1)/4), [nr,ny]=dishNormalR(R_IN);
        mb.addTri(c0, mb.addVert(R_IN*Math.cos(a1),dishY(R_IN),R_IN*Math.sin(a1),nr*Math.cos(a1),ny,nr*Math.sin(a1),0.98), mb.addVert(R_IN*Math.cos(a0),dishY(R_IN),R_IN*Math.sin(a0),nr*Math.cos(a0),ny,nr*Math.sin(a0),0.98));
      }
      const ca=Math.cos(aC), sa=Math.sin(aC), toW=(lx,lz)=>[lx*ca-lz*sa, lx*sa+lz*ca];
      const ray=(phi)=>{
        const dx=Math.cos(phi), dz=Math.sin(phi); let tB=1e9; const tanA=Math.tan(aH);
        for (const s of [-1,1]) { const d=dz-s*tanA*dx; if (Math.abs(d)>1e-6){ const t=(s*tanA*R_HC)/d; if(t>0.01){ const lx=R_HC+t*dx, lz=t*dz, r=Math.hypot(lx,lz); if(r>=R_IN-1e-3&&r<=R_OUT_R+1e-3&&lx>0) tB=Math.min(tB,t); } } }
        for (const R of [R_IN,R_OUT_R]) { const b=2*R_HC*dx, c=R_HC*R_HC-R*R, disc=b*b-4*c; if(disc>=0){ const sq=Math.sqrt(disc); for(const t of [(-b-sq)/2,(-b+sq)/2]){ if(t>0.01){ const lx=R_HC+t*dx, lz=t*dz; if(Math.abs(Math.atan2(lz,lx))<=aH+1e-4) tB=Math.min(tB,t); } } } }
        return [R_HC+tB*dx, tB*dz];
      };
      const M=16, rO=[], rI=[], rIB=[];
      for (let i=0; i<M; i++) {
        const phi=(i/M)*Math.PI*2, [ox,oz]=ray(phi), [wox,woz]=toW(ox,oz), ro=Math.hypot(wox,woz), [nro,nyo]=dishNormalR(ro);
        rO.push(mb.addVert(wox,dishY(ro),woz,nro*(wox/ro),nyo,nro*(woz/ro),0.98));
        const [whx,whz]=toW(R_HC+R_H*Math.cos(phi), R_H*Math.sin(phi)), rh=Math.hypot(whx,whz), [nrh,nyh]=dishNormalR(rh), yh=dishY(rh);
        rI.push(mb.addVert(whx,yh,whz,nrh*(whx/rh),nyh,nrh*(whz/rh),0.72));
        const [wnx,wnz]=toW(-Math.cos(phi),-Math.sin(phi));
        rIB.push([mb.addVert(whx,yh,whz,wnx,0,wnz,0.55), mb.addVert(whx,yh-2.2,whz,wnx,0,wnz,0.18)]);
      }
      for (let i=0; i<M; i++) {
        const j=(i+1)%M;
        mb.addTri(rI[i],rO[i],rO[j]); mb.addTri(rI[i],rO[j],rI[j]);
        mb.addTri(rIB[i][0],rIB[j][0],rIB[j][1]); mb.addTri(rIB[i][0],rIB[j][1],rIB[i][1]);
      }
      const [hcx,hcz]=toW(R_HC,0), bC=mb.addVert(hcx,dishY(R_HC)-2.2,hcz,0,1,0,0.12);
      for (let i=0; i<M; i++) mb.addTri(bC, rIB[(i+1)%M][1], rIB[i][1]);
    }
    const prof=[];
    for (let i=0; i<=18; i++) { const r=R_OUT_R+(28.5-R_OUT_R)*(i/18), [nr,ny]=dishNormalR(r); prof.push({r,y:dishY(r),nr,ny,ao:0.96+0.04*(i/18)}); }
    prof.push({r:29.4,y:22.85,nr:-0.25,ny:0.97,ao:1},{r:30.8,y:23.05,nr:0,ny:1,ao:1},{r:32,y:22.8,nr:0.5,ny:0.86,ao:1},{r:32.8,y:22.1,nr:0.92,ny:0.39,ao:0.96},{r:32.9,y:19.6,nr:1,ny:0,ao:0.85},{r:31.5,y:19.5,ao:0.72});
    mb.addLathe(prof, 84, 0, Math.PI*2, false);
    return mb.toBuffers();
  }

  function buildUpperLid() {
    const lidAcrylic=new MeshBuilder(), lidDome=new MeshBuilder(), mirror=new MeshBuilder(), bezel=new MeshBuilder(), N=84;
    lidAcrylic.addLathe([
      {r:33.4,y:0,ao:0.9},{r:36.2,y:0,ao:0.95},{r:36.2,y:1.4,ao:0.92},{r:37.9,y:1.4,ao:0.98},{r:38,y:1.7,ao:1},
      {r:38,y:9.8,ao:1},{r:37.1,y:11.4,nr:0.68,ny:0.73,ao:1},{r:34.8,y:12.45,nr:0.35,ny:0.94,ao:1},
      {r:24,y:12.95,nr:0.12,ny:0.99,ao:1},{r:10,y:13.15,nr:0.05,ny:0.998,ao:1},{r:0,y:13.2,nr:0,ny:1,ao:1}
    ], N, 0, Math.PI*2, false);
    lidAcrylic.addLathe([{r:34.4,y:11.1,ao:0.95},{r:34.6,y:1.6,ao:0.92},{r:33.4,y:1.6,ao:0.9},{r:33.4,y:0,ao:0.9}], N, 0, Math.PI*2, false);
    lidAcrylic.addBox(-5.2,-0.4,-39.5, 5.2,3,-35.8,0.95);
    lidAcrylic.addBox(-10.2,0.2,-37.2, -6.2,3.6,-32.8,0.92);
    lidAcrylic.addBox( 6.2,0.2,-37.2, 10.2,3.6,-32.8,0.92);
    lidAcrylic.addBox(-3.4,-0.5,36.8, 3.4,1.5,38.2,0.98);

    lidDome.addLathe([
      {r:30.2,y:3.4,ao:0.9},{r:30.6,y:2,ao:0.94},{r:33.5,y:1.8,ao:0.96},{r:34.3,y:9.6,nr:0.95,ny:0.3,ao:1},
      {r:32.8,y:10.7,nr:0.42,ny:0.91,ao:1},{r:23,y:11.45,nr:0.14,ny:0.99,ao:1},{r:10,y:11.75,nr:0.05,ny:0.998,ao:1},{r:0,y:11.82,nr:0,ny:1,ao:1}
    ], N, 0, Math.PI*2, false, 1/68.4);

    bezel.addLathe([{r:29.7,y:3.32,ao:1},{r:30.4,y:3.22,ao:1},{r:30.4,y:3.45,ao:0.9}], N, 0, Math.PI*2, false);
    const mc=mirror.addVert(0,3.3,0,0,-1,0,1), mS=mirror.vCount();
    for (let s=0; s<=N; s++) { const a=(s/N)*Math.PI*2; mirror.addVert(29.8*Math.cos(a),3.3,29.8*Math.sin(a),0,-1,0,1); }
    for (let s=0; s<N; s++) mirror.addTri(mc, mS+s, mS+s+1);

    const shift=(mb)=>{ for(let i=0;i<mb.pos.length;i+=3){ mb.pos[i+1]+=22-HINGE_Y; mb.pos[i+2]-=HINGE_Z; } };
    shift(lidAcrylic); shift(lidDome); shift(mirror); shift(bezel);
    return { lidAcrylic:lidAcrylic.toBuffers(), lidDome:lidDome.toBuffers(), mirror:mirror.toBuffers(), bezel:bezel.toBuffers() };
  }

  function buildCartridge() {
    const body=new MeshBuilder(), core=new MeshBuilder(), pom=new MeshBuilder();
    const R_C=38.45, A_M=79.2*Math.PI/180, X_C=6.2, Z_C=R_C*Math.sin(A_M), pts=[];
    for (let i=0; i<=48; i++) { const a=-A_M+2*A_M*(i/48); pts.push([R_C*Math.cos(a), R_C*Math.sin(a)]); }
    pts.push([X_C+2.4,Z_C-0.9],[X_C,Z_C-3],[X_C,-Z_C+3],[X_C+2.4,-Z_C+0.9]);
    body.addExtrudedXZ(pts, 2.0, 14.3, 0.65, 0.98, 1.0, 0.88);
    for (let s=0; s<32; s++) {
      const a0=-38*Math.PI/180+76*Math.PI/180*(s/32), a1=-38*Math.PI/180+76*Math.PI/180*((s+1)/32);
      const rI=34, rO=35.7, c0=Math.cos(a0), s0=Math.sin(a0), c1=Math.cos(a1), s1=Math.sin(a1);
      body.addFlatQuad([rI*c0,14.35,rI*s0],[rI*c1,14.35,rI*s1],[rO*c1,14.35,rO*s1],[rO*c0,14.35,rO*s0],0.72,0.72,0.72,0.72);
    }
    body.addBox(10,14,-17.2, 11.2,14.36,-8.2, 0.65); body.addBox(10,14,8.2, 11.2,14.36,17.2, 0.65);
    body.addBox(6.5,14,-4.6, 12.6,14.36,-3.7, 0.68); body.addBox(6.5,14,3.7, 12.6,14.36,4.6, 0.68);
    body.addBox(11.7,14,-4.6, 12.6,14.36,4.6, 0.68); body.addBox(6.5,14,-3.7, 11.7,14.42,3.7, 1);
    body.addExtrudedXZ([[6.4,-12],[3.2,-11.5],[2.6,-9.6],[2.6,9.6],[3.2,11.5],[6.4,12]], 3.6, 12.7, 0.6, 0.94, 0.98, 0.85);

    const R_CO=33.2, A_CO=68*Math.PI/180, X_CO=11.4, Z_CO=R_CO*Math.sin(A_CO), cPts=[];
    for (let i=0; i<=36; i++) { const a=-A_CO+2*A_CO*(i/36); cPts.push([R_CO*Math.cos(a), R_CO*Math.sin(a)]); }
    cPts.push([X_CO+1.8,Z_CO-0.8],[X_CO,Z_CO-2.4],[X_CO,-Z_CO+2.4],[X_CO+1.8,-Z_CO+0.8]);
    core.addExtrudedXZ(cPts, 3.8, 12.4, 0.85, 0.94, 1, 0.85);

    const py=8.15;
    pom.addCylinderX(2.8,12,2.1,1.9,20,true,true,py,0,0.92);
    pom.addCylinderX(1.2,2.8,4.3,4.3,28,true,true,py,0,0.96);
    pom.addCylinderX(-4.8,1.2,2.7,2.7,24,true,false,py,0,0.92);
    pom.addCylinderX(-6,-4.6,4.8,4.4,28,true,true,py,0,1);
    pom.addCylinderX(-7.6,-6,3.2,3.5,24,true,false,py,0,0.98);
    return { body:body.toBuffers(), core:core.toBuffers(), pom:pom.toBuffers() };
  }

  function buildSpring(compress=0) {
    const mb=new MeshBuilder(), xEnd=1.2, xStart=-4.6+compress*2.4, turns=4.5, coilR=3.55, wireR=0.44, segs=108, tS=10, cy=8.15, rV=[];
    for (let i=0; i<=segs; i++) {
      const t=i/segs, a=t*turns*Math.PI*2, px=xStart+(xEnd-xStart)*t, py=cy+coilR*Math.cos(a), pz=coilR*Math.sin(a);
      const dx=xEnd-xStart, dy=-coilR*turns*Math.PI*2*Math.sin(a), dz=coilR*turns*Math.PI*2*Math.cos(a), tl=Math.hypot(dx,dy,dz)||1;
      const tx=dx/tl, ty=dy/tl, tz=dz/tl;
      let nx=0, ny=Math.cos(a), nz=Math.sin(a), dot=nx*tx+ny*ty+nz*tz;
      nx-=dot*tx; ny-=dot*ty; nz-=dot*tz;
      const nl=Math.hypot(nx,ny,nz)||1; nx/=nl; ny/=nl; nz/=nl;
      const bx=ty*nz-tz*ny, by=tz*nx-tx*nz, bz=tx*ny-ty*nx, row=[];
      for (let j=0; j<=tS; j++) {
        const u=(j/tS)*Math.PI*2, cu=Math.cos(u), su=Math.sin(u), wnx=cu*nx+su*bx, wny=cu*ny+su*by, wnz=cu*nz+su*bz;
        row.push(mb.addVert(px+wireR*wnx, py+wireR*wny, pz+wireR*wnz, wnx, wny, wnz, 0.95));
      }
      rV.push(row);
    }
    for (let i=0; i<segs; i++) for (let j=0; j<tS; j++) {
      mb.addTri(rV[i][j], rV[i+1][j], rV[i+1][j+1]); mb.addTri(rV[i][j], rV[i+1][j+1], rV[i][j+1]);
    }
    return mb.toBuffers();
  }

  function buildLidDroplets() {
    const mb = new MeshBuilder();
    for (const [x,y,z,rx,ry,rz] of [[-14,12.15,-4,3.1,1.8,2.9],[-19,11.95,1,2.1,1.2,2],[-11,12.1,4,2.4,1.4,2.3],[14,12.05,-24,3.2,1.9,3]]) {
      mb.addEllipsoid(x, y+22-HINGE_Y, z-HINGE_Z, rx, ry, rz, 18, 10);
    }
    return mb.toBuffers();
  }

  function buildCreamDrops() {
    const mb=new MeshBuilder(), N=12, R_HC=5.8, R_D=0.56, yB=dishY(R_HC)-0.15;
    for (let k=0; k<N; k++) {
      const a=(k/N)*Math.PI*2, cx=R_HC*Math.cos(a), cz=R_HC*Math.sin(a), rows=[];
      for (let r=0; r<=4; r++) {
        const phi=(r/4)*(Math.PI*0.5), rad=R_D*Math.cos(phi), yy=yB+0.52*Math.sin(phi), row=[];
        for (let s=0; s<=12; s++) {
          const th=(s/12)*Math.PI*2;
          row.push(mb.addVert(cx+rad*Math.cos(th), yy, cz+rad*Math.sin(th), Math.cos(phi)*Math.cos(th), Math.sin(phi), Math.cos(phi)*Math.sin(th), 1));
        }
        rows.push(row);
      }
      for (let r=0; r<4; r++) for (let s=0; s<12; s++) { mb.addTri(rows[r][s],rows[r+1][s],rows[r+1][s+1]); mb.addTri(rows[r][s],rows[r+1][s+1],rows[r][s+1]); }
    }
    return mb.toBuffers();
  }

  function buildWaterFloor() {
    const mb=new MeshBuilder(), N=56, R=98, c=mb.addVert(0,0,0,0,1,0,1,0.5,0.5), s0=mb.vCount();
    for (let i=0; i<=N; i++) { const a=(i/N)*Math.PI*2; mb.addVert(R*Math.cos(a),0,R*Math.sin(a),0,1,0,0,0.5+0.5*Math.cos(a),0.5+0.5*Math.sin(a)); }
    for (let i=0; i<N; i++) mb.addTri(c, s0+i+1, s0+i);
    return mb.toBuffers();
  }

  const vsSrc = `
    attribute vec3 aPos; attribute vec3 aNorm; attribute float aAO; attribute vec2 aUV;
    uniform mat4 uProj; uniform mat4 uView; uniform mat4 uModel; uniform mat3 uNormalMat;
    varying vec3 vWorldPos; varying vec3 vLocalPos; varying vec3 vNorm; varying float vAO; varying vec2 vUV;
    void main() {
      vLocalPos = aPos; vec4 wp = uModel * vec4(aPos, 1.0);
      vWorldPos = wp.xyz; vNorm = normalize(uNormalMat * aNorm); vAO = aAO; vUV = aUV;
      gl_Position = uProj * uView * wp;
    }
  `;
  const fsSrc = `
    precision mediump float;
    varying vec3 vWorldPos; varying vec3 vLocalPos; varying vec3 vNorm; varying float vAO; varying vec2 vUV;
    uniform vec3 uCamPos; uniform int uMatType; uniform float uTime; uniform sampler2D uTex;
    void main() {
      if (uMatType == 4) {
        float r = length(vLocalPos.xz), fade = smoothstep(1.0, 0.0, r / 98.0);
        float shadow = smoothstep(46.0, 10.0, r) * 0.22;
        float rip = 0.5 + 0.5 * sin(r * 0.24 - uTime * 0.9);
        float caustic = pow(rip, 3.0) * smoothstep(26.0, 52.0, r) * fade;
        vec3 col = mix(vec3(0.55, 0.74, 0.83), vec3(0.88, 0.96, 0.98), caustic);
        col = mix(col, vec3(0.18, 0.30, 0.38), shadow * 0.85);
        gl_FragColor = vec4(col, clamp(shadow + fade * (0.18 + caustic * 0.22), 0.0, 0.65));
        return;
      }
      vec3 N = normalize(vNorm); if (!gl_FrontFacing && uMatType < 7) N = -N;
      vec3 V = normalize(uCamPos - vWorldPos);
      vec3 L1 = normalize(vec3(-0.45, 0.88, 0.42)), L2 = normalize(vec3(0.75, 0.45, 0.40)), L3 = normalize(vec3(0.10, 0.30, -0.88));
      float ndl1 = max(dot(N, L1), 0.0), ndl2 = max(dot(N, L2), 0.0), ndl3 = max(dot(N, L3), 0.0);
      vec3 H1 = normalize(L1 + V), H2 = normalize(L2 + V);
      float ndv = clamp(abs(dot(N, V)), 0.0, 1.0), fresnel = pow(1.0 - ndv, 2.8);
      vec3 R = reflect(-V, N); float envSky = clamp(R.y * 0.5 + 0.5, 0.0, 1.0);
      vec3 envColor = mix(vec3(0.62, 0.77, 0.84), vec3(0.96, 0.98, 1.0), pow(envSky, 1.3));
      envColor += vec3(0.60) * smoothstep(0.80, 0.96, dot(R, normalize(vec3(-0.35, 0.86, 0.38))));

      if (uMatType == 7) {
        float spec1 = pow(max(dot(N, H1), 0.0), 170.0) * 1.15, spec2 = pow(max(dot(N, H2), 0.0), 75.0) * 0.32;
        vec3 glassTint = mix(vec3(0.56, 0.72, 0.80), vec3(0.92, 0.96, 0.99), fresnel);
        vec3 col = glassTint * (0.46 + 0.30 * ndl1 + 0.20 * ndl2) + envColor * (0.18 + 0.44 * fresnel) + vec3(spec1 + spec2);
        gl_FragColor = vec4(pow(clamp(col, 0.0, 1.0), vec3(1.0)), clamp(0.14 + fresnel * 0.54 + (spec1 + spec2) * 0.42, 0.12, 0.82));
        return;
      }
      if (uMatType == 8) {
        vec3 milky = mix(vec3(0.68, 0.78, 0.83), vec3(0.91, 0.95, 0.96), 0.38 + 0.54 * ndl1);
        float spec = pow(max(dot(N, H1), 0.0), 34.0) * 0.18;
        vec3 col = milky * (0.58 + 0.42 * vAO) + envColor * fresnel * 0.16 + vec3(spec);
        gl_FragColor = vec4(pow(clamp(col, 0.0, 1.0), vec3(1.0)), clamp(0.88 + fresnel * 0.10, 0.86, 0.96));
        return;
      }
      if (uMatType == 9) {
        float spec1 = pow(max(dot(N, H1), 0.0), 110.0) * 0.95, spec2 = pow(max(dot(N, H2), 0.0), 50.0) * 0.28;
        vec3 frostTint = mix(vec3(0.86, 0.94, 0.95), vec3(0.98, 0.99, 1.0), fresnel);
        vec3 col = frostTint * (0.58 + 0.28 * ndl1 + 0.22 * ndl2) * (0.65 + 0.35 * vAO) + envColor * (0.22 + 0.45 * fresnel) + vec3(spec1 + spec2);
        gl_FragColor = vec4(pow(clamp(col, 0.0, 1.0), vec3(0.95)), clamp(0.24 + fresnel * 0.48 + (spec1 + spec2) * 0.40 + (1.0 - vAO) * 0.35, 0.22, 0.86));
        return;
      }
      vec3 color;
      if (uMatType == 0) {
        vec3 base = vec3(0.94, 0.95, 0.94), coolShadow = vec3(0.73, 0.81, 0.84);
        float radXZ = length(vLocalPos.xz), poreDark = 1.0;
        if (vLocalPos.y > 16.5 && vLocalPos.y < 19.5 && radXZ > 2.2 && radXZ < 14.2) {
          float ringDist = abs(fract(radXZ / 2.9) - 0.5) * 2.9, ang = atan(vLocalPos.z, vLocalPos.x);
          float nSeg = floor(radXZ / 2.9 + 0.5) * 6.0, angStep = 6.283185 / max(6.0, nSeg);
          poreDark = mix(0.64, 1.0, smoothstep(0.32, 0.52, length(vec2(ringDist, abs(fract(ang / angStep) - 0.5) * angStep * radXZ))));
        }
        float wrap = max(0.0, (dot(N, L1) + 0.40) / 1.40);
        vec3 diffuse = mix(coolShadow, base, wrap) * (0.52 + 0.52 * ndl1) + base * 0.20 * ndl2 + vec3(0.88, 0.94, 0.98) * 0.14 * ndl3;
        color = diffuse * (0.52 + 0.48 * vAO) * poreDark + vec3(pow(max(dot(N, H1), 0.0), 58.0) * 0.34) + envColor * fresnel * 0.16;
      } else if (uMatType == 1) {
        vec3 refl = mix(vec3(0.56, 0.66, 0.73), vec3(0.94, 0.97, 0.99), envSky);
        refl = mix(refl, vec3(0.99, 1.0, 1.0), smoothstep(0.65, 0.92, dot(R, normalize(vec3(-0.35, 0.78, 0.45)))) * 0.55);
        color = refl * (0.86 + 0.14 * vAO);
      } else if (uMatType == 2) {
        color = vec3(0.76, 0.80, 0.84) * (0.38 + 0.45 * ndl1 + 0.2 * ndl2) * vAO + envColor * 0.48 + vec3(pow(max(dot(N, H1), 0.0), 110.0) * 0.95);
      } else if (uMatType == 3) {
        color = vec3(0.95, 0.95, 0.93) * (0.50 + 0.44 * ndl1 + 0.18 * ndl2) * (0.6 + 0.4 * vAO) + vec3(pow(max(dot(N, H1), 0.0), 42.0) * 0.26);
      } else if (uMatType == 5) {
        color = vec3(0.93, 0.82, 0.70) * (0.56 + 0.44 * ndl1 + 0.15 * ndl2) + vec3(pow(max(dot(N, H1), 0.0), 56.0) * 0.42);
      } else {
        vec3 texCol = texture2D(uTex, clamp(vUV, 0.0, 1.0)).rgb;
        float wrap = max(0.0, (dot(N, L1) + 0.35) / 1.35);
        color = mix(vec3(0.72, 0.80, 0.84) * texCol, texCol, wrap) * (0.52 + 0.40 * ndl1) + texCol * 0.14 * ndl2;
        color = color * (0.68 + 0.32 * vAO) + vec3(pow(max(dot(N, H1), 0.0), 72.0) * 0.18) + envColor * fresnel * 0.10;
      }
      gl_FragColor = vec4(pow(clamp(color, 0.0, 1.0), vec3(0.94)), 1.0);
    }
  `;

  function compile(t, s) { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); return sh; }
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsSrc));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsSrc));
  gl.linkProgram(prog); gl.useProgram(prog);

  const loc = {
    aPos: gl.getAttribLocation(prog,'aPos'), aNorm: gl.getAttribLocation(prog,'aNorm'),
    aAO: gl.getAttribLocation(prog,'aAO'), aUV: gl.getAttribLocation(prog,'aUV'),
    uProj: gl.getUniformLocation(prog,'uProj'), uView: gl.getUniformLocation(prog,'uView'),
    uModel: gl.getUniformLocation(prog,'uModel'), uNormalMat: gl.getUniformLocation(prog,'uNormalMat'),
    uCamPos: gl.getUniformLocation(prog,'uCamPos'), uMatType: gl.getUniformLocation(prog,'uMatType'),
    uTime: gl.getUniformLocation(prog,'uTime'), uTex: gl.getUniformLocation(prog,'uTex'),
  };

  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, createLuminaTexture());
  gl.uniform1i(loc.uTex, 0);

  function upload(buf) {
    const p=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,p); gl.bufferData(gl.ARRAY_BUFFER,buf.positions,gl.STATIC_DRAW);
    const n=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,n); gl.bufferData(gl.ARRAY_BUFFER,buf.normals,gl.STATIC_DRAW);
    const a=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,a); gl.bufferData(gl.ARRAY_BUFFER,buf.ao,gl.STATIC_DRAW);
    const u=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,u); gl.bufferData(gl.ARRAY_BUFFER,buf.uvs,gl.STATIC_DRAW);
    const idx=gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,idx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,buf.indices,gl.STATIC_DRAW);
    return { raw:buf, p, n, a, u, idx, count:buf.indices.length };
  }
  function freeMesh(m) { if (!m) return; gl.deleteBuffer(m.p); gl.deleteBuffer(m.n); gl.deleteBuffer(m.a); gl.deleteBuffer(m.u); gl.deleteBuffer(m.idx); }

  const meshes = {
    base: upload(buildLowerBase()),
    baseInner: upload(buildBaseInner()),
    dish: upload(buildDish()),
    ...(()=>{ const u=buildUpperLid(); return { lidAcrylic:upload(u.lidAcrylic), lidDome:upload(u.lidDome), mirror:upload(u.mirror), bezel:upload(u.bezel) }; })(),
    ...(()=>{ const c=buildCartridge(); return { cartBody:upload(c.body), cartCore:upload(c.core), cartPom:upload(c.pom) }; })(),
    spring: upload(buildSpring(0)),
    drops: upload(buildCreamDrops()),
    lidDrops: upload(buildLidDroplets()),
    waterFloor: upload(buildWaterFloor()),
  };

  function drawMesh(m, modelMat, matType) {
    gl.uniformMatrix4fv(loc.uModel, false, modelMat);
    gl.uniformMatrix3fv(loc.uNormalMat, false, M4.normalMat3(modelMat));
    gl.uniform1i(loc.uMatType, matType);
    gl.bindBuffer(gl.ARRAY_BUFFER, m.p); gl.enableVertexAttribArray(loc.aPos); gl.vertexAttribPointer(loc.aPos,3,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ARRAY_BUFFER, m.n); gl.enableVertexAttribArray(loc.aNorm); gl.vertexAttribPointer(loc.aNorm,3,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ARRAY_BUFFER, m.a); gl.enableVertexAttribArray(loc.aAO); gl.vertexAttribPointer(loc.aAO,1,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ARRAY_BUFFER, m.u); gl.enableVertexAttribArray(loc.aUV); gl.vertexAttribPointer(loc.aUV,2,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.idx);
    gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
  }
  function drawGlass(m, modelMat, matType=7) {
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.FRONT); drawMesh(m, modelMat, matType);
    gl.cullFace(gl.BACK); drawMesh(m, modelMat, matType);
    gl.disable(gl.CULL_FACE);
  }

  const prefersReducedMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const state = {
    yaw: 0.34, pitch: 0.48, dist: 215, targetDist: 215,
    lidOpen: 0, targetLid: 0, refillOut: 0, targetRefill: 0,
    explode: 0, targetExplode: 0, pump: 0, pumpTime: -1, cream: 0, creamHold: 0, lastSpringCompress: -1,
    autoSpin: !prefersReducedMotion,
    idleTimer: 0,
    isDragging: false,
  };

  function syncButtons() {
    if (btns.refill) {
      btns.refill.textContent = state.targetRefill < 0.5 ? '리필 분리' : '리필 장착';
      btns.refill.classList.toggle('is-active', state.targetRefill > 0.5);
    }
    if (btns.lid) {
      btns.lid.textContent = state.targetLid < 0.5 ? '뚜껑 열기' : '뚜껑 닫기';
      btns.lid.classList.toggle('is-active', state.targetLid > 0.5);
    }
    if (btns.explode) {
      btns.explode.dataset.active = state.targetExplode > 0.5 ? 'true' : 'false';
      btns.explode.classList.toggle('is-active', state.targetExplode > 0.5);
    }
    if (btns.pump) {
      btns.pump.classList.toggle('is-active', state.pumpTime !== -1 || state.creamHold > 0.05);
    }
  }

  if (btns.photo) btns.photo.onclick = () => {
    state.yaw = 0.34; state.pitch = 0.48; state.targetDist = 215;
    state.targetLid = 0; state.targetRefill = 0; state.targetExplode = 0;
    state.pumpTime = -1; state.pump = 0; state.creamHold = 0;
    state.idleTimer = 1.2;
    syncButtons();
  };
  if (btns.refill) btns.refill.onclick = () => {
    state.targetRefill = state.targetRefill > 0.5 ? 0 : 1;
    state.targetDist = state.targetExplode > 0.5 ? 325 : (state.targetRefill > 0.5 ? 258 : 215);
    state.idleTimer = 2.0;
    syncButtons();
  };
  if (btns.lid) btns.lid.onclick = () => {
    state.targetLid = state.targetLid > 0.5 ? 0 : 1;
    state.targetDist = state.targetExplode > 0.5 ? 325 : (state.targetLid > 0.5 ? 245 : (state.targetRefill > 0.5 ? 258 : 215));
    state.idleTimer = 2.0;
    syncButtons();
  };
  if (btns.explode) btns.explode.onclick = () => {
    state.targetExplode = state.targetExplode > 0.5 ? 0 : 1;
    if (state.targetExplode > 0.5) { state.targetLid = 1; state.targetRefill = 1; state.targetDist = 325; }
    else { state.targetDist = 258; }
    state.idleTimer = 2.0;
    syncButtons();
  };
  if (btns.pump) btns.pump.onclick = () => {
    state.targetExplode = 0;
    const needsSlide = state.refillOut > 0.15;
    state.targetRefill = 0;
    if (state.targetLid < 0.3) state.targetLid = 1;
    state.targetDist = 240;
    state.pumpTime = needsSlide ? -0.42 : 0.0;
    state.idleTimer = 2.5;
    syncButtons();
  };

  let pointers = new Map(), prevDist = 0;
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    state.isDragging = true;
    state.idleTimer = 3.5;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const pts = [...pointers.values()];
      prevDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    state.idleTimer = 3.5;
    const prev = pointers.get(e.pointerId), dx = e.clientX - prev.x, dy = e.clientY - prev.y;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      state.yaw -= dx * 0.0085;
      state.pitch = Math.max(-0.25, Math.min(1.45, state.pitch + dy * 0.0085));
    } else if (pointers.size === 2) {
      const pts = [...pointers.values()], d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (prevDist > 0) { state.dist = Math.max(115, Math.min(400, state.dist * (prevDist / d))); state.targetDist = state.dist; }
      prevDist = d;
    }
  });
  const endP = (e) => { pointers.delete(e.pointerId); if (pointers.size === 0) state.isDragging = false; if (pointers.size < 2) prevDist = 0; };
  canvas.addEventListener('pointerup', endP); canvas.addEventListener('pointercancel', endP);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); state.dist = Math.max(115, Math.min(400, state.dist * (1 + e.deltaY * 0.001))); state.targetDist = state.dist; }, { passive: false });

  function getTransforms() {
    const exp = state.explode, lidAng = state.lidOpen * (110 * Math.PI / 180);
    const mBase = M4.ident(), mDish = M4.translate(0, exp * 26.0, 0);
    const mHinge = M4.translate(0, HINGE_Y + exp * 38.0, HINGE_Z - exp * 10.0);
    const mLid = M4.mul(mHinge, M4.rotX(-lidAng)), mLidDome = M4.mul(mLid, M4.translate(0, -exp * 12.0, 0));
    const slideX = state.refillOut * (42.0 + exp * 18.0) - state.pump * 3.2;
    const mCart = M4.translate(slideX, 0, 0);
    return { mBase, mDish, mLid, mLidDome, mCart, mPom: M4.mul(mCart, M4.translate(-exp*16,0,0)), mSpring: M4.mul(mCart, M4.translate(-exp*8,0,0)) };
  }

  if (btns.obj) btns.obj.onclick = () => {
    const tr = getTransforms();
    const parts = [
      {name:'LowerBaseAcrylic',mesh:meshes.base,mat:tr.mBase},
      {name:'LowerBaseInnerLiner',mesh:meshes.baseInner,mat:tr.mBase},
      {name:'DispensingDish',mesh:meshes.dish,mat:tr.mDish},
      {name:'UpperLidAcrylic',mesh:meshes.lidAcrylic,mat:tr.mLid},
      {name:'UpperLidGraphicDome',mesh:meshes.lidDome,mat:tr.mLidDome},
      {name:'LidMirror',mesh:meshes.mirror,mat:tr.mLid},
      {name:'MirrorBezel',mesh:meshes.bezel,mat:tr.mLid},
      {name:'RefillCartridgeShell',mesh:meshes.cartBody,mat:tr.mCart},
      {name:'RefillInnerReservoir',mesh:meshes.cartCore,mat:tr.mCart},
      {name:'PumpNozzle',mesh:meshes.cartPom,mat:tr.mPom},
      {name:'PumpSpring',mesh:meshes.spring,mat:tr.mSpring},
    ];
    let out = '# LUMINA Clear Refill Cushion 3D Model\n', vOff = 1;
    for (const part of parts) {
      out += `o ${part.name}\n`;
      const pos = part.mesh.raw.positions, idx = part.mesh.raw.indices;
      for (let i=0; i<pos.length; i+=3) { const p=M4.transformPt(part.mat,[pos[i],pos[i+1],pos[i+2]]); out += `v ${p[0].toFixed(4)} ${p[1].toFixed(4)} ${p[2].toFixed(4)}\n`; }
      for (let i=0; i<idx.length; i+=3) out += `f ${idx[i]+vOff} ${idx[i+1]+vOff} ${idx[i+2]+vOff}\n`;
      vOff += pos.length / 3;
    }
    const blob = new Blob([out], { type: 'text/plain' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'lumina-refill-cushion.obj'; a.click(); URL.revokeObjectURL(a.href);
  };

  let lastT = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
    if (!state.isDragging) {
      if (state.idleTimer > 0) {
        state.idleTimer = Math.max(0, state.idleTimer - dt);
      } else if (state.autoSpin) {
        state.yaw += dt * 0.24;
      }
    }
    const ease = 1 - Math.exp(-8.5 * dt);
    state.dist += (state.targetDist - state.dist) * ease;
    state.lidOpen += (state.targetLid - state.lidOpen) * ease;
    state.refillOut += (state.targetRefill - state.refillOut) * ease;
    state.explode += (state.targetExplode - state.explode) * ease;

    const wasPumping = state.pumpTime !== -1 || state.creamHold > 0.05;
    if (state.pumpTime !== -1) {
      if (state.pumpTime < 0) { state.pumpTime += dt; if (state.pumpTime >= 0) state.pumpTime = 0.0001; }
      else {
        state.pumpTime += dt * 2.4;
        if (state.pumpTime >= 1.0) { state.pump = 0; state.pumpTime = -1; }
        else { state.pump = Math.sin(state.pumpTime * Math.PI); if (state.pump > 0.65) state.creamHold = 1.6; }
      }
    }
    if (state.creamHold > 0) { state.creamHold = Math.max(0, state.creamHold - dt); state.cream += (1 - state.cream) * Math.min(1, dt * 10); }
    else state.cream += (0 - state.cream) * Math.min(1, dt * 6);
    if (wasPumping && state.pumpTime === -1 && state.creamHold <= 0.05) syncButtons();

    const sc = Math.min(1.0, (1 - state.refillOut) * 0.35 + state.pump * 0.65);
    if (Math.abs(sc - state.lastSpringCompress) > 0.01) { state.lastSpringCompress = sc; freeMesh(meshes.spring); meshes.spring = upload(buildSpring(sc)); }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(canvas.clientWidth * dpr), h = Math.floor(canvas.clientHeight * dpr);
    if (w > 0 && h > 0) {
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      const proj = M4.perspective(34 * Math.PI / 180, w / Math.max(1, h), 1.0, 1200.0);
      const target = [state.refillOut * (16 + state.explode * 6), 14 + state.explode * 16 + state.lidOpen * 5, 0];
      const camPos = [target[0] + state.dist * Math.cos(state.pitch) * Math.sin(state.yaw), target[1] + state.dist * Math.sin(state.pitch), target[2] + state.dist * Math.cos(state.pitch) * Math.cos(state.yaw)];
      gl.uniformMatrix4fv(loc.uProj, false, proj); gl.uniformMatrix4fv(loc.uView, false, M4.lookAt(camPos, target, [0,1,0]));
      gl.uniform3fv(loc.uCamPos, new Float32Array(camPos)); gl.uniform1f(loc.uTime, now * 0.001);

      const tr = getTransforms();
      gl.depthMask(false); drawMesh(meshes.waterFloor, M4.translate(state.refillOut * 14, -0.4, 0), 4); gl.depthMask(true);
      drawMesh(meshes.dish, tr.mDish, 0);
      if (state.cream > 0.02) drawMesh(meshes.drops, M4.mul(tr.mDish, M4.translate(0, -0.55 + state.cream * 0.65, 0)), 5);
      drawMesh(meshes.cartCore, tr.mCart, 5);
      drawMesh(meshes.cartPom, tr.mPom, 3);
      drawMesh(meshes.spring, tr.mSpring, 2);
      drawMesh(meshes.baseInner, tr.mBase, 8);
      drawMesh(meshes.lidDome, tr.mLidDome, 6);
      drawMesh(meshes.bezel, tr.mLid, 2);
      drawMesh(meshes.mirror, tr.mLid, 1);

      gl.depthMask(false);
      drawGlass(meshes.cartBody, tr.mCart, 9);
      drawGlass(meshes.base, tr.mBase, 7);
      drawGlass(meshes.lidAcrylic, tr.mLid, 7);
      drawGlass(meshes.lidDrops, tr.mLid, 7);
      gl.depthMask(true);
    }
    requestAnimationFrame(frame);
  }
  syncButtons();
  requestAnimationFrame(frame);
  return {
    openLid() { state.targetLid = 1; syncButtons(); },
    ejectRefill() { state.targetRefill = 1; syncButtons(); },
    pump() { if (btns.pump) btns.pump.click(); }
  };
};
