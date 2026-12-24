"""DreamPool OS, local read-only catalog and modern educational calculations."""
__version__ = "6.1.0"
from .catalog import Catalog
from .labs import compute_lab
from .song import SongPanorama
from .chronicles import ChronicleCatalog
__all__ = ["Catalog", "compute_lab", "SongPanorama", "ChronicleCatalog", "__version__"]
