// The gallery and roster use the same original-first order and native crop limits.
function openSkinPicker(agent, selected, labels, chooseLook) {
  const picker = document.createElement('dialog');
  picker.id = 'skinPicker';
  picker.setAttribute('aria-labelledby','skinHeading');
  const crops = [agent,...agent.looks.slice(1)];
  picker.style.setProperty('--count',crops.length);
  picker.style.setProperty('--shared-window',Math.min(...crops.map(o=>o.window)));
  picker.style.setProperty('--accent',crops[selected].ink);
  picker.innerHTML = '<div class="skin-head"><h2 id="skinHeading"></h2><button type="button"></button></div><div class="skin-options"></div>';
  picker.querySelector('h2').textContent = labels.title;
  picker.querySelector('button').textContent = labels.close;
  const options = picker.querySelector('.skin-options');
  crops.forEach((crop,i)=>{
    const button = document.createElement('button');
    button.type = 'button';
    button.style.setProperty('--swatch',crop.ink);
    button.style.setProperty('--zoom',crop.side/crop.window);
    button.setAttribute('aria-pressed',i===selected);
    const preview = document.createElement('span'), img = new Image(), title = document.createElement('b');
    preview.className = 'skin-picture';
    img.alt = '';
    img.src = agent.looks[i].preview;
    preview.append(img);
    title.textContent = i ? agent.looks[i].label : labels.original;
    button.append(preview,title);
    button.onclick = () => {
      picker.close();
      if (i !== selected) chooseLook(i);
    };
    options.append(button);
  });
  picker.querySelector('.skin-head button').onclick = () => picker.close();
  picker.onclick = e => { if(e.target===picker) picker.close(); };
  picker.onclose = () => picker.remove();
  document.body.append(picker);
  picker.showModal();
  options.children[selected].focus();
}
