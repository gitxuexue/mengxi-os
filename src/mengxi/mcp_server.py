"""Native read-only MCP server with 12 bounded tools; install the optional mcp extra."""
from .catalog import Catalog, bound
from .labs import compute_lab

def make_server():
    from mcp.server.fastmcp import FastMCP
    mcp=FastMCP("DreamPool OS / 梦溪万象")
    c=Catalog()
    @mcp.tool()
    def search_entries(query: str, section: str="", category: str="", limit: int=12, language: str="") -> list[dict]:
        """Search original entries; optional zh/en searches accessible accounts (without section/category filters)."""
        if language:
            if section or category: raise ValueError("section/category filters are available for original-text search")
            return c.search_reading(query,language,limit)
        return c.search(query,section,category,limit)
    @mcp.tool()
    def get_entry(entry_id: str, language: str = "") -> dict:
        """Read one original entry; optional zh/en requests an accessible account with source."""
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
        """List all 24 modern learning models with formulas, bounds and anchors."""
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
