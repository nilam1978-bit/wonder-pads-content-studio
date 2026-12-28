// Brand kit: home section + editor panel + placement generators
const { useState: bS, useRef: bR, useEffect: bE } = React;

const HANDLE_PLATFORMS = [
  { id: 'instagram', label: 'Instagram', icon: 'instagram', prefix: '@' },
  { id: 'tiktok',    label: 'TikTok',    icon: 'tiktok',    prefix: '@' },
  { id: 'facebook',  label: 'Facebook',  icon: 'facebook',  prefix: '@' },
  { id: 'youtube',   label: 'YouTube',   icon: 'youtube',   prefix: '@' },
  { id: 'twitter',   label: 'X / Twitter', icon: 'twitter', prefix: '@' },
  { id: 'website',   label: 'Website',   icon: 'website',   prefix: '' },
  { id: 'email',     label: 'Email',     icon: 'email',     prefix: '' },
  { id: 'phone',     label: 'Phone',     icon: 'phone',     prefix: '' },
];

const platformById = (id) => HANDLE_PLATFORMS.find(p => p.id === id) || HANDLE_PLATFORMS[0];

// -------------- PLACEMENT GENERATORS --------------
// Each returns an array of elements to add to the current canvas.
function placementElements(kind, canvas, brand, isCover = false) {
  const compactKinds={'header-bar':'header','footer-bar':'footer','handle-strip':'strip'};
  if(compactKinds[kind]) return brandBackgroundElements(compactKinds[kind],canvas,brand);
  const W = canvas.w, H = canvas.h;
  const primary = brand.colors?.[0] || '#F1CFEA';
  const accent  = brand.colors?.[2] || '#D98BC6';
  const ink     = '#2A1F2A';
  const cream   = '#FDFBFC';

  // Every helper below tags its output with `fromBrand: true` and a semantic `role` so
  // BrandArrangements can identify which elements on a canvas belong to the branding system,
  // and so downstream consumers (undo history, exports, mobile) can style them consistently.
  const logoEl = (x, y, w, h, opacity = 1) => newElement('image', {
    src: brand.logo, x, y, w, h, opacity, radius: 9999,
    fromBrand: true, role: 'logo',
  });
  const nameEl = (x, y, w, h, opts = {}) => newElement('text', {
    text: brand.shopName || 'Shop name',
    fontFamily: brand.fontHeading || 'DM Serif Display',
    fontSize: opts.fontSize || Math.round(W * 0.03),
    color: opts.color || ink,
    align: opts.align || 'left',
    x, y, w, h,
    fromBrand: true, role: 'shopName',
    ...opts.extra,
  });
  const tagEl = (x, y, w, h, opts = {}) => newElement('text', {
    text: brand.tagline || '',
    fontFamily: brand.fontBody || 'Instrument Sans',
    fontSize: opts.fontSize || Math.round(W * 0.015),
    color: opts.color || '#56454F',
    align: opts.align || 'left',
    letterSpacing: opts.letterSpacing || 2,
    x, y, w, h,
    fromBrand: true, role: 'tagline',
    ...opts.extra,
  });
  const barEl = (x, y, w, h, color) => newElement('rect', {
    x, y, w, h, fill: color, radius: 0,
    stroke: 'transparent', strokeWidth: 0,
    fromBrand: true, role: 'brandBar',
  });
  const handleTextEl = (x, y, w, h, text, opts = {}) => newElement('text', {
    text,
    fontFamily: brand.fontBody || 'Instrument Sans',
    fontSize: opts.fontSize || Math.round(W * 0.018),
    color: opts.color || ink,
    align: opts.align || 'center',
    letterSpacing: 1,
    x, y, w, h,
    fromBrand: true, role: 'handleText',
  });

  const logoSize = isCover && kind.startsWith('corner-') ? coverLogoSizeOn(canvas, brand) : Math.round(W * 0.14);
  const margin = Math.round(W * 0.04);

  if (kind === 'corner-tl') {
    return [logoEl(margin, margin, logoSize, logoSize)];
  }
  if (kind === 'corner-tr') {
    return [logoEl(W - margin - logoSize, margin, logoSize, logoSize)];
  }
  if (kind === 'corner-bl') {
    return [logoEl(margin, H - margin - logoSize, logoSize, logoSize)];
  }
  if (kind === 'corner-br') {
    return [logoEl(W - margin - logoSize, H - margin - logoSize, logoSize, logoSize)];
  }
  if (kind === 'watermark') {
    return [logoEl(W - margin - Math.round(logoSize * 0.7), H - margin - Math.round(logoSize * 0.7), Math.round(logoSize * 0.7), Math.round(logoSize * 0.7), 0.35)];
  }
  if (kind === 'centered') {
    const big = Math.round(Math.min(W, H) * 0.55);
    return [logoEl((W - big) / 2, (H - big) / 2, big, big)];
  }
  if (kind === 'header-bar') {
    const barH = Math.round(H * 0.11);
    const iconSize = Math.round(barH * 0.7);
    return [
      barEl(0, 0, W, barH, primary),
      logoEl(margin, (barH - iconSize) / 2, iconSize, iconSize),
      nameEl(margin + iconSize + 16, 0, W - (margin + iconSize + 16) - margin, barH, {
        fontSize: Math.round(barH * 0.42), color: ink,
        extra: { lineHeight: 1, align: 'left' },
      }),
    ];
  }
  if (kind === 'footer-bar') {
    const barH = Math.round(H * 0.09);
    const iconSize = Math.round(barH * 0.65);
    return [
      barEl(0, H - barH, W, barH, ink),
      logoEl(margin, H - barH + (barH - iconSize) / 2, iconSize, iconSize),
      nameEl(margin + iconSize + 14, H - barH, (W - margin - iconSize - 14) * 0.5, barH, {
        fontSize: Math.round(barH * 0.34), color: cream,
        extra: { lineHeight: 1, align: 'left' },
      }),
      tagEl(W * 0.55, H - barH, W * 0.42, barH, {
        fontSize: Math.round(barH * 0.22), color: 'rgba(253,251,252,0.7)', align: 'right',
        extra: { lineHeight: 1 },
      }),
    ];
  }
  if (kind === 'stacked-center') {
    const size = Math.round(W * 0.24);
    const cx = W / 2;
    const totalTop = H * 0.28;
    return [
      logoEl(cx - size / 2, totalTop, size, size),
      nameEl(0, totalTop + size + 20, W, Math.round(W * 0.07), {
        fontSize: Math.round(W * 0.055), color: ink, align: 'center',
        extra: { lineHeight: 1 },
      }),
      tagEl(0, totalTop + size + 20 + Math.round(W * 0.09), W, Math.round(W * 0.03), {
        fontSize: Math.round(W * 0.02), color: '#56454F', align: 'center', letterSpacing: 3,
        extra: { lineHeight: 1 },
      }),
    ];
  }
  if (kind === 'handle-strip') {
    const barH = Math.round(H * 0.07);
    const y = H - barH;
    const handles = brand.handles.slice(0, 4);
    const els = [barEl(0, y, W, barH, cream)];
    if (!handles.length) {
      els.push(handleTextEl(0, y, W, barH, brand.shopName || 'Add your handles', {
        color: ink, fontSize: Math.round(barH * 0.36),
      }));
      return els;
    }
    const step = W / handles.length;
    handles.forEach((h, i) => {
      const p = platformById(h.platform);
      const cxSlot = i * step + step / 2;
      const iconSize = Math.round(barH * 0.42);
      els.push(newElement('icon', {
        name: p.icon, color: ink, strokeWidth: 1.6,
        x: cxSlot - Math.round(W * 0.14) - iconSize - 10,
        y: y + (barH - iconSize) / 2,
        w: iconSize, h: iconSize,
        fromBrand: true, role: 'handleIcon',
      }));
      els.push(handleTextEl(cxSlot - Math.round(W * 0.14), y, Math.round(W * 0.28), barH, h.value, {
        fontSize: Math.round(barH * 0.3), color: ink, align: 'left',
      }));
    });
    return els;
  }
  return [];
}

const PLACEMENTS = [
  { id: 'corner-tl',     label: 'Corner · TL',   compactLabel: 'Top left',     preview: 'corner-tl' },
  { id: 'corner-tr',     label: 'Corner · TR',   compactLabel: 'Top right',    preview: 'corner-tr' },
  { id: 'corner-bl',     label: 'Corner · BL',   compactLabel: 'Bottom left',  preview: 'corner-bl' },
  { id: 'corner-br',     label: 'Corner · BR',   compactLabel: 'Bottom right', preview: 'corner-br' },
  { id: 'watermark',     label: 'Watermark',     preview: 'watermark' },
  { id: 'centered',      label: 'Centered',      preview: 'centered' },
  { id: 'header-bar',    label: 'Header bar',    preview: 'header-bar' },
  { id: 'footer-bar',    label: 'Footer bar',    preview: 'footer-bar' },
  { id: 'stacked-center',label: 'Stacked',       preview: 'stacked-center' },
  { id: 'handle-strip',  label: 'Handle strip',  preview: 'handle-strip' },
];

