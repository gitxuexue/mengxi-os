from pathlib import Path
import argparse
from mengxi import Catalog
parser=argparse.ArgumentParser(description="Build fresh read-only local research database.")
parser.add_argument("destination",type=Path)
args=parser.parse_args()
Catalog().build_sqlite(args.destination)
print(args.destination)
