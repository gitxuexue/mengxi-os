"""Native read-only MCP server with 21 bounded tools; install the optional mcp extra."""
from .catalog import Catalog, bound
from .labs import compute_lab
from .song import SongPanorama
from .chronicles import ChronicleCatalog

def make_server():
    from mcp.server.fastmcp import FastMCP
    from mcp.types import ToolAnnotations
    mcp=FastMCP("DreamPool OS / 梦溪万象")
    c=Catalog()
    song=SongPanorama()
    chronicles=ChronicleCatalog()
    @mcp.tool()
    def search_entries(query: str, section: str="", category: str="", limit: int=12, language: str="") -> list[dict]:
        """Search original entries; optional zh/en searches accessible accounts (without section/category filters)."""
        if language:
            if section or category: raise ValueError("section/category filters are available for original-text search")
            return c.search_reading(query,language,limit)
        return c.search(query,section,category,limit)
    @mcp.tool()
    def get_entry(entry_id: str, language: str = "") -> dict:
        """Read an original entry, or a zh/en historical account with source and optional modernNote."""
        return c.reading(entry_id, language) if language else c.entry(entry_id)
    @mcp.tool()
    def list_entries(section: str="", category: str="", engine: str="", offset: int=0, limit: int=20) -> dict:
        """List a bounded slice of the chronological corpus."""
        return c.list_entries(section,category,engine,offset,limit)
    @mcp.tool()
    def list_galleries() -> dict:
        """List eight reading galleries and actual entry totals."""
        return {k:{**v,"count":c.data["stats"]["engines"][k]} for k,v in c.data["engines"].items()}
    @mcp.tool()
    def related_entries(entry_id:str) -> list[dict]:
        """Get up to six co-occurrence/category related entries, not causal relationships."""
        return c.related(entry_id)
    @mcp.tool()
    def list_trails() -> list[dict]:
        """List 24 subject routes and actual member counts."""
        return [{k:v for k,v in t.items() if k!="entries"}|{"count":len(t["entries"])} for t in c.trails.values()]
    @mcp.tool()
    def get_trail(trail_id:str,offset:int=0,limit:int=20) -> dict:
        """Return a bounded route membership and source summaries."""
        return c.trail(trail_id,offset,limit)
    @mcp.tool()
    def list_entities(query:str="",limit:int=20) -> list[dict]:
        """Search index names (people, places, concepts). Places are modern approximate points."""
        bound(limit)
        if len(query)>100:raise ValueError("query too long")
        return [{k:v for k,v in e.items() if k!="entries"}|{"count":len(e["entries"])} for e in c.entities.values() if query in e["name"] or any(query in a for a in e["aliases"])][:limit]
    @mcp.tool()
    def get_entity(entity_id:str,limit:int=20) -> dict:
        """Get one named index entity and bounded co-occurring source entries."""
        return c.entity(entity_id,limit)
    @mcp.tool()
    def list_labs() -> list[dict]:
        """List all 28 modern learning models with formulas, bounds and anchors."""
        return list(c.labs.values())
    @mcp.tool()
    def run_experiment(lab_id:str,params:dict[str,float]|None=None) -> dict:
        """Run a bounded modern learning calculation, not a historical reconstruction."""
        lab=c.labs[lab_id]
        return {"title":lab["title"],"formula":lab["formula"],"kind":lab["kind"],"result":compute_lab(lab,params),"entries":lab["entries"]}
    @mcp.tool()
    def corpus_stats() -> dict:
        """Return actual corpus/profile stats and data provenance."""
        return {"stats":c.data["stats"],"provenance":c.data["provenance"]}
    @mcp.tool()
    def get_song_museum_treasures(category:str|None=None,query:str|None=None,language:str="zh",limit:int=12)->dict:
        """Search public-domain Song objects by category (painting, ceramics, artifact) or name."""
        return song.museum(category,query,language,limit)
    @mcp.tool()
    def get_song_daily_hour(shichen_or_hour:str|int,language:str="zh")->dict:
        """Read themed urban life for a Chinese shichen, pinyin label or modern clock hour."""
        return song.daily_hour(shichen_or_hour,language)
    @mcp.tool()
    def get_song_atlas_and_timeline(place_or_year:str|int|None=None,layer:str|None=None,language:str="zh")->dict:
        """Read approximate historical regions, biographical route and the dual-track timeline."""
        return song.atlas_and_timeline(place_or_year,layer,language)
    @mcp.tool()
    def convert_twelve_qi_calendar(iso_date:str,language:str="zh")->dict:
        """Convert YYYY-MM-DD, or reverse qi:YYYY-MM-DD, in a mean solar-year teaching model (1901–2099)."""
        return song.calendar(iso_date,language)
    @mcp.tool()
    def get_song_ceramics(query:str|None=None,section:str|None=None,language:str="zh",limit:int=30)->dict:
        """Read up to 30 source-linked ceramic exhibition records. Search names/terms in either language; section accepts ID or exact title."""
        return song.ceramics(query,section,language,limit)
    @mcp.tool()
    def get_song_lifestyle(query:str|None=None,section:str|None=None,language:str="zh",limit:int=30)->dict:
        """Read up to 30 source-linked records about Song tea, arts and foods. Section accepts ID or exact title; bilingual search."""
        return song.lifestyle(query,section,language,limit)
    @mcp.tool()
    def get_song_governance(query:str|None=None,section:str|None=None,language:str="zh",limit:int=30)->dict:
        """Read up to 30 source-linked historical records on examinations, central offices and Shen Kuo's career. Bilingual search; section accepts ID/title."""
        return song.governance(query,section,language,limit)
    @mcp.tool(annotations=ToolAnnotations(readOnlyHint=True, destructiveHint=False, idempotentHint=True, openWorldHint=False))
    def list_chronicles(series: str = "", figure_id: str = "", language: str = "zh") -> list[dict]:
        """List original Chronicles editorial metadata and official reading URLs; no quotations or article body."""
        return chronicles.list_chronicles(series, figure_id, language)
    @mcp.tool(annotations=ToolAnnotations(readOnlyHint=True, destructiveHint=False, idempotentHint=True, openWorldHint=False))
    def get_chronicle_context(slug: str, language: str = "zh") -> dict:
        """Refer to one original essay, selected highlights (up to four), source IDs, and the official reading URL. No full text or redistribution license."""
        return chronicles.get_chronicle_context(slug, language)
    @mcp.resource("mengxi://chronicles/index")
    def chronicle_index()->dict:
        """Bilingual read-only directory of original Chronicles; excludes all quotes and manuscript text."""
        return chronicles.directory()
    @mcp.resource("mengxi://song/canon/{book_id}")
    def song_canon(book_id:str)->dict:
        """Read Song canon book by ID, with bilingual presentation."""
        return {"zh":song.canon(book_id,"zh"),"en":song.canon(book_id,"en")}
    @mcp.resource("mengxi://calendar/today")
    def song_today()->dict:
        """Current Beijing civil date, model twelve-qi date and current shichen, bilingually."""
        from datetime import datetime, timezone, timedelta
        now=datetime.now(timezone(timedelta(hours=8)))
        return {"zh":song.today("zh",now=now),"en":song.today("en",now=now)}
    @mcp.resource("mengxi://corpus/metadata")
    def metadata()->dict:return c.data["stats"]
    @mcp.resource("mengxi://corpus/provenance")
    def provenance()->dict:return c.data["provenance"]
    @mcp.resource("mengxi://galleries/index")
    def galleries()->dict:return c.data["engines"]
    @mcp.resource("mengxi://labs/index")
    def labs()->list[dict]:return list(c.labs.values())
    @mcp.prompt()
    def close_read(entry_id:str)->str:return f"Use get_entry for {entry_id}. Quote only the ancient source, distinguish author observations from inferences, and point to the volume. Note unresolved glyphs."
    @mcp.prompt()
    def study_trail(trail_id:str)->str:return f"Read get_trail for {trail_id}, then inspect entries. Construct a study route grounded in the returned source fragments."
    @mcp.prompt()
    def modern_model(lab_id:str)->str:return f"Inspect list_labs for {lab_id}; use run_experiment. Explain formula, bounds, units and idealization; do not claim a historical device has been reconstructed."
    @mcp.prompt()
    def compare_accounts(first:str,second:str)->str:return f"Read get_entry for {first} and {second}. Compare source wording with attribution, differentiate co-occurrence and established historical relation."
    return mcp

def main():
    try: server=make_server()
    except ImportError as exc: raise SystemExit("Install the optional MCP SDK: pip install 'mengxi-os[mcp]'") from exc
    server.run(transport="stdio")
if __name__=="__main__":main()
