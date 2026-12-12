// W3C device orientation is Z-X-Y. Project the screen normal onto the axes
// at calibration so looking at an upright phone works across angle wraparound.
function screenAxes({alpha, beta, gamma}) {
  const rad = Math.PI / 180;
  const a = (alpha ?? 0)*rad, b = beta*rad, g = gamma*rad;
  const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
  const cg = Math.cos(g), sg = Math.sin(g);
  return {
    right:[ca*cg-sa*sb*sg, sa*cg+ca*sb*sg, -cb*sg],
    top:[-sa*cb, ca*cb, sb],
    normal:[ca*sg+sa*sb*cg, sa*sg-ca*sb*cg, cb*cg]
  };
}

function passDirection(origin, normal, angle) {
  const dot = axis => axis[0]*normal[0] + axis[1]*normal[1] + axis[2]*normal[2];
  const dx = dot(origin.right), dy = -dot(origin.top);
  const length = Math.hypot(dx,dy);
  // Ignore small hand tremors. Reach full travel at about 20 degrees.
  if(length < .025) return [0,0];
  const scale = Math.min(1,(length-.025)/.32)/length;
  const a = angle*Math.PI/180, c = Math.cos(a), s = Math.sin(a);
  return [(dx*c-dy*s)*scale,(dx*s+dy*c)*scale];
}

function trackPassTilt(draw, unavailable) {
  let origin, angle, timer, frame, last;
  let x = 0, y = 0, targetX = 0, targetY = 0;
  function smooth(now) {
    const amount = 1 - Math.exp(-(now-last)/38);
    last = now;
    x += (targetX-x)*amount;
    y += (targetY-y)*amount;
    if(Math.hypot(x-targetX,y-targetY) < .002) {
      x = targetX; y = targetY;
      frame = 0;
    } else frame = requestAnimationFrame(smooth);
    draw(x,y);
  }
  function receive(event) {
    if(!Number.isFinite(event.beta) || !Number.isFinite(event.gamma)) return;
    const rotation = screen.orientation?.angle ?? window.orientation ?? 0;
    const axes = screenAxes(event);
    if(!origin || rotation !== angle) {
      clearTimeout(timer);
      origin = axes;
      angle = rotation;
    }
    [targetX,targetY] = passDirection(origin,axes.normal,angle);
    if(!frame && (Math.abs(x-targetX) > .001 || Math.abs(y-targetY) > .001)) {
      last = performance.now();
      frame = requestAnimationFrame(smooth);
    }
  }
  function suspend() {
    window.removeEventListener('deviceorientation',receive);
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    frame = 0;
  }
  function centre() {
    suspend();
    if(document.hidden) return;
    origin = null;
    x = y = 0;
    draw(0,0);
    window.addEventListener('deviceorientation',receive);
    timer = setTimeout(unavailable,2500);
  }
  document.addEventListener('visibilitychange',centre);
  centre();
  return {
    centre,
    stop() {
      suspend();
      document.removeEventListener('visibilitychange',centre);
    }
  };
}
