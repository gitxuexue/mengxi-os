"""DreamPool OS, local read-only catalog and modern educational calculations."""
__version__ = "5.4.0"
from .catalog import Catalog
from .labs import compute_lab
from .song import SongPanorama
__all__ = ["Catalog", "compute_lab", "SongPanorama", "__version__"]
