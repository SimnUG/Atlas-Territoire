'use strict';
window.AtlasFocusCommune = (() => {
  const make = (tag, text, cls) => {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  let mounted;
  function show(root, study, openTab) {
    const code = study.loc?.code_insee;
    if (!code) {
      root.append(make('p', 'Identification de la commune en cours…'));
      return true;
    }
    const address = study.loc.adresse || '';
    if (mounted?.code === code && mounted.address === address) {
      root.append(mounted.node);
      return true;
    }
    mounted?.observer?.disconnect();
    const node = make('section', null, 'fc-report');
    root.append(node);
    mounted = {code, address, node};
    const params = new URLSearchParams({code_insee: code});
    async function load() {
      const status = make('p', 'Chargement du Focus commune…');
      status.setAttribute('role', 'status');
      node.replaceChildren(window.AtlasOssature?.('Chargement du Focus commune…') || status);
      try {
        const response = await (window.atlasFetch || fetch)('/api/focus-commune?' + params);
        if (!response.ok) throw new Error(response.status === 404 ?
          'Cette commune est absente du millésime disponible.' : 'Le Focus commune est temporairement indisponible.');
        const data = await response.json();
        if (data.code !== code) throw new Error('La commune reçue ne correspond pas à cette étude.');
        render(data);
      } catch (error) {
        const retry = make('button', 'Réessayer', 'fc-action');
        retry.type = 'button'; retry.onclick = load;
        status.textContent = error.message || 'Chargement impossible.';
        node.replaceChildren(status, retry);
      }
    }
    function render(data) {
      const head = make('header', null, 'fc-head');
      const place = make('div');
      place.append(make('p','COMMUNE · INSEE ' + data.code,'fc-kicker'), make('h2',data.name));
      place.append(make('p','Focus commune' + (data.epci ? ' · ' + data.epci : '')));
      const pdf = make('a','Exporter le Focus en PDF','fc-action');
      const pdfParams = new URLSearchParams(params);
      if (address) pdfParams.set('adresse',address);
      pdf.href = '/api/focus-commune/pdf?' + pdfParams;
      pdf.download = 'Atlas-Focus-commune-' + code + '.pdf';
      const actions=make('div',null,'fc-export');
      const feedback=make('span');feedback.setAttribute('role','status');
      let downloading=false;
      pdf.onclick=async event=>{
        if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
        event.preventDefault();
        if(downloading)return;
        downloading=true;pdf.setAttribute('aria-busy','true');feedback.textContent='Préparation du PDF…';
        try{
          const response=await fetch(pdf.href);
          if(!response.ok||!response.headers.get('Content-Type')?.includes('application/pdf'))throw new Error();
          const url=URL.createObjectURL(await response.blob());
          const file=make('a');file.href=url;file.download=pdf.download;
          document.body.append(file);file.click();file.remove();
          setTimeout(()=>URL.revokeObjectURL(url),30000);feedback.textContent='';
        }catch{
          feedback.textContent='Téléchargement impossible. Cliquez à nouveau pour réessayer.';
        }finally{downloading=false;pdf.removeAttribute('aria-busy');}
      };
      actions.append(pdf,feedback);
      head.append(place,actions);
      const nav=make('nav',null,'fc-tabs'), flow=make('div',null,'fc-flow');
      nav.setAttribute('aria-label','Rubriques du Focus commune');
      const items=data.boards.map((board,index)=>{
        const section=make('section',null,'fc-view'), title=make('h3',board.title);
        section.id='atlas-focus-'+data.code+'-'+(index+1);
        title.prepend(make('span',String(index+1).padStart(2,'0'),'fc-number'));
        section.setAttribute('aria-labelledby',section.id+'-titre');
        title.id=section.id+'-titre';
        const chart=make('div',null,'fc-drawing');
        section.append(title,make('p',board.intro,'fc-intro'),chart);
        const related=make('div',null,'fc-related');
        for(const [id,name] of data.sections[index].links){
          const button=make('button',name+' →');button.type='button';button.onclick=()=>openTab(id);related.append(button);
        }
        section.append(related);
        flow.append(section);
        const link=make('a',board.title);link.href='#'+section.id;
        link.onclick=event=>{
          if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
          event.preventDefault();
          section.scrollIntoView({block:'start'});title.tabIndex=-1;title.focus({preventScroll:true});
        };
        nav.append(link);return {board,chart};
      });
      const foot=make('footer',null,'fc-foot');foot.append(make('h3','Sources et millésimes'));
      for(const [name,url] of data.sourceLinks){
        const source=make('a',name);source.href=url;source.target='_blank';source.rel='noopener noreferrer';foot.append(source);
      }
      foot.append(make('p','Licence Ouverte 2.0. Un tiret indique une valeur non diffusée ou un calcul sans dénominateur.'));
      node.replaceChildren(head,nav,flow,foot);
      let lastWidth=0;
      function paint(){
        const width=Math.floor(items[0].chart.getBoundingClientRect().width);
        if(width<1||width===lastWidth)return;
        lastWidth=width;
        for(const {board,chart} of items){
          const {svg}=window.AtlasFocusPlanches.board(board,Math.min(width,1150));
          const vector=new DOMParser().parseFromString(svg,'image/svg+xml').documentElement;
          chart.replaceChildren(document.importNode(vector,true));
        }
      }
      paint();
      if(mounted?.node===node){
        mounted.observer=new ResizeObserver(paint);mounted.observer.observe(items[0].chart);
      }
    }
    load();
    return true;
  }
  return {show};
})();
