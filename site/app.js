const buttons=document.querySelectorAll('button[data-src]')
const zoom=document.querySelector('#zoom')
for(const button of buttons)button.onclick=()=>{
  for(const item of buttons)item.setAttribute('aria-pressed',String(item===button))
  zoom.href=zoom.firstElementChild.src=button.dataset.src
  zoom.firstElementChild.alt=button.textContent+'预览'
}