// Little mini preview of a placement (renders a stylized card)
function PlacementPreview({ id }) {
  const box = (style) => <div style={{ position: 'absolute', ...style }} />;
  const c = 'var(--pink-300)';   // logo color
  const b = 'var(--pink-200)';   // bar color
  const t = 'var(--ink-3)';      // text stripe
  const wrap = { position: 'relative', width: '100%', height: '100%', overflow: 'hidden' };

  if (id === 'corner-tl') return <div style={wrap}>{box({ left: '8%', top: '8%', width: 14, height: 14, borderRadius: '50%', background: c })}</div>;
  if (id === 'corner-tr') return <div style={wrap}>{box({ right: '8%', top: '8%', width: 14, height: 14, borderRadius: '50%', background: c })}</div>;
  if (id === 'corner-bl') return <div style={wrap}>{box({ left: '8%', bottom: '8%', width: 14, height: 14, borderRadius: '50%', background: c })}</div>;
  if (id === 'corner-br') return <div style={wrap}>{box({ right: '8%', bottom: '8%', width: 14, height: 14, borderRadius: '50%', background: c })}</div>;
  if (id === 'watermark') return <div style={wrap}>{box({ right: '10%', bottom: '10%', width: 12, height: 12, borderRadius: '50%', background: c, opacity: .4 })}</div>;
  if (id === 'centered') return <div style={wrap}>{box({ left: '50%', top: '50%', width: 26, height: 26, marginLeft: -13, marginTop: -13, borderRadius: '50%', background: c })}</div>;
  if (id === 'header-bar') return <div style={wrap}>{box({ left: 0, right: 0, top: 0, height: '20%', background: b })}{box({ left: '10%', top: '5%', width: 10, height: 10, borderRadius: '50%', background: c })}{box({ left: '30%', top: '8%', right: '10%', height: 3, background: t, borderRadius: 2 })}</div>;
  if (id === 'footer-bar') return <div style={wrap}>{box({ left: 0, right: 0, bottom: 0, height: '18%', background: 'var(--ink)' })}{box({ left: '10%', bottom: '4%', width: 10, height: 10, borderRadius: '50%', background: c })}{box({ left: '30%', bottom: '7%', right: '10%', height: 3, background: 'rgba(253,251,252,.7)', borderRadius: 2 })}</div>;
  if (id === 'stacked-center') return <div style={wrap}>{box({ left: '50%', top: '30%', width: 18, height: 18, marginLeft: -9, borderRadius: '50%', background: c })}{box({ left: '20%', right: '20%', top: '58%', height: 4, background: t, borderRadius: 2 })}{box({ left: '30%', right: '30%', top: '70%', height: 2, background: t, borderRadius: 2, opacity: .6 })}</div>;
  if (id === 'handle-strip') return <div style={wrap}>{box({ left: 0, right: 0, bottom: 0, height: '18%', background: 'var(--cream, #FDFBFC)', borderTop: '1px solid var(--line)' })}{[0, 1, 2, 3].map(i => (
    <React.Fragment key={i}>
      {box({ left: `${8 + i * 22}%`, bottom: '6%', width: 6, height: 6, background: c, borderRadius: 2 })}
      {box({ left: `${16 + i * 22}%`, bottom: '7.5%', width: 12, height: 3, background: t, borderRadius: 2 })}
    </React.Fragment>
  ))}</div>;
  return null;
}

function QuickBrandPlacement({ compact = false }) {
  const { state, dispatch } = useStore();
  const project = activeProject(state);
  const canvas = activeCanvas(state);
  const [allSlides, setAllSlides] = bS(false);
  const applyPlacement = placement => dispatch({
    type: 'apply-quick-brand', canvasId: canvas.id, allSlides, placement,
  });
  const canClear = project.canvases.some(slide => (allSlides || slide.id === canvas.id) &&
    slide.elements.some(element => element.quickBrandPlacement));

  return <section className={'quick-brand-placement' + (compact ? ' is-compact' : '')} aria-label="Brand placement">
    <div className="quick-brand-controls">
      {compact && <h3>1-Tap Brand</h3>}
      <SlideScopeChip allSlides={allSlides} onToggle={() => setAllSlides(value => !value)}
        disabled={project.canvases.length < 2} />
    </div>
    <div className="quick-brand-grid">
      {PLACEMENTS.map(placement => <button type="button" key={placement.id} onClick={() => applyPlacement(placement.id)}>
        {!compact && <div className="quick-brand-preview" style={{ aspectRatio: canvas.w + ' / ' + canvas.h }} aria-hidden="true">
          <PlacementPreview id={placement.preview} />
        </div>}
        <span>{(compact && placement.compactLabel) || placement.label}</span>
      </button>)}
      <button type="button" className="quick-brand-clear" onClick={() => applyPlacement(null)} disabled={!canClear}>
        Clear placement
      </button>
    </div>
  </section>;
}

function MobileBrandPlacement(){
  const {state,dispatch}=useStore();
  const canvas=activeCanvas(state),project=activeProject(state);
  const [offer,setOffer]=bS(null);
  const apply=(placement,othersOnly=false)=>{
    dispatch({type:'apply-quick-brand',canvasId:canvas.id,placement,allSlides:othersOnly,othersOnly});
    setOffer(!othersOnly&&project.canvases.length>1?{placement}:null);
  };
  const canClear=canvas.elements.some(el=>el.quickBrandPlacement);
  return <>
    <div className="brand-placement-rail" role="group" aria-label="One-tap placements">
      {PLACEMENTS.map(p=>{
        const label=p.compactLabel||p.label;
        const needsLogo=p.id.startsWith('corner-')||['centered','watermark'].includes(p.id);
        return <button key={p.id} type="button" aria-label={label} disabled={needsLogo&&!state.brand.logo}
          onClick={()=>apply(p.id)}>
          <div className="quick-brand-preview" aria-hidden="true" style={{aspectRatio:canvas.w+'/'+canvas.h}}>
            <PlacementPreview id={p.id}/>
          </div>
          <span>{label}</span>
        </button>;
      })}
      <button type="button" disabled={!canClear} onClick={()=>apply(null)} aria-label="Clear placement"><Icon name="trash" size={17}/>Clear</button>
    </div>
    {offer&&<div className="brand-offer">
      <span>{offer.placement?'Apply this placement':'Clear placement'} on all slides?</span>
      <button onClick={()=>apply(offer.placement,true)}>{offer.placement?'Apply to all':'Clear on all'}</button>
      <button onClick={()=>setOffer(null)}>Just this one</button>
    </div>}
  </>;
}

function MobileBrandTabs({onClose,onEditKit,addSingle,addHandle,applyColorToSelection}){
  const {state,dispatch}=useStore(),canvas=activeCanvas(state),brand=state.brand;
  const [tab,select]=bS('1-Tap'),[more,setMore]=bS('Colours');
  const handles=(brand.handles||[]).filter(h=>h.value?.trim());
  const website=handles.find(h=>h.platform==='website');
  const choices=(options,value,choose,label)=><div className="brand-rail" role="group" aria-label={label}>
    {options.map(option=><button key={option} type="button" aria-pressed={option===value}
      onClick={e=>{choose(option);e.currentTarget.scrollIntoView({inline:'nearest',block:'nearest'});}}>{option}</button>)}
  </div>;
  return <div className="brand-picker">
    <div className="brand-tab-row">
      {choices(['1-Tap','Individual','Handles','More'],tab,select,'Brand tools')}
      <button className="brand-finish" type="button" aria-label="Done adding branding" onClick={onClose}><Icon name="check" size={18}/></button>
    </div>
    {tab==='1-Tap'&&<MobileBrandPlacement/>}
    {tab==='Individual'&&<div className="brand-rail brand-items">
      {brand.logo&&<button onClick={()=>addSingle('logo')}><img src={brand.logo} alt="Logo"/></button>}
      {['shopName','tagline'].map(k=>brand[k]&&<button key={k} onClick={()=>addSingle(k)}>
        <small>{k==='shopName'?'Brand name':'Tagline'}</small>
        <span style={{fontFamily:k==='shopName'?brand.fontHeading:brand.fontBody}}>{brand[k]}</span>
      </button>)}
      {website&&<button onClick={()=>addHandle(website)}><small>Website</small><span>{website.value}</span></button>}
      {!brand.logo&&!brand.shopName&&!brand.tagline&&!website&&<button onClick={onEditKit}>Edit Brand Kit</button>}
    </div>}
    {tab==='Handles'&&<div className="brand-rail brand-items">
      {handles.map(h=><button key={h.id} onClick={()=>addHandle(h)}>
        <Icon name={platformById(h.platform).icon} size={16}/><span>{h.value}</span>
      </button>)}
      {!handles.length&&<button onClick={onEditKit}>Add handles in Brand Kit</button>}
    </div>}
    {tab==='More'&&<>
      {choices(['Colours','Fonts','Arrangements','Edit Brand Kit'],more,v=>v==='Edit Brand Kit'?onEditKit():setMore(v),'More brand tools')}
      {more==='Colours'&&<>
        {!state.selection.length&&<small>Select an element to apply a colour.</small>}
        <div className="brand-rail brand-swatches">{brand.colors.map((color,i)=>
          <button key={i} aria-label={'Apply '+color} disabled={!state.selection.length}
            style={{background:color}} onClick={()=>applyColorToSelection(color)}/>)}</div>
      </>}
      {more==='Fonts'&&<MobileSlideTextFonts/>}
      {more==='Arrangements'&&<div className="brand-saved"><BrandArrangements canvas={canvas} brand={brand} dispatch={dispatch}/></div>}
    </>}
  </div>;
}

