"""Compile the independent quick quiz from audited existing question/exhibit sources.

Only record selection and eight new exhibit prompts live here. The 24 reused
recall questions and all evidence/source links are derived, not edited copies.
"""
import argparse
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "docs/data/song-quick-quiz.json"
GROUPS = {
    "sky": ("MX128", "MX129", "MX131", "MX440", "MX554", "MX598"),
    "craft": ("MX279", "MX309", "MX329", "MX332", "MX424", "MX394"),
    "city": ("MX009", "MX157", "MX190", "MX220", "MX444", "MX460"),
    "books": ("MX025", "MX252", "MX265", "MX270", "MX278", "MX613"),
}


def load(path):
    return json.loads((ROOT / path).read_text(encoding="utf-8"))


def langs(zh, en):
    return {"zh": zh, "en": en}


def record(id, group, prompt, correct, distractors, source, source_title,
           *, entry=None, evidence=None):
    item = {"id": id, "group": group, "prompt": prompt,
            "choices": [correct, *distractors], "answer": 0,
            "source": source, "sourceTitle": source_title}
    if entry:
        item["entryId"] = entry
    if evidence:
        item["evidence"] = evidence
    assert len(item["choices"]) == 4
    for lang in ("zh", "en"):
        assert len({c[lang] for c in item["choices"]}) == 4
        assert item["prompt"][lang].strip()
    return item


def compose():
    bank = load("data/generated/journey-questions.json")
    source_song = load("data/song/figures_and_timeline.json")["figure_data"]
    people = {p["id"]: p for p in source_song["people"]}
    people_sources = {s["id"]: s for s in source_song["sources"]}
    hours_song = load("data/song/twelve_hours.json")
    hours = {r["id"]: r for r in hours_song["hours"]}
    hour_sources = {s["id"]: s for s in hours_song["sources"]}
    museum = {a["id"]: a for a in load("data/song/museum_treasures.json")["treasures"]}
    result = []
    for group, ids in GROUPS.items():
        for id in ids:
            q = bank[id]
            assert q["origin"] == "authored"
            recall = q["variants"]["recall"]
            assert recall["choiceEntries"] == [id, None, None, None]
            choices = [langs(z, e) for z, e in zip(
                recall["zh"]["choices"], recall["en"]["choices"], strict=True)]
            result.append(record(
                id, group, langs(recall["zh"]["prompt"], recall["en"]["prompt"]),
                choices[0], choices[1:], q["source"],
                langs("《梦溪笔谈》· " + id, "Dream Pool Essays · " + id),
                entry=id,
            ))

    # Eight additional prompts deliberately use already documented exhibit facts.
    # Correct names and evidentiary descriptions are taken from their records.
    for id, group, person, question, others in [
        ("song-susong", "sky", "susong",
         langs("主持兴建水运仪象台的是哪位宋人？",
               "Who directed the construction of the Song water-powered astronomical tower?"),
         ["qin", "song_ci", "li_jie"]),
        ("song-weipu", "sky", "wei_pu",
         langs("沈括曾荐举哪位历算人才参与历法工作？",
               "Which calendrical calculator did Shen Kuo recommend for work on the calendar?"),
         ["han", "yu", "qiao"]),
        ("song-songci", "books", "song_ci",
         langs("哪位南宋司法官编写了重视检验与复核的《洗冤集录》？",
               "Which Southern Song judicial official compiled Collected Cases of Injustice Rectified?"),
         ["tang_shenwei", "susong", "li_jie"]),
        ("song-lijie", "books", "li_jie",
         langs("将官府营造的构件、工料和规矩编成《营造法式》的是谁？",
               "Who compiled the state construction manual Building Standards?"),
         ["shen", "susong", "song_ci"]),
    ]:
        p = people[person]
        source = people_sources[p["source"]]
        result.append(record(id, group, question, p["name"],
            [people[other]["name"] for other in others],
            source["url"], source["title"], evidence=p["description"]))

    for id, art, question, other in [
        (
            "song-jian", "met-42455",
            langs("哪件宋瓷的釉面纹路像兔毛？",
                  "Which Song ceramic has glaze streaks resembling a hare’s fur?"),
            ["met-52589", "met-51079", "met-51242"],
        ),
        (
            "song-ding", "met-52589",
            langs("哪件馆藏瓷碗的釉色近象牙白？",
                  "Which bowl in the collection has an ivory-white glaze?"),
            ["met-42455", "met-50234", "met-51242"],
        ),
    ]:
        a = museum[art]
        # Titles and material data come directly from cataloged museum objects.
        result.append(record(id, "craft", question, a["title"],
            [museum[o]["title"] for o in other],
            a["url"], langs(a["museum_zh"] + " · " + a["accession"],
                            a["museum"] + " · " + a["accession"]),
            evidence=a["medium"]))

    for id, hour, prompt, answer, distractors in [
        ("song-morning", "yin",
         langs("孟元老笔下，五更开市的茶坊附近主要聚集哪类商贩？",
               "In Meng Yuanlao’s account, what goods were traded around teahouses opening in the fifth watch?"),
         langs("衣裳和图画", "Clothing and pictures"),
         [langs("水钟和浑仪", "Water clocks and armillary spheres"),
          langs("宫廷礼仪用具", "Palace ceremonial objects"),
          langs("碑铭与印绶", "Stone inscriptions and official seals")]),
        ("song-temple", "wu",
         langs("汴京哪座寺院的市集以热闹的交易闻名？",
               "Which temple in Kaifeng was noted for its bustling market?"),
         langs("相国寺", "Xiangguo Temple"),
         [langs("灵隐寺", "Lingyin Temple"),
          langs("寒山寺", "Hanshan Temple"),
          langs("白马寺", "White Horse Temple")]),
    ]:
        h = hours[hour]
        source = hour_sources[h["source"]]
        result.append(record(id, "city", prompt, answer, distractors,
            source["url"], source["title"], evidence=h["description"]))

    assert len(result) == len({item["id"] for item in result}) == 32
    assert all(sum(x["group"] == group for x in result) == 8 for group in GROUPS)
    assert all(x["source"].startswith("https://") for x in result)
    return {"schemaVersion": 1, "questions": result}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    payload = (json.dumps(compose(), ensure_ascii=False, separators=(",", ":")) + "\n").encode()
    if args.check:
        if not OUTPUT.is_file() or OUTPUT.read_bytes() != payload:
            raise SystemExit("Quick quiz snapshot is stale; run scripts/build_song_quick_quiz.py")
    else:
        OUTPUT.write_bytes(payload)
    print(f"32 bilingual quick quiz prompts; {len(payload):,} bytes.")


if __name__ == "__main__":
    main()
