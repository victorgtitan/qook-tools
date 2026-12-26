{
  const root=document.documentElement;
  const storageKey='qook.interface.theme.v1';
  const themes=[
    ['original','Cloudfy','#f4f5f7','#ffffff'],
    ['light','Claro','#edf2f7','#ffffff'],
    ['dark','Escuro','#121820','#1c2531'],
    ['black','Preto','#000000','#111111'],
    ['sand','Areia','#f0eae0','#fffaf2'],
    ['system','Sistema','#edf2f7','#1c2531']
  ];
  const accents=['#1768b7','#087d67','#7450bd','#b55230','#b23765'];
  const system=matchMedia('(prefers-color-scheme: dark)');
  const normalize=value=>({
    theme:themes.some(([key])=>key===value?.theme)?value.theme:'light',
    accent:/^#[\da-f]{6}$/i.test(value?.accent??'')?value.accent.toLowerCase():accents[0]
  });
  const read=value=>{try{return normalize(JSON.parse(value));}catch{return normalize(null);}};
  let settings=normalize(null);
  try{settings=read(localStorage.getItem(storageKey));}catch{}
  const panel=document.createElement('section');
  panel.className='qook-theme-panel';
  panel.setAttribute('aria-labelledby','qook-theme-title');
  panel.innerHTML='<h4 id="qook-theme-title">Temas Qook</h4><fieldset><legend>Aparência</legend><div class="qook-theme-options">'+
    themes.map(([key,label,canvas,surface])=>'<label><input type="radio" name="qook-appearance" value="'+key+
      '"><span><i aria-hidden="true" style="--sample-canvas:'+canvas+';--sample-surface:'+surface+
      '"></i>'+label+'</span></label>').join('')+
    '</div></fieldset><fieldset data-qook-accent-controls><legend>Cor de destaque</legend><div class="qook-theme-colors">'+
    accents.map((accent,i)=>'<button type="button" data-accent="'+accent+'" aria-label="'+
      ['Azul','Verde','Violeta','Terracota','Rosa'][i]+'" style="--swatch:'+accent+'"></button>').join('')+
    '<label class="qook-theme-custom">Personalizada <input type="color" data-custom-accent aria-label="Cor de destaque personalizada"></label></div></fieldset>';

  function apply(){
    const active=settings.theme==='system'?(system.matches?'dark':'light'):settings.theme;
    root.dataset.qookAppearance=active;
    const rgb=settings.accent.slice(1).match(/../g).map(part=>parseInt(part,16));
    const {contrast}=qookPalette(rgb);
    root.style.setProperty('--qook-appearance-accent',settings.accent);
    root.style.setProperty('--qook-appearance-on-accent','rgb('+contrast.join(',')+')');
    for(const input of panel.querySelectorAll('input[type="radio"]'))input.checked=input.value===settings.theme;
    panel.querySelector('[data-qook-accent-controls]').disabled=active==='original';
    panel.querySelector('[data-custom-accent]').value=settings.accent;
    for(const button of panel.querySelectorAll('[data-accent]'))
      button.setAttribute('aria-pressed',String(button.dataset.accent===settings.accent));
  }
  function save(change){
    settings=normalize({...settings,...change});
    try{localStorage.setItem(storageKey,JSON.stringify(settings));}catch{}
    apply();
  }
  function mountPanel(){
    const native=document.getElementById('theme_switcher');
    const container=native?.closest('#style_switcher');
    if(!container||panel.nextElementSibling===native)return;
    const heading=[...container.querySelectorAll('h4')].find(el=>/^escolha seu tema$/i.test(el.textContent.trim()));
    if(heading)heading.hidden=true;
    native.before(panel);
    native.hidden=true;
  }
  panel.addEventListener('click',event=>{
    const color=event.target.closest('[data-accent]')?.dataset.accent;
    if(color)save({accent:color});
  });
  panel.addEventListener('change',event=>{
    if(event.target.matches('input[type="radio"]'))save({theme:event.target.value});
    if(event.target.matches('[data-custom-accent]'))save({accent:event.target.value});
  });
  system.addEventListener('change',()=>{if(settings.theme==='system')apply();});
  window.addEventListener('storage',event=>{
    if(event.key!==storageKey)return;
    settings=read(event.newValue);
    apply();
  });
  apply();
  mountPanel();
  new MutationObserver(mountPanel).observe(document.body,{childList:true,subtree:true});
}
