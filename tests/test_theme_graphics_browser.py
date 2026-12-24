"""Live diagrams and exported PNG paints must match the website's visual language."""
from browser_source import route_canonical_test_helpers
import json
import struct
from playwright.sync_api import sync_playwright
from test_graph_timeline_browser import ROOT, assert_width, base, launch

LABS=json.loads((ROOT/"data/labs.json").read_text())
PAINT_PROBE="""(() => {
  window.__diagramPaints = Object.create(null);
  const proto=CanvasRenderingContext2D.prototype;
  const rec=(ctx)=> {
    const id=ctx.canvas.closest(".labx")?.dataset.workshopId;
    return id && (window.__diagramPaints[id] ||= {colors:[],texts:[]});
  };
  for (const name of ["fillStyle","strokeStyle"]) {
    const d=Object.getOwnPropertyDescriptor(proto,name);
    Object.defineProperty(proto,name,{...d,set(v){
      const r=rec(this);
      if(r && typeof v==="string" && !r.colors.includes(v)) r.colors.push(v);
      d.set.call(this,v);
    }});
  }
  const original=proto.fillText;
  proto.fillText=function(text,...args){
    const r=rec(this); if(r && !r.texts.includes(String(text)) && r.texts.length<150) r.texts.push(String(text));
    return original.call(this,text,...args);
  };
})()"""
POSTER_PROBE="""(() => {
  const original=HTMLCanvasElement.prototype.toBlob;
  HTMLCanvasElement.prototype.toBlob=function(...args){
    if(this.width===1080 && this.height===1440){
      const c=this.getContext("2d"),rgb=(x,y)=>[...c.getImageData(x,y,1,1).data];
      const qr=c.getImageData(870,1230,90,110).data, colors=new Set();
      for(let i=0;i<qr.length;i+=4)colors.add([...qr.slice(i,i+3)].join(","));
      window.__posterPaints={top:rgb(5,5),paper:rgb(5,100),footer:rgb(70,1250),
        qr:[...colors],domains:[870,930,990,1050].map(y=>rgb(500,y))};
    }
    return original.apply(this,args);
  };
})()"""


def test_all_28_live_workshops_use_shared_palette_and_truthful_legends(base):
    with sync_playwright() as p:
        browser=launch(p)
        page=browser.new_page(viewport={"width":1460,"height":900},reduced_motion="reduce")
        route_canonical_test_helpers(page)
        page.add_init_script(PAINT_PROBE)
        errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
        for lang in ("zh","en"):
            page.goto(base+f"?view=essays&lang={lang}")
            picker=page.locator("#pa-lab-select")
            picker.wait_for()
            assert picker.locator("option").count()==28
            allowed=page.evaluate("""async()=>Object.values((await import('./__test_source__/share/visual-palette.mjs')).VISUAL_PALETTE)""")
            for lab in LABS:
                key=lab["id"]
                picker.select_option(key)
                widget=page.locator(f'.labx[data-workshop-id="{key}"]')
                canvas=widget.locator("canvas[data-lab-canvas]")
                canvas.wait_for()
                page.wait_for_function("(id)=>window.__diagramPaints[id]?.colors?.length>=3",arg=key)
                paints=page.evaluate("(id)=>window.__diagramPaints[id]",key)
                assert set(paints["colors"]).issubset(set(allowed)),(key,paints["colors"])
                assert "#ffffff" in paints["colors"] and "#111214" in paints["colors"]
                assert len(paints["texts"])>=2
                if key=="twelve_qi_cal":
                    assert {"#e8f3ee","#fbf6ea","#f3ecf3","#edf4fa","#c8281e"}.issubset(set(paints["colors"]))
                if key in ("erosion","rainbow"):
                    legend=" ".join(paints["texts"])
                    assert ("石青" if lang=="zh" else "Lapis") in legend
                    assert "Green:" not in legend and "绿：" not in legend
            assert_width(page)
        assert not errors,errors
        browser.close()


def assert_poster_paints(page,quiz=False):
    paint=page.evaluate("window.__posterPaints")
    assert paint["top"]==[200,40,30,255] and paint["paper"]==[255,255,255,255]
    assert {"24,78,119","255,255,255"}.issubset(set(paint["qr"]))
    # The QR must contain only original binary modules in the new colors.
    assert set(paint["qr"])=={"24,78,119","255,255,255"}
    if quiz:
        # Full marks in each domain: lapis, gold, celadon and plum.
        assert paint["domains"]==[[24,78,119,255],[145,97,14,255],[48,95,82,255],[104,74,103,255]]
    else:
        assert paint["footer"]==[24,78,119,255] # lapis rule


def test_museum_and_learning_share_exports_use_new_palette(base,tmp_path):
    with sync_playwright() as p:
        browser=launch(p)
        page=browser.new_page(viewport={"width":1460,"height":900},accept_downloads=True,reduced_motion="reduce")
        page.add_init_script(POSTER_PROBE)
        errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
        for lang,mode,filename in [("zh","experience","dream-pool-museum.png"),("en","learn","dream-pool-journey.png")]:
            page.goto(base+f"?view={mode}&lang={lang}")
            if mode=="experience":
                page.locator('[data-pa-action="museum-open"]').first.click()
                button=page.locator('[data-pa-action="museum-share"]')
            else:
                page.locator(".reading-story").wait_for()
                page.locator("#journal summary").click()
                button=page.locator('#journal [data-action="share"]')
            with page.expect_download() as pending:
                button.click()
            dest=tmp_path/filename
            assert pending.value.suggested_filename==filename
            pending.value.save_as(dest)
            raw=dest.read_bytes()
            assert raw[:8]==b'\x89PNG\r\n\x1a\n'
            assert struct.unpack(">II",raw[16:24])==(1080,1440)
            assert_poster_paints(page)
        assert not errors,errors
        browser.close()
