"""Render stills from the same joints used in game. Run only after an art change."""
from pathlib import Path
import base64
import json
import os
import shutil

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / "assets/art"
ROLES = ("gem", "deep", "yan", "ye", "zhou")

# One canvas per pose. Advance the motion integrator on a fixed clock through
# the first gesture, before any random blinks, with no sound or network.
CLOCK = """
const opt={}, portrait=document.querySelector('div'), voice=new Audio
const art=ART_PAYLOAD,atlas=k=>art[k],screen='cover',game=null
let activeVoice=0,spoken='hello'
"""
DRAW = """
async k=>{
  await Promise.all([actorSheet(k).decode(),sleeveSheet(k).decode(),lidSheet(k).decode()])
  function frame(exp,sec,width){
    stopMotion()
    perform(k,exp)
    const s=liveStage
    cancelAnimationFrame(s.frame)
    s.canvas.width=s.canvas.height=width
    s.start=s.beat=s.last=0
    s.blink=6
    const frames=Math.max(1,Math.round(sec*26))
    for(let i=1;i<=frames;i++){
      animatePortrait(i*1000*sec/frames)
      cancelAnimationFrame(s.frame)
    }
    return s.canvas
  }
  const key=frame('hero',1.13,1254).toDataURL('image/webp',.945)
  const sheet=document.createElement('canvas'), w=512
  sheet.width=w*3
  sheet.height=w*2
  const ctx=sheet.getContext('2d')
  const poses={hero:1.32,think:1.64,wow:.49,grin:.58,pout:1.12,wink:.45}
  for(const [i,[exp,sec]] of Object.entries(poses).entries())
    ctx.drawImage(frame(exp,sec,w),i%3*w,Math.floor(i/3)*w)
  return {key,new:sheet.toDataURL('image/webp',.91)}
}
"""


def render(browser, role):
    images = {}
    for part in ("live", "arm", "lid"):
        src = (ART / f"{part}{role}.webp").read_bytes()
        images[part+role] = "data:image/webp;base64,"+base64.b64encode(src).decode("ascii")
    page = browser.new_page(offline=True)
    page.set_content("<!DOCTYPE html><div></div>")
    page.add_script_tag(content=CLOCK.replace("ART_PAYLOAD", json.dumps(images)))
    for name in ("motion", "portraits"):
        page.add_script_tag(path=str(ROOT / f"web/{name}.js"))
    for key, url in page.evaluate(DRAW, role).items():
        magic, data = url.split(",", 1)
        if magic != "data:image/webp;base64":
            raise ValueError("WebP encoder unavailable")
        (ART / f"{key}{role}.webp").write_bytes(base64.b64decode(data, validate=True))
    page.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        path = os.environ.get("STONESIDE_BROWSER") or shutil.which("chromium")
        browser = pw.chromium.launch(executable_path=path)
        for role in ROLES:
            render(browser, role)
        browser.close()
