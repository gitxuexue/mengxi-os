"""Real subprocess MCP protocol tests for the complete server."""
import asyncio
import json
import os
import sys
from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client
from pydantic import AnyUrl
from mengxi import Catalog

def payload(res):
    assert not res.isError, str(res)
    if res.structuredContent is not None:
        data=res.structuredContent
        if set(data)=={"result"}:
            return data["result"]
        return data
    parts=[x.text for x in res.content if x.type=="text"]
    if len(parts)==1:
        return json.loads(parts[0])
    return [json.loads(x) for x in parts]

def test_all_21_mcp_tools_and_seven_resource_definitions():
    c=Catalog()
    lab_id=next(iter(c.labs))
    trail_id=next(iter(c.trails))
    entity_id=next(iter(c.entities))
    async def run():
        async with stdio_client(StdioServerParameters(command=sys.executable,args=["-m","mengxi.mcp_server"],env=dict(os.environ))) as (reader,writer):
            async with ClientSession(reader,writer) as session:
                await session.initialize()
                tool_names={t.name for t in (await session.list_tools()).tools}
                assert tool_names=={"search_entries","get_entry","list_entries","list_galleries",
                    "related_entries","list_trails","get_trail","list_entities","get_entity","list_labs",
                    "run_experiment","corpus_stats","get_song_museum_treasures","get_song_daily_hour",
                    "get_song_atlas_and_timeline","convert_twelve_qi_calendar",
                    "get_song_ceramics","get_song_lifestyle","get_song_governance","list_chronicles","get_chronicle_context"}
                cases={
                    "search_entries":{"query":"毕昇"},
                    "get_entry":{"entry_id":"MX309","language":"en"},
                    "list_entries":{"limit":2},
                    "list_galleries":{},
                    "related_entries":{"entry_id":"MX309"},
                    "list_trails":{},
                    "get_trail":{"trail_id":trail_id},
                    "list_entities":{},
                    "get_entity":{"entity_id":entity_id},
                    "list_labs":{},
                    "run_experiment":{"lab_id":lab_id},
                    "corpus_stats":{},
                    "get_song_museum_treasures":{"language":"en","limit":2},
                    "get_song_daily_hour":{"shichen_or_hour":"酉","language":"en"},
                    "get_song_atlas_and_timeline":{"place_or_year":1088,"language":"en"},
                    "convert_twelve_qi_calendar":{"iso_date":"2026-12-23","language":"en"},
                    "get_song_ceramics":{"language":"en","limit":2},
                    "get_song_lifestyle":{"language":"zh","limit":3},
                    "get_song_governance":{"language":"en","limit":4},
                    "list_chronicles":{"language":"en"},
                    "get_chronicle_context":{"slug":"shen-kuo-1096","language":"zh"},
                }
                answers={n: payload(await session.call_tool(n,args)) for n,args in cases.items()}
                assert "MX309" in json.dumps(answers["search_entries"],ensure_ascii=False)
                assert answers["get_entry"]["language"]=="en"
                assert answers["list_entries"]["total"]==619
                assert len(answers["list_labs"])==28
                assert len(answers["list_galleries"])==8
                assert answers["corpus_stats"]["stats"]["entries"]==619
                assert answers["get_song_museum_treasures"]["total"]>=24
                assert len(answers["get_song_museum_treasures"]["treasures"])==2
                assert answers["get_song_daily_hour"]["id"]=="you"
                assert answers["get_song_atlas_and_timeline"]["year"]==1088
                assert answers["convert_twelve_qi_calendar"]["calendarKind"]=="mean-solar-teaching-model"
                assert any(a["slug"]=="shen-kuo-1096" for a in answers["list_chronicles"])
                assert len(answers["get_chronicle_context"]["highlight_quotes"])==4
                for name, limit in (("ceramics",2),("lifestyle",3),("governance",4)):
                    answer = answers[f"get_song_{name}"]
                    assert answer["total"] >= limit
                    assert answer["returned"] == limit
                    items = [item for group in answer["sections"] for item in group["items"]]
                    assert len(items) == limit
                    assert all(isinstance(item["title"],str) and item["title"] for item in items)
                    assert all(item["source"] in {src["id"] for src in answer["sources"]} for item in items)
                    selected = payload(await session.call_tool(f"get_song_{name}",{
                        "section": answer["sections"][0]["id"], "limit": 1, "language": "en"
                    }))
                    assert selected["returned"] == 1
                    assert selected["sections"][0]["id"] == answer["sections"][0]["id"]
                    for bad_args in ({"language":"fr"},{"limit":31},{"section":"unknown-sec-xxx"},
                                     {"query":"x"*161}):
                        assert (await session.call_tool(f"get_song_{name}",bad_args)).isError
                inv=payload(await session.call_tool("convert_twelve_qi_calendar",{"iso_date":answers["convert_twelve_qi_calendar"]["modelDate"]}))
                assert "2026-12-23" in inv["gregorianDates"]
                invalid=await session.call_tool("get_song_daily_hour",{"shichen_or_hour":25})
                assert invalid.isError
                bad=await session.call_tool("get_song_museum_treasures",{"limit":31})
                assert bad.isError
                resources={str(r.uri) for r in (await session.list_resources()).resources}
                templates={r.uriTemplate for r in (await session.list_resource_templates()).resourceTemplates}
                assert resources=={"mengxi://corpus/metadata","mengxi://corpus/provenance","mengxi://galleries/index","mengxi://labs/index","mengxi://calendar/today","mengxi://chronicles/index"}
                assert templates=={"mengxi://song/canon/{book_id}"}
                assert len((await session.list_prompts()).prompts)==4
                concrete=resources|{"mengxi://song/canon/building"}
                for uri in concrete:
                    resource=await session.read_resource(AnyUrl(uri))
                    assert resource.contents
                    if uri.endswith("/building"):
                        contents=json.loads(resource.contents[0].text)
                        assert contents["zh"]["id"]=="building"
                        assert "Building Standards" in contents["en"]["title"]
                    if uri=="mengxi://chronicles/index":
                        contents=json.loads(resource.contents[0].text)
                        assert set(contents)=={"zh","en"} and len(contents["zh"])==len(contents["en"])
                        assert all("highlight_quotes" not in item for language in contents.values() for item in language)
                    if uri.endswith("/today"):
                        contents=json.loads(resource.contents[0].text)
                        assert contents["zh"]["timezone"]=="UTC+08:00"
                        assert contents["zh"]["isoDate"]==contents["en"]["isoDate"]
    asyncio.run(run())