// -------------- EDITOR: BrandPanel --------------
function BrandPanel({ onClose,onEditKit,showQuickPlacement = true, showHeading = true, compact = false } = {}) {
  const { state, dispatch } = useStore();
  const canvas = activeCanvas(state);
  const brand = state.brand;

  // "Add as element" buttons — every element created here is tagged fromBrand + role
  // so BrandArrangements can identify them (and only them) when saving an arrangement.
  const addSingle = (kind) => {
    if (!canvas) return;
    const w = canvas.w, h = canvas.h;
    let el;
    if (kind === 'logo') {
      const s = canvas.id === activeProject(state)?.canvases[0]?.id ? coverLogoSizeOn(canvas, brand) : Math.round(w * 0.2);
      el = newElement('image', {
        src: brand.logo, x: (w - s) / 2, y: (h - s) / 2, w: s, h: s,
        radius: 9999, fromBrand: true, role: 'logo',
      });
    } else if (kind === 'shopName') {
      el = newElement('text', {
        text: brand.shopName, fontFamily: brand.fontHeading, fontSize: Math.round(w * 0.06),
        x: (w - w * 0.8) / 2, y: h / 2 - Math.round(w * 0.04), w: w * 0.8, h: Math.round(w * 0.08),
        align: 'center', color: '#2A1F2A',
        fromBrand: true, role: 'shopName',
      });
    } else if (kind === 'tagline') {
      el = newElement('text', {
        text: brand.tagline, fontFamily: brand.fontBody, fontSize: Math.round(w * 0.022),
        x: (w - w * 0.8) / 2, y: h / 2 - Math.round(w * 0.015), w: w * 0.8, h: Math.round(w * 0.05),
        align: 'center', color: '#56454F', letterSpacing: 2,
        fromBrand: true, role: 'tagline',
      });
    }
    if (el) dispatch({ type: 'add-element', element: positionStudioBrand(el,canvas,brand,kind) });
  };

  const addHandle = (handle) => {
    if (!canvas) return;
    const w = canvas.w;
    if(kitProfile(canvas,brand).place?.[handle.id]){
      dispatch({type:'add-element',element:kitElement(handle.id,handle.value,canvas,brand)});
      return;
    }
    if(brand.brandPositions?.[handle.id]){
      const text=newElement('text',{text:handle.value,fromBrand:true,role:'handleText',fontFamily:brand.fontBody});
      const placed=positionStudioBrand(text,canvas,brand,handle.id);
      const side=placed.fontSize*1.25,gap=side*.2;
      const groupWidth=Math.min(w,placed.w+side+gap);
      const left=(w-groupWidth)*brand.brandPositions[handle.id].x;
      placed.x=left+side+gap;
      placed.w=groupWidth-side-gap;
      placed.align='left';
      placed.h=textLayout(placed).height;
      placed.y=Math.max(0,canvas.h-Math.max(side,placed.h))*brand.brandPositions[handle.id].y;
      const icon=newElement('icon',{name:platformById(handle.platform).icon,color:'#2A1F2A',
        x:left,y:placed.y,w:side,h:side,fromBrand:true,role:'handleIcon'});
      dispatch({type:'paste-canvas-elements',projectId:state.activeProjectId,canvasId:canvas.id,elements:[icon,placed]});
      return;
    }
    const platform = platformById(handle.platform);
    const iconSize = Math.round(w * 0.05);
    dispatch({ type: 'add-element', element: newElement('icon', {
      name: platform.icon, color: '#2A1F2A', strokeWidth: 1.6,
      x: (canvas.w - w * 0.4) / 2, y: canvas.h / 2 - iconSize / 2,
      w: iconSize, h: iconSize,
      fromBrand: true, role: 'handleIcon',
    })});
    dispatch({ type: 'add-element', element: newElement('text', {
      text: handle.value,
      fontFamily: state.brand.fontBody, fontSize: Math.round(w * 0.028),
      color: '#2A1F2A', letterSpacing: 1,
      x: (canvas.w - w * 0.4) / 2 + iconSize + 12,
      y: canvas.h / 2 - Math.round(w * 0.02),
      w: w * 0.35, h: Math.round(w * 0.05),
      align: 'left',
      fromBrand: true, role: 'handleText',
    })});
  };

  const applyColorToSelection = (color) => {
    state.selection.forEach(id => {
      const el = canvas.elements.find(e => e.id === id);
      if (!el) return;
      if (el.type === 'text') dispatch({ type: 'update-element', id, patch: { color } });
      else if (el.type === 'line' || el.type === 'arrow') dispatch({ type: 'update-element', id, patch: { stroke: color } });
      else dispatch({ type: 'update-element', id, patch: { fill: color } });
    });
  };

  if(compact)return <MobileBrandTabs onClose={onClose} onEditKit={onEditKit}
    addSingle={addSingle} addHandle={addHandle} applyColorToSelection={applyColorToSelection}/>;

  return (
    <>
      {showHeading && <PanelHeader title="Brand" subtitle="One-click apply your brand" />}

      {/* Brand summary card */}
      <div className="brand-summary">
        <div className="brand-summary-logo">
          {brand.logo && <img src={brand.logo} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />}
        </div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--ink)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{brand.shopName}</div>
          <div style={{ fontSize: 10, color: 'var(--ink-3)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{brand.tagline}</div>
        </div>
      </div>

      {showQuickPlacement && <>{!compact && <SectionLabel>1-Tap Brand</SectionLabel>}<QuickBrandPlacement compact={compact} /></>}

      <SectionLabel compact={compact}>Add individually</SectionLabel>
      <div className="brand-individual">
        <button className="btn btn-tonal" style={{ justifyContent: 'flex-start', fontSize: 12 }} onClick={() => addSingle('logo')}>
          <Icon name="images" size={12} /> Logo
        </button>
        <button className="btn btn-tonal" style={{ justifyContent: 'flex-start', fontSize: 12 }} onClick={() => addSingle('shopName')}>
          <Icon name="text" size={12} /> Shop name
        </button>
        <button className="btn btn-tonal" style={{ justifyContent: 'flex-start', fontSize: 12 }} onClick={() => addSingle('tagline')}>
          <Icon name="text" size={12} /> Tagline
        </button>
      </div>

      {brand.handles.length > 0 && (
        <>
          <SectionLabel compact={compact}>Social handles</SectionLabel>
          <div style={{ display: 'grid', gap: 6 }}>
            {brand.handles.map(h => {
              const p = platformById(h.platform);
              return (
                <button key={h.id} onClick={() => addHandle(h)}
                  className="btn btn-tonal"
                  style={{ justifyContent: 'flex-start', fontSize: 12, gap: 8, padding: '8px 12px' }}>
                  <Icon name={p.icon} size={14} />
                  <span style={{ color: 'var(--ink)', flex: 1, textAlign: 'left', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{h.value || p.label}</span>
                  <Icon name="plus" size={12} />
                </button>
              );
            })}
          </div>
        </>
      )}

      <SectionLabel compact={compact} action={state.selection.length ? <span style={{ fontSize: 10, color: 'var(--pink-500)' }}>tap to apply</span> : null}>Brand colors</SectionLabel>
      <div className="brand-color-grid">
        {brand.colors.map((c, i) => (
          <button key={i}
            onClick={() => applyColorToSelection(c)}
            title={state.selection.length ? 'Apply to selection' : 'Select an element first'}
            style={{
              background: c, borderRadius: 8,
              border: '1px solid var(--line)',
              cursor: state.selection.length ? 'pointer' : 'not-allowed',
              opacity: state.selection.length ? 1 : 0.85,
            }} />
        ))}
      </div>

      {/* Named branding arrangements — save the current arrangement of independent brand elements
          and apply it to other canvases. Applied elements stay independently editable. */}
      <BrandArrangements canvas={canvas} brand={brand} dispatch={dispatch} />

      <div style={{ marginTop: 14, padding: 10, background: 'var(--pink-50)', borderRadius: 10, fontSize: 11, color: 'var(--ink-3)', display: 'flex', gap: 8, alignItems: 'flex-start' }}>
        <Icon name="brand_kit" size={14} style={{ flexShrink: 0, marginTop: 1, color: 'var(--pink-500)' }} />
        <span>Edit your brand kit on the studio home page, logo, name, tagline, handles and colors flow through here.</span>
      </div>
    </>
  );
}

// Petal — save/apply named arrangements of brand elements.
// An "arrangement" is a snapshot of the elements currently on the canvas that came from the
// brand (logo, shopName, tagline, handles, socials). Applying it deep-clones the elements onto
// another canvas with fresh IDs so they remain independently editable and don't flatten.
function BrandArrangements({ canvas, brand, dispatch }) {
  const [name, setName] = bS('');
  const arrangements = brand.savedArrangements || [];

  // Only elements explicitly tagged fromBrand qualify. No fallback to "all elements" —
  // that risks capturing headlines, product images or unrelated decorations as branding.
  const brandingEls = canvas
    ? canvas.elements.filter(el => el.fromBrand === true)
    : [];
  const canSave = brandingEls.length > 0;

  const save = () => {
    if (!canSave) return;
    const cleaned = JSON.parse(JSON.stringify(brandingEls)).map(el => {
      // Drop live-only fields; keep geometry + type + content + fromBrand + role.
      const { id, ...rest } = el;
      return rest;
    });
    const entryName = (name || `Arrangement ${arrangements.length + 1}`).trim();
    dispatch({
      type: 'save-brand-arrangement',
      entry: { id: 'ba_' + Date.now(), name: entryName, elements: cleaned, savedAt: Date.now() },
    });
    setName('');
  };

  const apply = (arr) => {
    if (!canvas || !arr.elements?.length) return;
    // Deep clone with fresh IDs so applied elements remain independently editable.
    // Re-apply fromBrand + role so they stay identifiable for future arrangement captures.
    for (const template of arr.elements) {
      const cloned = JSON.parse(JSON.stringify(template));
      dispatch({
        type: 'add-element',
        element: newElement(cloned.type, {
          ...cloned,
          fromBrand: true,
          role: cloned.role || 'branding',
        }),
      });
    }
  };

  return (
    <>
      <SectionLabel action={
        arrangements.length ? <span style={{ fontSize: 10, color: 'var(--ink-3)' }}>{arrangements.length} saved</span> : null
      }>Save arrangement</SectionLabel>
      <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
        <input className="text-input"
          value={name} onChange={e => setName(e.target.value)}
          placeholder="Name this arrangement"
          style={{ flex: 1, fontSize: 12, padding: '8px 10px' }} />
        <button className="btn btn-primary" onClick={save}
          disabled={!canSave}
          title={canSave ? 'Save arrangement' : 'Add or select branding elements first'}
          style={{ padding: '8px 12px', fontSize: 12, opacity: canSave ? 1 : 0.5, cursor: canSave ? 'pointer' : 'not-allowed' }}>
          Save
        </button>
      </div>
      {canSave ? (
        <div style={{ fontSize: 10, color: 'var(--ink-3)', marginBottom: 10, lineHeight: 1.4 }}>
          Captures the {brandingEls.length} branding element{brandingEls.length === 1 ? '' : 's'} currently on this canvas
          (logo, shop name, handles, brand bars, etc). Applying later re-creates them as independently editable elements.
        </div>
      ) : (
        <div style={{
          fontSize: 11, color: 'var(--ink-2)', marginBottom: 10, lineHeight: 1.5,
          padding: 10, background: 'var(--pink-50)', borderRadius: 9,
          border: '1px dashed var(--line-2)',
        }}>
          <b>Add or select branding elements first.</b> Use the buttons above (logo, shop name,
          handles or a placement preset) to add branding to this canvas, arrangements only
          capture elements from the branding system.
        </div>
      )}
      {arrangements.length > 0 && (
        <div style={{ display: 'grid', gap: 6 }}>
          {arrangements.map(a => (
            <div key={a.id} style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '8px 10px', background: 'var(--pink-50)', borderRadius: 9,
            }}>
              <span style={{
                fontSize: 12, flex: 1, minWidth: 0,
                color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              }}>{a.name}</span>
              <span style={{ fontSize: 10, color: 'var(--ink-3)' }}>{a.elements?.length || 0} els</span>
              <button className="icon-btn compact" title="Apply arrangement" onClick={() => apply(a)}>
                <Icon name="plus" size={12} />
              </button>
              <button className="icon-btn compact" title="Remove arrangement"
                onClick={() => dispatch({ type: 'remove-brand-arrangement', id: a.id })}
                style={{ color: 'var(--ink-3)' }}>
                <Icon name="trash" size={12} />
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

// -------------- HOME: BrandKitSection + Modal --------------
function BrandKitSection({ onOpenEditor }) {
  const { state, dispatch } = useStore();
  const brand = state.brand;
  const [open, setOpen] = bS(false);

  return (
    <div className="wpr-brand-kit-section" style={{ padding: '10px 40px 30px', maxWidth: 1400, margin: '0 auto', width: '100%', boxSizing: 'border-box' }}>
      <button className="btn" style={{display:'flex',alignItems:'center',justifyContent:'center',gap:8,
        width:'100%',minHeight:46,marginBottom:14,background:'#78265f',color:'#fff',border:0,
        borderRadius:12,fontSize:16,fontWeight:700,whiteSpace:'nowrap'}} onClick={() => setOpen(true)}>
        <Icon name="brand_kit" size={19} /> Edit brand kit
      </button>

      <div style={{
        display: 'grid', gridTemplateColumns: 'minmax(220px, 300px) 1fr auto',
        gap: 14, alignItems: 'stretch',
      }}>
        {/* Logo card */}
        <div style={{
          background: 'var(--pink-50)', borderRadius: 14, padding: 20,
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12,
          textAlign: 'center',
        }}>
          <div style={{
            width: 120, height: 120, borderRadius: 20, background: 'white',
            boxShadow: 'var(--shadow-sm)', overflow: 'hidden',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            {brand.logo
              ? <img src={brand.logo} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
              : <Icon name="images" size={40} style={{ color: 'var(--ink-3)' }} />
            }
          </div>
          <div>
            <div style={{ fontFamily: brand.fontHeading || 'DM Serif Display', fontSize: 18, color: 'var(--ink)', lineHeight: 1.1 }}>{brand.shopName}</div>
            <div style={{ fontSize: 11, color: 'var(--ink-3)', marginTop: 4, fontFamily: brand.fontBody }}>{brand.tagline}</div>
          </div>
        </div>

        {/* Handles & Colors */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18, minWidth: 0 }}>
          <div>
            <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--ink-3)', textTransform: 'uppercase', letterSpacing: '.1em', marginBottom: 10 }}>
              Handles
            </div>
            {brand.handles.length > 0 ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {brand.handles.map(h => {
                  const p = platformById(h.platform);
                  return (
                    <div key={h.id} style={{
                      display: 'flex', alignItems: 'center', gap: 8,
                      padding: '6px 12px', background: 'var(--pink-50)',
                      borderRadius: 999, fontSize: 12, color: 'var(--ink)',
                    }}>
                      <Icon name={p.icon} size={13} style={{ color: 'var(--pink-500)' }} />
                      <span>{h.value || <span style={{ color: 'var(--ink-3)' }}>Add {p.label.toLowerCase()}</span>}</span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>No handles yet.</div>
            )}
          </div>

          <div>
            <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--ink-3)', textTransform: 'uppercase', letterSpacing: '.1em', marginBottom: 10 }}>
              Palette
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {brand.colors.map((c, i) => (
                <div key={i} title={c} style={{
                  width: 40, height: 40, borderRadius: 10,
                  background: c, border: '1px solid var(--line)',
                  boxShadow: 'inset 0 0 0 2px white',
                }} />
              ))}
            </div>
          </div>
        </div>

        {/* Right column: hint */}
        <div style={{
          display: 'flex', flexDirection: 'column', justifyContent: 'center',
          minWidth: 140, gap: 12,
        }}>
          <div style={{ fontSize: 11, color: 'var(--ink-3)', lineHeight: 1.5, maxWidth: 200 }}>
            When you open a design, use the <b style={{ color: 'var(--ink)' }}>Brand</b> tool in the sidebar to drop these onto your canvas in one click.
          </div>
        </div>
      </div>

      {open && <BrandKitModal onClose={() => setOpen(false)} />}
    </div>
  );
}

// Match the five sage swatches in the editor's Plum, pink & sage palette.
const KIT_SAGE=['#DDE5D5','#C4D1B7','#A8BA98','#839972','#60774F'];
function withKitColours(current,shades){
  const seen=new Set(current.map(c=>c.toUpperCase()));
  return [...current,...shades.filter(c=>!seen.has(c))];
}
const KIT_SECTIONS=['Brand identity','Typography','Placement','Colours','Handles','Voice'];
const KIT_KINDS=['Cover','Content','Closing'];
function KitRow({names,value,choose,label}){
  const ref=bR(null);
  React.useLayoutEffect(()=>{
    const node=ref.current,active=node.querySelector('[aria-pressed=true]');
    if(!active)return;
    const r=active.getBoundingClientRect(),b=node.getBoundingClientRect();
    if(r.left<b.left)node.scrollLeft+=r.left-b.left;
    else if(r.right>b.right)node.scrollLeft+=r.right-b.right;
  },[value]);
  return <div ref={ref} className="kit-row" role="group" aria-label={label}>{names.map(entry=>{
    const [key,name]=Array.isArray(entry)?entry:[entry,entry];
    return <button key={key} aria-pressed={key===value} onClick={()=>choose(key)}>{name}</button>;
  })}</div>;
}
function BrandKitModal({onClose}){
  const {state,dispatch:commit}=useStore();
  const [brand,setBrand]=bS(state.brand),fileRef=bR(null);
  const [section,select]=bS(()=>{try{const last=localStorage.getItem('kit-section');if(KIT_SECTIONS.includes(last))return last;}catch{}return 'Brand identity';});
  const [ratio,setRatio]=bS('4:5'),[kind,setKind]=bS('Content');
  const [loading,setLoading]=bS(false);
  const dispatch=action=>setBrand(current=>reducer({...state,brand:current},action).brand);
  const update=patch=>setBrand(current=>({...current,...patch}));
  const handleLogoUpload=e=>{
    const file=e.target.files?.[0];if(!file)return;
    setLoading(true);
    const reader=new FileReader();
    reader.onload=()=>update({logo:reader.result});
    reader.onloadend=()=>setLoading(false);
    reader.readAsDataURL(file);e.target.value='';
  };
  const save=()=>{
    const patch=Object.fromEntries(Object.entries(brand).filter(([key,value])=>value!==state.brand[key]));
    if(patch.fontImports)restoreKitFonts(brand);
    if(Object.keys(patch).length)commit({type:'update-brand',patch});
    onClose();
  };
  const close=()=>{if(brand===state.brand||confirm('Discard unsaved Brand Kit changes?'))onClose();};
  const [colourTab,setColourTab]=bS('Brand palette');
  const visual=section==='Typography'||section==='Placement';
  return <div className="modal-back" onClick={close}>
    <div className="modal kit-edit" role="dialog" aria-modal="true" aria-label="Edit Brand Kit" onClick={e=>e.stopPropagation()}>
      <style>{`
        .modal.kit-edit{width:min(100%,570px);max-width:100%;height:min(var(--studio-viewport-height,100dvh),920px);max-height:100dvh;box-sizing:border-box;display:flex;flex-direction:column;overflow:hidden;padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px);color:#432238;background:#fff}
        .kit-edit *{box-sizing:border-box}
        .kit-font-row{flex-wrap:wrap}
        .kit-edit .kit-format button{flex:1}
        .kit-font-list{order:10;flex:0 0 100%;min-width:0;background:#fff7fb;padding:5px;border-radius:10px}
        .kit-font-list small{display:block;padding:3px}
        .kit-font-list [role=alert]{color:#9c2044}
        .kit-font-list .kit-line button{padding-inline:6px}
        .kit-edit>header,.kit-line{display:flex;align-items:center;gap:6px}
        .kit-edit>header{padding:4px 12px;justify-content:space-between;border-bottom:1px solid #f1e2ec}
        .kit-edit h2{font:22px/1.1 'DM Serif Display',serif;margin:0}
        .kit-edit button,.kit-edit select,.kit-edit input:not([type=range]){border-radius:9px;border:1px solid #e7d5e0;background:#fff;color:#572342;font:600 12px 'Plus Jakarta Sans',sans-serif;min-height:35px;padding:5px 9px;min-width:0}
        .kit-edit button[aria-pressed=true],.kit-edit button.kit-save{background:#78265f;color:white;border-color:#78265f}
        .kit-edit button:disabled{opacity:.45}
        .kit-edit .kit-row{display:flex;gap:4px;overflow-x:auto;flex:none;scrollbar-width:none;padding:4px 0}
        .kit-edit>.kit-row{padding:6px 10px;border-bottom:1px solid #f3e7ef}
        .kit-row button{flex:none;white-space:nowrap}
        .kit-row button[aria-pressed=false]{background:#fcf8f7;border-color:transparent}
        .kit-content{min-height:0;overflow:auto;overscroll-behavior:contain;padding:12px}
        .kit-content input.text-input,.kit-content textarea{font-size:16px}
        .kit-content .color-remove{opacity:1!important;min-height:22px;padding:2px}.kit-edit .kit-line input[type=search]{width:60px}
        .kit-content.kit-visual{padding:0 10px 10px}
        .kit-visual .kit-row{flex:1;min-width:0}
        .kit-visual .kit-row button{flex:1 0 auto;padding-inline:7px}
        .kit-visual .kit-row button[aria-pressed=true]{background:#f7dfef;color:#742458;border-color:transparent}
        .kit-visual .kit-line{margin:4px 0;justify-content:space-between;font-size:12px}
        .kit-visual .kit-line select,.kit-visual input[type=range]{flex:1;min-width:0;accent-color:#78265f}
        .kit-visual .kit-line input[type=number]{width:58px;text-align:center;font-size:16px;padding:3px}
        .kit-visual .kit-line label{flex:none}
        .kit-visual .kit-placement .kit-line{margin:2px 0;gap:4px}
        .kit-placement label{display:flex;align-items:center;gap:4px;min-height:34px}
        .kit-placement>.kit-line:first-child{flex-wrap:wrap}.kit-placement .kit-align{min-width:204px}
        .kit-placement .kit-align{display:flex;gap:3px;flex:1}
        .kit-placement .kit-align button{flex:1;min-width:30px;padding:2px;font-size:17px}
        .kit-placement .kit-align button:nth-child(4){margin-left:5px}
        .kit-placement .kit-ranges{display:grid;grid-template-columns:repeat(auto-fit,minmax(148px,1fr));gap:0 10px}
        .kit-placement .kit-ranges input{margin:0;width:0;height:30px}
        .kit-placement .kit-ranges output{font-variant-numeric:tabular-nums}
        .kit-visual .kit-stage{position:relative;margin:6px auto 9px;background:#fff0f5;box-shadow:0 2px 10px #55204223;overflow:hidden;container-type:inline-size}
        .kit-visual .kit-stage button{position:absolute;min-height:0;min-width:0;padding:0;border:none;border-radius:0;background:none;white-space:pre-wrap;overflow-wrap:anywhere;user-select:none;-webkit-user-select:none}
        .kit-visual .kit-stage button[data-active=true]{outline:1.5px solid #9c256c;outline-offset:1px;z-index:3}
        .kit-visual .kit-stage button[data-active=true]:after{content:'';position:absolute;width:7px;height:7px;right:-4px;bottom:-4px;border-radius:50%;background:white;border:1px solid #98225e}
        .kit-visual .kit-stage button:disabled{opacity:1}
        .kit-visual .kit-stage img{pointer-events:none;object-fit:contain;width:100%;height:100%}
        .kit-visual .kit-stage [data-muted=true]{filter:grayscale(1);opacity:.38!important}
        .kit-visual .kit-line .kit-plain{border:0;color:#78265f}
        .kit-edit .kit-line .kit-stretch{flex:1}
      `}</style>
      <header><button aria-label="Back" onClick={close}><Icon name="arrow_left" size={18}/></button>
        <h2>Edit Brand Kit</h2><button className="kit-save" disabled={loading} onClick={save}>Save</button></header>
      <KitRow label="Brand Kit sections" names={KIT_SECTIONS} value={section} choose={name=>{select(name);try{localStorage.setItem('kit-section',name);}catch{}}}/>
      <div key={visual?'visual':section} className={'kit-content'+(visual?' kit-visual':'')}>
        {visual&&<KitCanvas {...{brand,update,kind,setKind,ratio,setRatio}} placement={section==='Placement'}/>}
{section==='Brand identity'&&<>
        {/* Logo */}
        <ModalSection label="Logo">
          <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
            <div style={{
              width: 96, height: 96, borderRadius: 16, background: 'var(--pink-50)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              overflow: 'hidden', border: '1px solid var(--line)',
            }}>
              {brand.logo
                ? <img src={brand.logo} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                : <Icon name="images" size={30} style={{ color: 'var(--ink-3)' }} />
              }
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <button className="btn btn-tonal" onClick={() => fileRef.current?.click()}>
                <Icon name="upload" size={14} /> Upload new logo
              </button>
              <input type="file" ref={fileRef} accept="image/*" style={{ display: 'none' }} onChange={handleLogoUpload} />
              {brand.logo && brand.logo !== 'assets/wpr-logo.png' && (
                <button className="btn btn-ghost" style={{ color: 'var(--pink-600)', fontSize: 12 }}
                  onClick={() => update({ logo: 'assets/wpr-logo.png' })}>
                  Reset to default
                </button>
              )}
            </div>
          </div>
        </ModalSection>
        {/* Text */}
        <ModalSection label="Shop name">
          <input className="text-input" value={brand.shopName}
            onChange={e => update({ shopName: e.target.value })}
            placeholder="Wonder Pads Reusables" />
        </ModalSection>

        <ModalSection label="Tagline">
          <input className="text-input" value={brand.tagline}
            onChange={e => update({ tagline: e.target.value })}
            placeholder="Your one stop shop for healthy menstruation" />
        </ModalSection>

        <ModalSection label="Shop name and handle fonts">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <div style={{ fontSize: 10, color: 'var(--ink-3)', marginBottom: 4 }}>Heading font</div>
              <select className="pk-select" style={{ width: '100%', fontSize: 13, padding: '10px 24px 10px 12px', fontFamily: brand.fontHeading }}
                value={brand.fontHeading} onChange={e => update({ fontHeading: e.target.value })}>
                {ALL_FONT_OPTIONS.map(f => <option key={f.family} value={f.family} style={{ fontFamily: f.family }}>{f.label}</option>)}
              </select>
            </div>
            <div>
              <div style={{ fontSize: 10, color: 'var(--ink-3)', marginBottom: 4 }}>Body font</div>
              <select className="pk-select" style={{ width: '100%', fontSize: 13, padding: '10px 24px 10px 12px', fontFamily: brand.fontBody }}
                value={brand.fontBody} onChange={e => update({ fontBody: e.target.value })}>
                {ALL_FONT_OPTIONS.map(f => <option key={f.family} value={f.family} style={{ fontFamily: f.family }}>{f.label}</option>)}
              </select>
            </div>
          </div>
        </ModalSection>
</>}
{section==='Handles'&&<>
        <ModalSection label="Social handles" action={
          <button className="btn btn-ghost" style={{ fontSize: 12 }}
            onClick={() => dispatch({ type: 'add-brand-handle', handle: { platform: 'instagram', value: '' } })}>
            <Icon name="plus" size={12} /> Add
          </button>
        }>
          <div style={{ display: 'grid', gap: 8 }}>
            {brand.handles.length === 0 && (
              <div style={{ fontSize: 12, color: 'var(--ink-3)', padding: 8 }}>No handles yet. Add one above.</div>
            )}
            {brand.handles.map(h => (
              <div key={h.id} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <select className="pk-select" style={{ minWidth: 130, padding: '8px 24px 8px 10px' }}
                  value={h.platform}
                  onChange={e => dispatch({ type: 'update-brand-handle', id: h.id, patch: { platform: e.target.value } })}>
                  {HANDLE_PLATFORMS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
                </select>
                <input className="text-input" value={h.value} style={{ flex: 1 }}
                  placeholder={platformById(h.platform).prefix + 'yourhandle'}
                  onChange={e => dispatch({ type: 'update-brand-handle', id: h.id, patch: { value: e.target.value } })} />
                <button className="icon-btn" onClick={() => dispatch({ type: 'remove-brand-handle', id: h.id })}>
                  <Icon name="trash" size={14} />
                </button>
              </div>
            ))}
          </div>
        </ModalSection>
</>}
{section==='Colours'&&<div className="kit-visual">
        <KitRow label="Colours" names={['Brand palette','Topic colours']} value={colourTab} choose={setColourTab}/>
        {colourTab==='Topic colours'?<KitTopics brand={brand} update={update}/>:<>
        <ModalSection label="Brand colours" action={
          <button className="btn btn-ghost" style={{ fontSize: 12 }}
            onClick={() => dispatch({ type: 'add-brand-color', color: '#F1CFEA' })}>
            <Icon name="plus" size={12} /> Add
          </button>
        }>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {brand.colors.map((c, i) => (
              <div key={i} style={{ position: 'relative' }}>
                <input type="color" value={c}
                  onChange={e => {
                    const next = [...brand.colors]; next[i] = e.target.value;
                    dispatch({ type: 'update-brand', patch: { colors: next } });
                  }}
                  style={{ width: 44, height: 44, borderRadius: 12 }} />
                <button
                  onClick={() => dispatch({ type: 'remove-brand-color', index: i })}
                  style={{
                    position: 'absolute', top: -6, right: -6,
                    width: 18, height: 18, borderRadius: '50%',
                    background: 'white', boxShadow: 'var(--shadow-sm)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: 'var(--pink-600)', border: '1px solid var(--line)',
                    opacity: 1,
                  }}
                  aria-label={'Remove '+c}
                  className="color-remove"
                >
                  <Icon name="x" size={10} />
                </button>
              </div>
            ))}
          </div>
        </ModalSection>
        <ModalSection label="Sage green" action={
          <button disabled={KIT_SAGE.every(c=>brand.colors.some(v=>v.toUpperCase()===c))}
            onClick={()=>setBrand(b=>({...b,colors:withKitColours(b.colors,KIT_SAGE)}))}>Add all</button>
        }>
          <div style={{display:'flex',gap:8}}>
            {KIT_SAGE.map(c=>{
              const added=brand.colors.some(v=>v.toUpperCase()===c);
              return <button key={c} title={c} aria-label={(added?'Already added ':'Add ')+c} disabled={added}
                style={{background:c,width:44,height:44,borderRadius:12,opacity:1,color:c==='#60774F'?'white':'#26351e'}}
                onClick={()=>setBrand(b=>({...b,colors:withKitColours(b.colors,[c])}))}>{added?'✓':''}</button>;
            })}
          </div>
        </ModalSection>
</>}</div>}
{section==='Voice'&&<>
        <ModalSection label="Voice examples" action={
          <button className="btn btn-ghost" style={{ fontSize: 12 }}
            onClick={() => dispatch({ type: 'add-voice-example', example: { text: '' } })}>
            <Icon name="plus" size={12} /> Add a post
          </button>
        }>
          <div style={{ fontSize: 12, color: 'var(--ink-3)', marginBottom: 12, lineHeight: 1.5 }}>
            Paste 2-5 real posts you've written and love. The AI will match this tone more strongly than any rule, cadence, quirks, sentence length, everything.
          </div>
          <div style={{ display: 'grid', gap: 10 }}>
            {(brand.voiceExamples || []).map((ex, idx) => (
              <div key={ex.id} style={{
                background: 'var(--pink-50)', borderRadius: 12, padding: 12,
                border: '1px solid var(--line)',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <input value={ex.note || ''}
                    onChange={e => dispatch({ type: 'update-voice-example', id: ex.id, patch: { note: e.target.value } })}
                    placeholder={`Example ${idx + 1} · optional label (e.g. "restock post")`}
                    style={{
                      flex: 1, background: 'transparent', border: 'none',
                      fontSize: 11, color: 'var(--ink-3)', fontFamily: 'inherit',
                      textTransform: 'uppercase', letterSpacing: '.08em', fontWeight: 600,
                      outline: 'none', padding: 0,
                    }} />
                  <button onClick={() => dispatch({ type: 'remove-voice-example', id: ex.id })}
                    className="icon-btn compact" title="Remove"
                    style={{ color: 'var(--ink-3)' }}>
                    <Icon name="x" size={12} />
                  </button>
                </div>
                <textarea
                  value={ex.text}
                  onChange={e => dispatch({ type: 'update-voice-example', id: ex.id, patch: { text: e.target.value } })}
                  placeholder="paste a real post here, caption, TikTok script, whatever you've actually written and love"
                  rows={4}
                  style={{
                    width: '100%', boxSizing: 'border-box', padding: 10,
                    background: 'white', border: '1px solid transparent',
                    borderRadius: 8, fontSize: 13, color: 'var(--ink)',
                    fontFamily: 'inherit', lineHeight: 1.5, resize: 'vertical', outline: 'none',
                  }}
                  onFocus={e => e.currentTarget.style.borderColor = 'var(--pink-300)'}
                  onBlur={e => e.currentTarget.style.borderColor = 'transparent'}
                />
              </div>
            ))}
            {(!brand.voiceExamples || brand.voiceExamples.length === 0) && (
              <div style={{
                textAlign: 'center', padding: '20px 16px',
                background: 'var(--pink-50)', borderRadius: 12,
                border: '1px dashed var(--line-2)',
                color: 'var(--ink-3)', fontSize: 13,
              }}>
                No examples yet. Click "Add a post", even one or two will noticeably improve the AI's voice.
              </div>
            )}
          </div>
        </ModalSection>
</>}
      </div>
    </div>
  </div>;
}
function ModalSection({ label, action, children }) {
  return (
    <div style={{ marginBottom: 20 }}>
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        marginBottom: 8, fontSize: 11, fontWeight: 600,
        color: 'var(--ink-3)', letterSpacing: '.08em', textTransform: 'uppercase',
      }}>
        <span>{label}</span>
        {action}
      </div>
      {children}
    </div>
  );
}

Object.assign(window, {
  BrandPanel, BrandKitSection, BrandKitModal,
  placementElements, PLACEMENTS, HANDLE_PLATFORMS, platformById,
});


function KitTopics({brand,update}){
  const topics=kitTopics(brand);
  const [id,select]=bS('');
  const current=topics.find(t=>t.id===id)||topics[0];
  const save=topicColours=>update({topicColours});
  const edit=patch=>save(topics.map(t=>t===current?{...t,...patch}:t));
  return <>
    <div className="kit-line" style={{overflowX:'auto',paddingBlock:8}}>
      {topics.map(t=><button key={t.id} onClick={()=>select(t.id)} aria-pressed={current===t}
        style={{flexShrink:0,background:t.bg,color:t.heading,border:current===t?'2px solid #78265f':'1px solid #ddd'}}>{t.name||'Untitled'}</button>)}
      <button style={{flexShrink:0}} onClick={()=>{const t={...kitTopics({})[1],name:'New topic',id:uid()};save([...topics,t]);select(t.id);}}>+ Topic</button>
    </div>
    {current&&<>
      <div className="kit-line">
        <input className="kit-stretch" aria-label="Topic name" value={current.name} onChange={e=>edit({name:e.target.value})}/>
        <button onClick={()=>{if(confirm('Remove this topic from your kit?'))save(topics.filter(t=>t!==current));}}>Remove</button>
      </div>
      <div style={{display:'flex',gap:12,alignItems:'center',marginBlock:12}}>
        <div style={{width:'45%',aspectRatio:'4/5',borderRadius:8,padding:12,overflowWrap:'anywhere',background:current.bg,color:current.body}}>
          <small style={{color:current.accent}}>{current.name}</small>
          <h3 style={{color:current.heading,fontFamily:brand.fontHeading}}>How many cloth pads do I need?</h3>
          Start with your routine
        </div>
        <div style={{flex:1}}>{['bg','heading','body','accent'].map(k=><label className="kit-line" key={k} style={{justifyContent:'space-between'}}>
          {k==='bg'?'Background':k[0].toUpperCase()+k.slice(1)}
          <input type="color" style={{width:42,height:38}} value={current[k]} onChange={e=>edit({[k]:e.target.value})}/>
        </label>)}</div>
      </div>
      <small>Cover and closing use the full colour. Content uses a lighter tint.</small>
    </>}
  </>;
}
// Font files belong to the kit draft. Only Save persists the imported families.
const kitFontLoads=new Map();
const kitDiscover=['Abril Fatface','Alegreya','Alice','Amatic SC','Anton','Archivo Black','Barlow','Bodoni Moda','Bree Serif','Cabin','Cardo','Comfortaa','Courgette','DM Sans','Dosis','EB Garamond','Figtree','Great Vibes','Indie Flower','Inter','Italiana','Lato','League Spartan','Lexend','Lobster','Manrope','Marcellus','Merriweather','Mulish','Outfit','Patrick Hand','Prata','Quicksand','Sacramento','Satisfy','Shadows Into Light','Sora','Spectral','Urbanist','Work Sans','Yeseva One'];
const kitValidFamily=name=>typeof name==='string'&&/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,89}$/.test(name);
function kitLoadFont({family,src}){
  if(!kitValidFamily(family))return Promise.reject(Error('Check the font name.'));
  const cached=kitFontLoads.get(family);
  if(cached){
    if(cached.src!==src)return Promise.reject(Error('That font name is already used.'));
    return cached.task;
  }
  const task=(async()=>{
    if(src){
      if(!/^data:font\/(ttf|otf);base64,[A-Za-z0-9+/]+=*$/.test(src))throw Error('Invalid font file.');
      const face=new FontFace(family,'url("'+src+'")');
      await face.load();
      document.fonts.add(face);
    }else{
      const link=document.createElement('link');
      link.rel='stylesheet';
      link.href='https://fonts.googleapis.com/css2?family='+encodeURIComponent(family).replace(/%20/g,'+')+'&display=swap';
      try{
        await new Promise((resolve,reject)=>{
          const timeout=setTimeout(reject,10000);
          link.onload=()=>{clearTimeout(timeout);resolve();};
          link.onerror=()=>{clearTimeout(timeout);reject();};
          document.head.append(link);
        });
        const loaded=await document.fonts.load('400 24px "'+family+'"');
        if(!loaded.length)throw Error();
      }catch(error){link.remove();throw Error('Check the Google Fonts family name and your connection.');}
    }
  })().catch(error=>{kitFontLoads.delete(family);throw error;});
  kitFontLoads.set(family,{src,task});
  return task;
}
let kitSavedFaces=new Map();
async function restoreKitFonts(brand,project){
  const imports=Array.isArray(brand?.fontImports)?[...brand.fontImports]:[];
  kitSavedFaces=new Map(imports.filter(Boolean).map(f=>[f.family,f]));
  if(project){
    const used=new Set(project.canvases.flatMap(c=>c.elements.map(e=>e.fontFamily)));
    imports.sort((a,b)=>Number(used.has(b.family))-Number(used.has(a.family)));
  }
  // Limit simultaneous file decoding and Google stylesheet requests on reopen.
  let cursor=0;
  async function worker(){
    while(cursor<imports.length){
      const font=imports[cursor++];
      try{await kitLoadFont(font);}catch{continue;}
      if(!ALL_FONT_OPTIONS.some(f=>f.family===font.family)){
        ALL_FONT_OPTIONS.push({family:font.family,label:font.family,kind:'display',kitAdded:true});
      }
    }
  }
  await Promise.all(Array.from({length:Math.min(3,imports.length)},worker));
}
window.restoreKitFonts=restoreKitFonts;
window.ensureDesignFonts=async canvas=>{
  const names=new Set(canvas.elements.filter(e=>!e.hidden&&e.type==='text').map(e=>e.fontFamily));
  for(const name of names){
    const font=kitSavedFaces.get(name);
    if(!font)continue;
    try{await kitLoadFont(font);}
    catch{throw Error('Could not load '+name+' for export. Check your connection and try again.');}
  }
};
function KitFontPicker({brand,update,family,select,label}){
  const [open,toggle]=bS(false),[google,browse]=bS(false),[query,search]=bS('');
  const [busy,wait]=bS(''),[error,warn]=bS('');
  const file=bR(null),live=bR(false),latest=bR(null);
  latest.current={brand,update,select};
  bE(()=>{live.current=true;return()=>{live.current=false;};},[]);
  const imports=brand.fontImports||[],stars=brand.fontStars||[],recent=brand.recentFonts||[];
  const library=[...new Set([...recent,...stars,...imports.map(f=>f.family),...ALL_FONT_OPTIONS.filter(f=>!f.kitAdded).map(f=>f.family)])];
  const q=query.trim().replace(/\s+/g,' ');
  const matches=name=>name.toLowerCase().includes(q.toLowerCase());
  const names=(google?kitDiscover:library).filter(matches);
  const exact=[...library,...kitDiscover].find(n=>n.toLowerCase()===q.toLowerCase());
  const list=bR(null);
  bE(()=>{
    if(!open||!google||!list.current||typeof IntersectionObserver==='undefined')return;
    const timers=new Map();
    const observer=new IntersectionObserver(entries=>{
      for(const {target,isIntersecting} of entries){
        clearTimeout(timers.get(target));
        timers.delete(target);
        const family=target.dataset.preview;
        if(!isIntersecting||library.includes(family))continue;
        // Don't fetch fonts that only flashed past during a swipe.
        timers.set(target,setTimeout(()=>{
          timers.delete(target);
          observer.unobserve(target);
          kitLoadFont({family}).catch(()=>{});
        },180));
      }
    },{root:list.current});
    list.current.querySelectorAll('[data-preview]').forEach(node=>observer.observe(node));
    return ()=>{observer.disconnect();timers.forEach(timer=>clearTimeout(timer));};
  },[open,google,q]);
  const choose=async(name,upload)=>{
    if(busy)return;
    wait(name);warn('');
    try{
      let entry=imports.find(f=>f.family===name);
      if(upload){
        if(library.some(n=>n.toLowerCase()===name.toLowerCase()))throw Error('That name is already in use. Rename the file first.');
        const src=await new Promise((resolve,reject)=>{
          const reader=new FileReader();
          reader.onerror=()=>reject(Error('Could not read this file.'));
          reader.onload=()=>resolve('data:font/'+upload.name.slice(-3).toLowerCase()+';base64,'+reader.result.split(',')[1]);
          reader.readAsDataURL(upload);
        });
        entry={family:name,src};
      }else if(!library.includes(name))entry={family:name};
      if(entry)await kitLoadFont(entry);
      else await document.fonts.load('400 24px "'+name+'"');
      if(!live.current)return;
      const next=latest.current;
      const patch={recentFonts:[name,...(next.brand.recentFonts||[]).filter(n=>n!==name)].slice(0,5)};
      if(entry&&!imports.some(f=>f.family===name))patch.fontImports=[...imports,entry];
      next.update(patch);next.select(name);toggle(false);search('');browse(false);
    }catch(e){warn(upload?'Could not load this font. Check the file and use a unique filename.':e.message);}
    finally{wait('');}
  };
  return <>
    <button type="button" aria-label={label} aria-expanded={open} style={{flex:1,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',textAlign:'left',fontFamily:family,fontSize:16}}
      onClick={()=>{toggle(!open);warn('');}}><span style={{float:'right'}}>⌄</span>{family||'Choose font'}</button>
    {open&&<div className="kit-font-list">
      <div className="kit-line">
        {[false,true].map(g=><button key={String(g)} aria-pressed={google===g} onClick={()=>{browse(g);search('');warn('');}}>{g?'Google Fonts':'My fonts'}</button>)}
        <button disabled={!!busy} onClick={()=>file.current.click()}>+ Upload</button>
        <input hidden type="file" ref={file} accept=".ttf,.otf" onChange={e=>{
          const item=e.target.files?.[0];e.target.value='';if(!item)return;
          if(!/\.(ttf|otf)$/i.test(item.name))return warn('Choose a TTF or OTF file.');
          const name=item.name.slice(0,-4).replace(/[^a-z0-9]+/ig,' ').trim().slice(0,80);
          choose(name||'Uploaded font',item);
        }}/>
      </div>
      <input type="search" aria-label="Search fonts" style={{width:'100%',fontSize:16}} placeholder={google?'Enter a Google Fonts family':'Search my fonts'} value={query} onChange={e=>{search(e.target.value);warn('');}}/>
      {busy&&<small role="status">Loading {busy}…</small>}
      {error&&<small role="alert">{error}</small>}
      <div ref={list} style={{maxHeight:'22dvh',overflowY:'auto',overscrollBehavior:'contain'}} key={String(google)+q}>
        {google&&q&&!exact&&kitValidFamily(q)&&<button disabled={!!busy} onClick={()=>choose(q)}>Try “{q}” on canvas</button>}
        {!google&&!names.length&&<button onClick={()=>browse(true)}>Search Google Fonts</button>}
        {names.map(name=><div className="kit-line" key={name}>
          <button data-preview={name} disabled={!!busy} style={{flex:1,fontFamily:name,fontSize:17,textAlign:'left',overflowWrap:'anywhere'}} onClick={()=>choose(name)}>
            {name}{!google&&recent.includes(name)&&<small style={{font:'11px sans-serif'}}> · Recent</small>}</button>
          {!google&&<button aria-label={'Favourite '+name} aria-pressed={stars.includes(name)}
            onClick={()=>update({fontStars:stars.includes(name)?stars.filter(n=>n!==name):[name,...stars]})}>{stars.includes(name)?'★':'☆'}</button>}
        </div>)}
      </div>
      {google&&<small>Tap to load and preview. For other families, enter the exact name.</small>}
    </div>}
  </>;
}

function KitCanvas({brand,update,placement,kind,setKind,ratio,setRatio}){
  const [selectedRole,setRole]=bS('body'),[item,selectItem]=bS('logo');
  const [zoom,setZoom]=bS(false),drag=bR(null);
  const [,w,h]=KIT_RATIOS.find(r=>r[0]===ratio);
  const [chosen,setChosen]=bS(null);
  const cover=kind==='Cover'?(chosen??brand.defaultCover??''):'';
  const layout=KIT_COVERS.find(t=>t.id===cover);
  const canvas={w,h,mobileLayoutId:cover,slideKind:kind==='Cover'?'hook':kind==='Closing'?'cta':'content'};
  const id=kitProfileKey(canvas),profiles=brand.slideProfiles||{},profile=kitProfile(canvas,brand);
  const items=kitItems(brand),active=items.find(i=>i[0]===item)||items[0];
  const role=selectedRole==='cta'&&kind!=='Closing'?'body':selectedRole;
  const key=placement?active?.[0]:role,group=placement?'place':'type';
  const defaults={
    eyebrow:['CLOTH PAD GUIDE',30],
    heading:[kind==='Closing'?'Ready to try cloth?':kind==='Content'?'Your washing routine':'How many cloth pads do I need?',kind==='Cover'?90:72],
    subheading:[kind==='Content'?'Start with your lifestyle':'Start with your routine',46],
    body:[kind==='Closing'?'Find a pad that fits your flow and your routine.':kind==='Content'?'How often do you do laundry? Count how many pads you use between washes.\n\nAllow a few extra for drying days.':'Think about how often you wash and how long your pads take to dry.',42],
    cta:['Explore your options',44]
  };
  const available=Object.keys(defaults).filter(r=>r!=='cta'||kind==='Closing');
  const typeFor=r=>({family:r==='heading'?'DM Serif Display':'Montserrat',size:defaults[r][1],align:'left',lineHeight:r==='body'?1.4:1.15,letterSpacing:r==='eyebrow'?4:0,fontWeight:['subheading','eyebrow'].includes(r)?700:400,...Object.fromEntries(Object.entries(brand.newTextDefaults?.[r]||{}).filter(([,v])=>v)),...(layout&&r==='heading'?{size:Math.round(124*(layout.headingScale||1)),family:layout.id==='statement'?'Montserrat':'DM Serif Display',fontWeight:layout.id==='statement'?800:400,align:layout.id==='large-text'?'center':'left'}:{}),...profile.type?.[r]});
  const visibleByDefault=k=>{
    const platform=brand.handles?.find(h=>h.id===k)?.platform;
    return k==='logo'?kind!=='Content':platform==='instagram'?kind!=='Cover':platform==='website'&&kind==='Closing';
  };
  const placeFor=k=>profile.place?.[k]||{...kitItemDefault(k,brand),visible:visibleByDefault(k)};
  const value=placement?placeFor(key):typeFor(key);
  const put=(entry,targets=[kind])=>{
    const next={...profiles};
    for(const name of targets){
      if(!placement&&key==='cta'&&name!=='Closing')continue;
      const bucket=ratio+'-'+name+(!placement&&cover&&name==='Cover'?'@'+cover:''),old=next[bucket]||{},fields={...old[group]};
      if(entry)fields[key]=entry;else delete fields[key];
      next[bucket]={...old,[group]:fields};
    }
    update({slideProfiles:next});
  };
  const change=patch=>put({...value,...patch});
  const [,redraw]=bS(0);
  React.useEffect(()=>{
    let live=true;
    if(value.family)fontChangePatch({fontWeight:value.fontWeight,italic:value.italic},value.family).then(()=>{if(live)redraw(n=>n+1);}).catch(()=>{});
    return ()=>{live=false;};
  },[placement,value.family,value.fontWeight,value.italic]);
  const scaled=w/1080;
  const sampleBrand={...brand,slideProfiles:{[id]:{place:Object.fromEntries(items.map(([k])=>[k,placeFor(k)]))}}};
  const placed=items.map(([k,label,v])=>[k,label,kitElement(k,v,canvas,sampleBrand)]);
  const el=placed.find(([k])=>k===active?.[0])?.[2];
  const wide=w>h, left=w*.07,width=w*.86;
  let y=h*.09;
  const roles=available.filter(r=>r===role||profile.type?.[r]?.position||(kind==='Closing'?['heading','cta','body']:kind==='Cover'?['heading','subheading','eyebrow']:['eyebrow','heading','subheading','body']).includes(r));
  const text=roles.map(r=>{
    const words=wide?{heading:kind==='Cover'?'How many pads?':defaults.heading[0],subheading:'Your routine',body:kind==='Closing'?'Find your fit.':'Allow time for drying.',cta:'Explore your options'}:{};
    const style=typeFor(r),e=kitText(newElement('text',{text:words[r]||defaults[r][0],x:left,y,w:r==='eyebrow'?width*.8:width}),style,scaled);
    const positioned=positionKitText(e,style,canvas);
    y=Math.max(y,positioned.y+e.h+h*.025);
    return [r,positioned];
  });
  const box=e=>({left:100*e.x/w+'%',top:100*e.y/h+'%',width:100*e.w/w+'%',height:100*e.h/h+'%',
    fontFamily:e.fontFamily,fontSize:(e.fontSize||28)*100/w+'cqw',fontWeight:e.fontWeight,fontStyle:e.italic?'italic':'normal',textDecoration:e.underline?'underline':'none',
    textAlign:e.align,lineHeight:e.lineHeight,letterSpacing:(e.letterSpacing||0)*100/w+'cqw',color:'#372431'});
  const slider=(label,field,min,max,step)=><label className="kit-line">{label}<input type="range" {...{min,max,step}} value={value[field]} onChange={e=>change({[field]:Number(e.target.value)})}/><output>{value[field]}</output></label>;
  if(placement&&!active)return <p role="status">Add a logo, name or tagline in Brand identity, or a link in Handles, to place it here.</p>;
  const picker=<KitFontPicker key={[id,cover,group,key].join(':')} brand={brand} update={update}
    family={placement?value.family||el.fontFamily:value.family} select={family=>change({family})}
    label={placement?'Brand font':'Font'}/>;
  const fontControls=(<div className="kit-line kit-format">
        <button aria-pressed={value.fontWeight>=600} onClick={()=>change({fontWeight:value.fontWeight>=600?400:700})}><b>B</b></button>
        <button aria-pressed={!!value.italic} onClick={()=>change({italic:!value.italic})}><i>I</i></button>
        <button aria-pressed={!!value.underline} onClick={()=>change({underline:!value.underline})}><u>U</u></button>
        {['left','center','right'].map(a=><button key={a} aria-label={'Align '+a} aria-pressed={(value.align||(placement?'center':'left'))===a} onClick={()=>change({align:a})}><Icon name={'align_'+a[0]} size={15}/></button>)}</div>);
  return <>
    <div className="kit-line"><KitRow names={KIT_KINDS} label="Slide type" value={kind} choose={setKind}/>
      <select style={{flex:'0 0 82px'}} aria-label="Aspect ratio" value={ratio} onChange={e=>setRatio(e.target.value)}>{KIT_RATIOS.map(([name])=><option key={name}>{name}</option>)}</select></div>
    {!placement&&kind==='Cover'&&<div className="kit-line" style={{overflowX:'auto',padding:3}}>
      {[{id:'',name:'Custom'},...KIT_COVERS].map(t=><button key={t.id} aria-pressed={cover===t.id} onClick={()=>setChosen(t.id)}
        style={{flexShrink:0,display:'flex',alignItems:'center',gap:4,fontFamily:t.id==='editorial'?'DM Serif Display':undefined,fontWeight:t.id==='statement'?800:500,fontSize:t.id==='large-text'?16:13}}>
        <span aria-hidden="true" style={{display:'inline-grid',alignContent:'center',width:25,height:31,
          background:t.id==='statement'?'#572342':t.id==='editorial'?'linear-gradient(#fff9fc 82%,#d489c3 82%)':'#f7dfef',
          color:t.id==='statement'?'white':'#572342',border:t.id==='framed'?'3px double #78265f':'none',
          fontSize:t.id==='large-text'?18:11}}>{t.id==='statement'?'AB':'Aa'}</span>
        {t.id===(brand.defaultCover||'')?'★ ':''}{t.name}</button>)}
    </div>}
    {!placement&&kind==='Cover'&&cover!==(brand.defaultCover||'')&&<button className="kit-plain" onClick={()=>update({defaultCover:cover})}>★ Make {layout?.name||'Custom'} default</button>}
    <div className="kit-stage"  style={{boxShadow:cover==='framed'?'inset 0 0 0 4px #78265f':undefined,background:cover==='editorial'?'linear-gradient(#fff9fc 87%,#d489c3 87%)':undefined,aspectRatio:w+'/'+h,width:zoom?'100%':'min(100%, '+(42*w/h)+'dvh)'}}>
      {text.map(([r,e])=><button key={r} aria-label={'Select '+STUDIO_TEXT_ROLES[r]} data-active={!placement&&r===role} data-muted={placement} disabled={placement} onPointerDown={ev=>{
        if(placement||!ev.isPrimary||ev.button!==0)return;
        setRole(r);
        ev.currentTarget.setPointerCapture(ev.pointerId);
        const rect=ev.currentTarget.parentElement.getBoundingClientRect();
        drag.current={role:r,id:ev.pointerId,x:ev.clientX,y:ev.clientY,left:e.x/w,top:e.y/h,rect};
      }}
      onPointerMove={ev=>{
        const d=drag.current;
        if(!d||d.role!==r||d.id!==ev.pointerId||key!==r||placement)return;
        const dx=ev.clientX-d.x,dy=ev.clientY-d.y;
        if(!d.moved&&Math.hypot(dx,dy)<3)return;
        d.moved=true;
        change({boxWidth:value.boxWidth??100*e.w/w,position:{
          x:clamp(d.left+dx/d.rect.width,0,Math.max(0,1-e.w/w)),
          y:clamp(d.top+dy/d.rect.height,0,Math.max(0,1-e.h/h))}});
      }}
      onLostPointerCapture={()=>{drag.current=null;}}
      style={{...box(e),touchAction:'none',cursor:'move',pointerEvents:placement?'none':'auto',color:r==='eyebrow'||r==='subheading'?'#822959':'#35232e'}} onClick={()=>setRole(r)}>{e.text}</button>)}
      {placed.map(([k,label,e])=>{
        const current=placement&&k===key;
        const visible=placeFor(k).visible;
        if(!visible)return null;
        return <button key={k} disabled={!placement} aria-label={'Select '+label} data-active={current} data-muted={!current}
          style={{...box(e),touchAction:placement?'none':'auto',zIndex:current?4:placement?2:0,pointerEvents:placement?'auto':'none'}}
          onClick={()=>selectItem(k)}
          onPointerDown={ev=>{
            selectItem(k);ev.currentTarget.setPointerCapture(ev.pointerId);
            const rect=ev.currentTarget.parentElement.getBoundingClientRect();
            drag.current={k,x:ev.clientX,y:ev.clientY,start:placeFor(k),dx:rect.width*(1-e.w/w),dy:rect.height*(1-e.h/h)};
          }}
          onPointerMove={ev=>{
            const d=drag.current;
            if(d?.k!==k||key!==k||!ev.currentTarget.hasPointerCapture(ev.pointerId))return;
            change({visible:true,x:clamp(d.start.x+(ev.clientX-d.x)/Math.max(1,d.dx),0,1),y:clamp(d.start.y+(ev.clientY-d.y)/Math.max(1,d.dy),0,1)});
          }} onLostPointerCapture={()=>{drag.current=null;}}>
          {k==='logo'?<img src={e.src} draggable={false} alt="Logo"/>:e.text}
        </button>;
      })}
    </div>
    {!placement&&y>h&&<small role="status">Text extends past the sample. Reduce size or spacing.</small>}
    <div className="kit-line"><KitRow label={placement?'Brand element':'Text style'} names={placement?items:available.map(r=>[r,STUDIO_TEXT_ROLES[r]])} value={key} choose={placement?selectItem:setRole}/>
      <button aria-label="Toggle larger preview" onClick={()=>setZoom(!zoom)}>{zoom?'−':'+'}</button></div>
    {placement?<div className="kit-placement">
      <div className="kit-line">
        <button style={{background:'#78265f',color:'white',flex:value.visible?'0 0 auto':1}}
          onClick={()=>change({visible:!value.visible})}>
          {value.visible?'Hide':'Show'} {active[1]}
        </button>
        {value.visible&&<div role="group" aria-label="Position on slide" className="kit-align">
          {['←','↔︎','→','↑','↕︎','↓'].map((symbol,i)=><button key={i} aria-label={['Left','Centre horizontally','Right','Top','Centre vertically','Bottom'][i]} onClick={()=>change({[i<3?'x':'y']:(i%3)/2})}>{symbol}</button>)}
        </div>}
      </div>
      {value.visible&&<>
      {key!=='logo'&&<>
        <div className="kit-line kit-font-row">{picker}</div>
        {fontControls}
      </>}
      <div className="kit-ranges">
        {slider('Size','size',key==='logo'?30:12,key==='logo'?420:104,1)}
        {key!=='logo'&&<label className="kit-line">Spacing<input aria-label="Letter spacing" type="range" min="-3" max="12" step=".5" value={value.letterSpacing??0} onChange={e=>change({letterSpacing:+e.target.value})}/><output>{value.letterSpacing??0}</output></label>}
      </div>
      </>}
    </div>:<>
      <div className="kit-line kit-font-row">{picker}
      <button aria-label="Smaller" onClick={()=>change({size:Math.max(8,value.size-1)})}>−</button>
      <input type="number" aria-label="Font size" min={8} max={300} value={value.size} onChange={e=>change({size:clamp(+e.target.value,1,300)})}/>
      <button aria-label="Larger" onClick={()=>change({size:Math.min(300,value.size+1)})}>+</button></div>
      {fontControls}
      <div className="kit-line"><small>Drag text to position</small>
        {value.position&&<button onClick={()=>{const {position,boxWidth,...rest}=value;put(rest);}}>Reset position</button>}</div>
      <label className="kit-line">Text width<input type="range" min="15" max="100"
        value={Math.round(value.boxWidth??100*width*(role==='eyebrow'?.8:1)/w)}
        onChange={ev=>change({boxWidth:Number(ev.target.value),position:value.position||{x:left/w,y:text.find(([r])=>r===role)[1].y/h}})}/></label>
      {slider('Line spacing','lineHeight',.8,2.4,.05)}
      {slider('Letter spacing','letterSpacing',-3,12,.5)}
    </>}
    {(!placement||value.visible)&&<div className="kit-line"><button className="kit-plain" onClick={()=>put(null)}>Reset item</button>
      {(placement||key!=='cta')&&<button onClick={()=>{if(confirm('Copy this item to the other slide types at this ratio?'))put(value,KIT_KINDS);}}>Copy to other slides</button>}</div>}
    <small>{placement?(value.visible?'Drag to position':active[1]+' hidden on '+kind):'New posts'} · {w} × {h}{!placement&&' · Sample wording only'}</small>
  </>;
}
