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
  const accents=[
    ['blue','Azul','#255fa4','#91bcf4'],
    ['teal','Petr�leo','#176859','#7acdb5'],
    ['violet','Violeta','#6749a5','#bea8f0'],
    ['terracotta','Terracota','#954726','#f0ac88'],
    ['rose','Framboesa','#943c65','#eaa0c2'],
    ['amber','�mbar','#795417','#e5bf70']
  ];
  const legacyAccents=[
    ['#1768b7','#9ec5ed'],['#087d67','#9bd2bc'],['#7450bd','#c5b2ec'],
    ['#b55230','#efbc9f'],['#b23765','#e9b4ca'],['#ebce89']
  ];
  const system=matchMedia('(prefers-color-scheme: dark)');
  const normalize=value=>({
    theme:themes.some(([key])=>key===value?.theme)?value.theme:'light',
    accent:accents.find(([key],i)=>key===value?.accent||legacyAccents[i].includes(value?.accent))?.[0]??accents[0][0]
  });
  const read=value=>{try{return normalize(JSON.parse(value));}catch{return normalize(null);}};
  let settings=normalize(null);
  try{settings=read(localStorage.getItem(storageKey));}catch{}
  const panel=document.createElement('section');
  panel.className='qook-theme-panel';
  panel.setAttribute('aria-labelledby','qook-theme-title');
  panel.innerHTML='<h4 id="qook-theme-title">Temas Qook</h4><fieldset><legend>Apar�ncia</legend><div class="qook-theme-options">'+
    themes.map(([key,label,canvas,surface])=>'<label><input type="radio" name="qook-appearance" value="'+key+
      '"><span><i aria-hidden="true" style="--sample-canvas:'+canvas+';--sample-surface:'+surface+
      '"></i>'+label+'</span></label>').join('')+
    '</div></fieldset><fieldset data-qook-accent-controls><legend>Cor de destaque</legend><div class="qook-theme-colors">'+
    accents.map(([key,label,light,dark])=>'<button type="button" data-accent="'+key+'" aria-label="'+
      label+'" title="'+label+'" style="--swatch-light:'+light+';--swatch-dark:'+dark+'"></button>').join('')+'</div></fieldset>';

  function apply(){
    const active=settings.theme==='system'?(system.matches?'dark':'light'):settings.theme;
    const dark=active==='dark'||active==='black';
    const [, , lightAccent,darkAccent]=accents.find(([key])=>key===settings.accent);
    if(active==='original'){
      root.style.removeProperty('--qook-appearance-accent');
      root.style.removeProperty('--qook-appearance-on-accent');
    }else{
      root.style.setProperty('--qook-appearance-accent',dark?darkAccent:lightAccent);
      root.style.setProperty('--qook-appearance-on-accent',dark?'#111821':'#fff');
    }
    root.dataset.qookAppearance=active;
    if(active==='original')window[Symbol.for('qook.theme.v1')]?.();
    for(const input of panel.querySelectorAll('input[type="radio"]'))input.checked=input.value===settings.theme;
    panel.querySelector('[data-qook-accent-controls]').disabled=active==='original';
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
