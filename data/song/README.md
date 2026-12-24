# Song panorama source datasets

This directory contains independently authored bilingual historical reference cards and museum object metadata. The canonical JSON files are:

- `museum_treasures.json`: museum-sourced object metadata with image and license details.
- `twelve_hours.json`: themed scenes from Song city life, mainly using the retrospective *Dreams of Splendor of the Eastern Capital*. The hours are approximate modern clock equivalents, not a reconstructed single day.
- `geo_atlas.json`: historical regions referenced to approximate modern latitude and longitude; no exact historic boundaries, site survey or navigation route is claimed. The short biographical route is a sequence of selected documented stations, not the physical paths travelled.
- `figures_and_timeline.json`: people and explicit labelled relationships, plus a dual-track historical chronology. Category groups are subject groupings, not assumed factions or proof of personal association. Representative period markers are labelled in their descriptions. Unknown dates remain null; same-name/alias matches are documentary pointers, not assertions of attribution. The *History of Song* is a Yuan-era retrospective compilation; the records and catalog index remain the relevant primary historical reference, not a guarantee of every date.
- `song_canon.json`: eight primary sources and thematic essay cross-references.
- `song_ceramics.json`: six kiln traditions with illustrative glaze palettes, forming and firing notes, and links to existing museum objects and atlas places where supported. Representative colors do not establish an object's provenance.
- `song_lifestyle.json`: the four arts, tea preparation and food cards with textual source locators. These are historical descriptions, not exact reconstructions or claims that later practices were universal during the Northern Song.
- `song_governance.json`: examination pathways, Northern Song central institutions and selected offices in Shen Kuo's career. Distinct periods are identified rather than treating the administrative system as fixed across the dynasty.

The ceramics, lifestyle and governance assets group each bilingual card under a section with a source identifier and textual locator. Optional links to essays, the atlas and the museum refer to their existing registry IDs. The builder validates these links and rejects missing sources or incomplete bilingual fields.

Every card provides a source identifier (or, for museum items, the object institution URL and rights information). Source registries give work/institution and URL; biographical locators identify relevant named accounts or indexed volumes where available. Twelve-hour and canon links are thematic connections; atlas/person links are literal names or aliases in the frozen corpus. Empty links mean no reliable literal match was found, not an invitation to fabricate one.

`python scripts/build_song_panorama.py` creates the static mirrors under `docs/data/song-*.json`; `--check` verifies byte-for-byte freshness. No map API, remote data download or licensed biographical dataset is required at runtime. The curated content draws on public-domain historical works and openly accessible institutional descriptions, not a bulk redistribution of CBDB or CHGIS.
