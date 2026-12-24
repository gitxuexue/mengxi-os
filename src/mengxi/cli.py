"""Command line entry point with JSON output usable in scripts."""
import argparse
from pathlib import Path
import json
from .catalog import Catalog
from .labs import compute_lab
from .song import ASSETS, SongPanorama
from .chronicles import ChronicleCatalog
def main():
    parser=argparse.ArgumentParser(prog="mengxi",description="DreamPool OS / 梦溪万象")
    sub=parser.add_subparsers(dest="command",required=True)
    sub.add_parser("stats")
    s=sub.add_parser("search");s.add_argument("query");s.add_argument("--limit",type=int,default=12)
    s=sub.add_parser("entry");s.add_argument("id");s.add_argument("--language",choices=["zh","en"])
    s=sub.add_parser("find");s.add_argument("query");s.add_argument("--language",choices=["zh","en"],default="en");s.add_argument("--limit",type=int,default=12)
    s=sub.add_parser("trail");s.add_argument("id");s.add_argument("--limit",type=int,default=20)
    s=sub.add_parser("lab");s.add_argument("id");s.add_argument("--params",default="{}")
    sub.add_parser("labs")
    s=sub.add_parser("build-index");s.add_argument("destination",type=Path)
    s=sub.add_parser("song-museum");s.add_argument("--category");s.add_argument("--query");s.add_argument("--limit",type=int,default=12)
    s.add_argument("--language",choices=["zh","en"],default="zh")
    s=sub.add_parser("song-hour");s.add_argument("shichen_or_hour");s.add_argument("--language",choices=["zh","en"],default="zh")
    s=sub.add_parser("song-atlas");s.add_argument("place_or_year",nargs="?");s.add_argument("--layer");s.add_argument("--language",choices=["zh","en"],default="zh")
    s=sub.add_parser("song-canon");s.add_argument("book_id");s.add_argument("--language",choices=["zh","en"],default="zh")
    s=sub.add_parser("song-data");s.add_argument("asset",choices=list(ASSETS));s.add_argument("--language",choices=["zh","en"],default="zh")
    for asset in ("ceramics", "lifestyle", "governance"):
        s=sub.add_parser(f"song-{asset}")
        s.add_argument("--query")
        s.add_argument("--section")
        s.add_argument("--limit",type=int,default=30)
        s.add_argument("--language",choices=["zh","en"],default="zh")
    s=sub.add_parser("twelve-qi");s.add_argument("iso_date");s.add_argument("--language",choices=["zh","en"],default="zh")
    s=sub.add_parser("song-today");s.add_argument("--language",choices=["zh","en"],default="zh")
    s=sub.add_parser("list-chronicles",help="List Chronicle metadata and official reading URLs");s.add_argument("--series",default="");s.add_argument("--figure-id",default="")
    s.add_argument("--language",choices=["zh","en"],default="zh")
    s=sub.add_parser("get-chronicle-context",help="Read one essay referral with editorial highlights");s.add_argument("slug")
    s.add_argument("--language",choices=["zh","en"],default="zh")
    args=parser.parse_args()
    # Chronicle referrals need only their own small, generated file.
    if args.command in ("list-chronicles","get-chronicle-context"):
        chronicles=ChronicleCatalog()
        try:
            if args.command=="list-chronicles":output=chronicles.list_chronicles(args.series,args.figure_id,args.language)
            else:output=chronicles.get_chronicle_context(args.slug,args.language)
        except ValueError as e:parser.error(str(e))
        print(json.dumps(output,ensure_ascii=False,indent=2))
        return
    c=Catalog();song=SongPanorama()
    try:
        if args.command=="stats":output=c.data["stats"]
        elif args.command=="search":output=c.search(args.query,limit=args.limit)
        elif args.command=="entry":output=c.reading(args.id,args.language) if args.language else c.entry(args.id)
        elif args.command=="find":output=c.search_reading(args.query,args.language,args.limit)
        elif args.command=="trail":output=c.trail(args.id,limit=args.limit)
        elif args.command=="labs":output=list(c.labs.values())
        elif args.command=="lab":
            lab=c.labs[args.id];output={"lab":lab["title"],"formula":lab["formula"],"result":compute_lab(lab,json.loads(args.params)),"kind":lab["kind"]}
        elif args.command=="song-museum":output=song.museum(args.category,args.query,args.language,args.limit)
        elif args.command=="song-hour":output=song.daily_hour(args.shichen_or_hour,args.language)
        elif args.command=="song-atlas":output=song.atlas_and_timeline(args.place_or_year,args.layer,args.language)
        elif args.command=="song-canon":output=song.canon(args.book_id,args.language)
        elif args.command=="song-data":output=song.dataset(args.asset,args.language)
        elif args.command in ("song-ceramics","song-lifestyle","song-governance"):
            method=getattr(song,args.command.removeprefix("song-"))
            output=method(args.query,args.section,args.language,args.limit)
        elif args.command=="twelve-qi":output=song.calendar(args.iso_date,args.language)
        elif args.command=="song-today":output=song.today(args.language)
        else:c.build_sqlite(args.destination);output={"created":str(args.destination),"count":619}
    except (ValueError,KeyError,FileExistsError) as e:parser.error(str(e))
    print(json.dumps(output,ensure_ascii=False,indent=2))
if __name__=="__main__":main()
