'use strict';
window.AtlasFocusCommune = (() => {
  const make = (tag, text, cls) => {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  function graph(chart) {
    const figure=make('figure',null,'fc-chart');
    const cap=make('figcaption',chart.title);figure.append(cap);
    const svg=(tag,attrs,txt)=>{
      const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
      for(const [key,value] of Object.entries(attrs))el.setAttribute(key,value);
      if(txt!=null)el.textContent=txt;
      return el;
    };
    const plot=svg('svg',{viewBox:'0 0 540 122',role:'img','aria-label':chart.title});
    const x=y=>39+482*(y-2012)/11, y=v=>90-76*(v-chart.min)/(chart.max-chart.min);
    for(const tick of [chart.min,100,chart.max]){
      plot.append(svg('line',{x1:39,x2:521,y1:y(tick),y2:y(tick),stroke:'#dedee3'}),
        svg('text',{x:32,y:y(tick)+3,'text-anchor':'end'},tick));
    }
    const key=make('div',null,'fc-legend');
    for(const series of chart.series){
      const other=series.name==='EPCI',color=other?'#426a83':'#81354f';
      const attrs={points:series.values.map((v,i)=>x(chart.years[i])+','+y(v)).join(' '),fill:'none',stroke:color,'stroke-width':2.5};
      if(other)attrs['stroke-dasharray']='6 4';
      plot.append(svg('polyline',attrs));
      series.values.forEach((v,i)=>plot.append(svg('circle',{cx:x(chart.years[i]),cy:y(v),r:3,fill:color})));
      key.append(make('span',series.name,other?'epci':'city'));
    }
    for(const year of chart.years)plot.append(svg('text',{x:x(year),y:111,'text-anchor':'middle'},year));
    figure.append(key,plot);return figure;
  }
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
    const node = make('section', null, 'fc-report');
    root.append(node);
    mounted = {code, address, node};
    const params = new URLSearchParams({code_insee: code});
    async function load() {
      const status = make('p', 'Chargement du Focus commune…');
      status.setAttribute('role', 'status');
      node.replaceChildren(status);
      try {
        const response = await fetch('/api/focus-commune?' + params);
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
      place.append(make('p',data.epci ? 'Intercommunalité de comparaison · ' + data.epci : 'Comparaison intercommunale indisponible'));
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
      const nav = make('nav',null,'fc-tabs'), view = make('article',null,'fc-view');
      nav.setAttribute('aria-label','Rubriques du Focus commune');
      const buttons = data.sections.map((section,index) => {
        const button = make('button',section.title); button.type = 'button';
        button.onclick = () => select(index); nav.append(button); return button;
      });
      function select(index) {
        const section = data.sections[index];
        buttons.forEach((b,i) => b.setAttribute('aria-pressed',String(i===index)));
        const heading = make('h3',section.title);
        view.replaceChildren(heading);
        if (section.cards.length) {
          const cards = make('div',null,'fc-kpis');
          for (const card of section.cards) {
            const item = make('div',null,'fc-kpi');
            item.append(make('span',card.label),make('strong',card.value),make('small',card.period));
            cards.append(item);
          }
          view.append(cards);
        }
        if(section.chart)view.append(graph(section.chart));
        for (const group of section.tables) {
          const block = make('section',null,'fc-group'), title = make('h4',group.title);
          const wrap = make('div',null,'fc-table-wrap'), table = make('table');
          table.setAttribute('aria-label',group.title);
          const headRow = table.createTHead().insertRow();
          for (const name of group.columns) {const th = make('th',name); th.scope='col'; headRow.append(th);}
          const body = table.createTBody();
          for (const row of group.rows) {
            const tr = body.insertRow(), label = make('th',row[0]); label.scope='row'; tr.append(label);
            for (const value of row.slice(1)) tr.append(make('td',value));
          }
          wrap.append(table);block.append(title,wrap);view.append(block);
        }
        const foot = make('div',null,'fc-foot');
        foot.append(make('p',section.note));
        const source = make('a',section.source);
        source.href=data.sourceUrl; source.target='_blank';source.rel='noopener noreferrer';
        foot.append(source);
        const links = make('div',null,'fc-links');
        for (const [tab,label] of section.links) {
          const button=make('button',label+' →');button.type='button';button.onclick=()=>openTab(tab);links.append(button);
        }
        foot.append(links);view.append(foot);
      }
      node.replaceChildren(head,nav,view);select(0);
    }
    load();
    return true;
  }
  return {show};
})();
