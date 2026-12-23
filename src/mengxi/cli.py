"""Command line entry point with JSON output usable in scripts."""
import argparse
from pathlib import Path
import json
from .catalog import Catalog
from .labs import compute_lab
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
    args=parser.parse_args();c=Catalog()
    try:
        if args.command=="stats":output=c.data["stats"]
        elif args.command=="search":output=c.search(args.query,limit=args.limit)
        elif args.command=="entry":output=c.reading(args.id,args.language) if args.language else c.entry(args.id)
        elif args.command=="find":output=c.search_reading(args.query,args.language,args.limit)
        elif args.command=="trail":output=c.trail(args.id,limit=args.limit)
        elif args.command=="labs":output=list(c.labs.values())
        elif args.command=="lab":
            lab=c.labs[args.id];output={"lab":lab["title"],"formula":lab["formula"],"result":compute_lab(lab,json.loads(args.params)),"kind":lab["kind"]}
        else:c.build_sqlite(args.destination);output={"created":str(args.destination),"count":619}
    except (ValueError,KeyError,FileExistsError) as e:parser.error(str(e))
    print(json.dumps(output,ensure_ascii=False,indent=2))
if __name__=="__main__":main()
