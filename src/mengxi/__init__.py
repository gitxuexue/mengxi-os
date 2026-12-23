"""DreamPool OS, local read-only catalog and modern educational calculations."""
__version__ = "1.0.0"
from .catalog import Catalog
from .labs import compute_lab
__all__ = ["Catalog", "compute_lab", "__version__"]
