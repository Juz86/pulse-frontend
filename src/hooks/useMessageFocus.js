import React from 'react'
export default function useMessageFocus(){
 React.useLayoutEffect(()=>{
  let target, current, reset=()=>{}
  const capture=e=>{
   const row=e.target.closest?.('.msg-group')
   if(row&&!current)target=row.querySelector('.msg-bubble')
  }
  const motion=matchMedia('(prefers-reduced-motion: reduce)').matches?0:170
  function sync(){
   const menu=document.querySelector('.msg-ctx-menu')
   if(menu===current)return
   reset()
   current=menu
   if(!menu||!target?.isConnected)return
   const source=target, backdrop=document.querySelector('.msg-ctx-backdrop')
   if(!backdrop || !document.querySelector('.chat-main'))return
   const outgoing=source.closest('.out')!==null
   const shade=document.createElement('div')
   const focus=document.createElement('div')
   const bubble=source.cloneNode(true)
   bubble.querySelectorAll('button').forEach(b=>b.remove())
   bubble.querySelectorAll('[id]').forEach(n=>n.removeAttribute('id'))
   focus.className='message-focus-lift msg-group '+(outgoing?'out':'in')
   focus.setAttribute('aria-hidden','true')
   bubble.inert=true
   focus.append(bubble)
   shade.className='message-focus-dim'
   backdrop.append(shade,focus)
   menu.classList.add('message-focus-options')
   source.classList.add('message-focus-original')
   let offset=0
   function layout(){
    const r=source.getBoundingClientRect()
    const area=document.querySelector('.chat-main').getBoundingClientRect()
    const left=Math.max(0,area.left)+12,right=Math.min(area.right,window.innerWidth)-12
    const top=12,bottom=Math.min(window.innerHeight,area.bottom,window.visualViewport?.height||window.innerHeight)-12-parseFloat(getComputedStyle(shade).paddingBottom)
    const gap=12,space=bottom-top
    const clamp=(n,a,b)=>Math.max(a,Math.min(n,b))
    const width=Math.min(r.width,right-left)
    const x=clamp(r.left,left,right-width)
    const mw=menu.offsetWidth
    const side=outgoing?x-gap-mw>=left:x+width+gap+mw<=right
    focus.style.width=width+'px'
    const limit=side?space:Math.max(48,space-gap-Math.min(168,space*.52))
    focus.style.maxHeight=limit+'px'
    const h=focus.offsetHeight
    const maxMenu=side?space:space-gap-h
    menu.style.setProperty('--focus-height',maxMenu+'px')
    const mh=menu.offsetHeight
    const above=!side&&r.top-top>bottom-r.bottom&&r.bottom+gap+mh>bottom
    const y=clamp(r.top,above?top+mh+gap:top,bottom-h-(side||above?0:mh+gap))
    const mx=side?(outgoing?x-gap-mw:x+width+gap):clamp(outgoing?x+width-mw:x,left,right-mw)
    const my=side?clamp(y,top,bottom-mh):above?y-mh-gap:y+h+gap
    offset=r.top-y
    Object.assign(focus.style,{left:x+'px',top:y+'px'})
    menu.style.setProperty('--focus-x',mx+'px')
    menu.style.setProperty('--focus-y',my+'px')
   }
   layout()
   const fade=[{opacity:0},{opacity:1}]
   shade.animate(fade,motion)
   focus.animate([{transform:'translateY('+offset+'px) scale(.98)'},{transform:'none'}],{duration:motion,easing:'ease-out'})
   const ro=new ResizeObserver(layout)
   for(const el of [menu,source,document.querySelector('.chat-main')])ro.observe(el)
   window.visualViewport?.addEventListener('resize',layout)
   const dismiss=()=>backdrop.click()
   focus.addEventListener('click',dismiss)
   reset=()=>{
    reset=()=>{}
    ro.disconnect()
    window.visualViewport?.removeEventListener('resize',layout)
    focus.removeEventListener('click',dismiss)
    source.classList.remove('message-focus-original')
    menu.classList.remove('message-focus-options')
    if(motion&&source.isConnected&&!menu.isConnected){
     document.body.append(shade,focus)
     focus.style.pointerEvents='none'
     shade.animate(fade,{duration:motion,direction:'reverse'})
     focus.animate([{opacity:1},{opacity:0,transform:'translateY('+offset+'px)'}],{duration:motion,easing:'ease-in'})
     setTimeout(()=>{shade.remove();focus.remove()},motion)
    }else{shade.remove();focus.remove()}
   }
  }
  const events=['pointerdown','contextmenu','touchstart','focusin','click']
  events.forEach(e=>document.addEventListener(e,capture,true))
  const observer=new MutationObserver(sync)
  observer.observe(document.body,{subtree:true,childList:true})
  return ()=>{observer.disconnect();reset();events.forEach(e=>document.removeEventListener(e,capture,true))}
 },[])
}
