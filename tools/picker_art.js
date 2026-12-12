// Observe the tile. Its zoomed portrait extends well beyond the clipped picker.
function pickerImageLoader(selector='.roster-pick'){
  const observer = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      for (const image of target.querySelectorAll('img[data-src]')) image.src = image.dataset.src;
    }
  }, {rootMargin:'120px 0px', scrollMargin:'80px 0px'});
  return grid => {
    observer.disconnect();
    for (const tile of grid.querySelectorAll(selector)) observer.observe(tile);
  };
}

function faceSrc(d){return `character_images/faces/${d.official}.webp`;}

function faceStyle(d){
  return `--native-side:${d.face_pixels};--face-zoom:${d.face_pixels/d.face_window}`;
}
function syncPixelSize(){
  document.documentElement.style.setProperty('--device-pixel', (1/window.devicePixelRatio)+'px');
}
syncPixelSize();
window.addEventListener('resize',syncPixelSize);
