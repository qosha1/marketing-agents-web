#!/usr/bin/env python3
"""Write the demo's seed rows. Every firm, person, place and URL here is invented.

Dates are relative to today so the calendar and "recent" views are never stale.

    python3 make_fixtures.py <output dir>
"""
import json
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

TODAY = date.today()
FOOD = "/alder-finch/packaging-briefing"
NEWSLETTER = "/alder-finch/monthly-newsletter"


def day(offset: int) -> str:
    return (TODAY + timedelta(days=offset)).isoformat()


def at(offset: int, hour: int = 9) -> str:
    moment = datetime.combine(TODAY + timedelta(days=offset), datetime.min.time(), timezone.utc)
    return moment.replace(hour=hour).strftime("%Y-%m-%dT%H:%M:%S.000Z")


def row(entity_type, external_id, name, data, scope=None):
    out = {"entity_type": entity_type, "external_id": external_id, "name": name, "data": data}
    if scope:
        out["scope"] = scope
    return out


def scope_row(path, name, kind, parent, brief):
    data = {"name": name, "kind": kind, "path": path, "parent": parent, "active": True, "brand_voice": brief}
    return row("scope", f"scope:{path}", name, data)


SCOPES = [
    scope_row("/alder-finch", "Alder & Finch Advisory", "client", "",
              "An invented two-person advisory firm for small food businesses."),
    scope_row(FOOD, "Packaging rules briefing", "project", "/alder-finch",
              "Plain-English notes on packaging and labelling rules for owners of small food firms. "
              "Calm and practical: say what changes, who it affects and what to do next."),
    scope_row(NEWSLETTER, "Monthly newsletter", "project", "/alder-finch",
              "A short monthly letter to clients. Friendly, first person plural, no jargon."),
]

# key, name, type, tier, project. A source belongs to one project, and so do its articles.
OUTLETS = [
    ("standards-office", "Standards Office notices", "government_body", 1, FOOD),
    ("grocery-trade-weekly", "Grocery Trade Weekly", "independent_press", 2, FOOD),
    ("small-food-federation", "Small Food Federation", "institutional", 2, FOOD),
    ("small-business-post", "Small Business Post", "independent_press", 3, NEWSLETTER),
]
PROJECT_OF = {key: project for key, _, _, _, project in OUTLETS}

SOURCES = [
    row("source", f"demo-source-{key}", name,
        {"domain": f"{key}.example", "source_type": kind, "tier": tier, "active": True}, project)
    for key, name, kind, tier, project in OUTLETS
]

# key, source key, source name, days ago, headline, text
NEWS = [
    ("recycled-content", "standards-office", "Standards Office notices", 2,
     "Consultation opens on recycled content in food trays",
     "The office is asking whether plastic food trays should state their recycled share on pack."),
    ("allergen-layout", "standards-office", "Standards Office notices", 4,
     "Draft guidance on allergen text for small labels",
     "The draft suggests a minimum text height and bold allergen names on packs under a set size."),
    ("tray-costs", "grocery-trade-weekly", "Grocery Trade Weekly", 3,
     "Tray suppliers warn of longer lead times",
     "Two suppliers quoted say new materials are taking several weeks longer to arrive."),
    ("member-survey", "small-food-federation", "Small Food Federation", 6,
     "Members say relabelling is their biggest worry",
     "In the federation's own survey, members ranked relabelling above energy costs."),
    ("delivery-times", "small-business-post", "Small Business Post", 3,
     "Packaging deliveries are slipping, readers say",
     "Readers who run small firms report waiting longer for trays and cartons this quarter."),
]

NEWS_ROWS = [
    row("news_item", f"https://{src}.example/{key}", title,
        {"url": f"https://{src}.example/{key}", "title": title, "snippet": text, "content": text,
         "domain": f"{src}.example", "source_name": source_name, "lang": "en", "market": "UK",
         "published_at": at(-ago), "first_seen": day(-ago), "last_seen": day(-ago),
         "times_seen": 1, "status": "new"}, PROJECT_OF[src])
    for key, src, source_name, ago, title, text in NEWS
]


def news_url(key: str) -> str:
    return next(f"https://{src}.example/{k}" for k, src, *_ in NEWS if k == key)


def topic(key, scope, title, angle, status, sources):
    data = {"title": title, "angle": angle, "market": "UK", "content_type": "general", "status": status}
    for number, source in enumerate(sources, start=1):
        data[f"source_{number}"] = news_url(source)
    return row("topic", f"demo-topic-{key}", title, data, scope)


TOPICS = [
    topic("trays", FOOD, "Recycled content on food trays: what to ask your supplier",
          "Turn the consultation into three questions an owner can send this week.",
          "suggested", ["recycled-content", "tray-costs"]),
    topic("allergens", FOOD, "Allergen text on small packs",
          "Check your smallest label first, because it is the one most likely to need a redesign.",
          "written", ["allergen-layout"]),
    topic("relabelling", FOOD, "Planning a relabel without wasting stock",
          "Order the work so old labels are used up before new ones arrive.",
          "written", ["member-survey", "tray-costs"]),
    topic("lead-times", NEWSLETTER, "Order packaging earlier this quarter",
          "A short heads-up to clients about slower deliveries.",
          "written", ["delivery-times"]),
    topic("energy", NEWSLETTER, "Energy costs round-up",
          "Too broad for this letter.", "rejected", ["delivery-times"]),
]


def draft(key, scope, topic_key, title, status, linkedin, blog, scheduled_in=None):
    data = {"status": status, "lang": "en", "content_type": "general", "candidate_index": 0, "chosen": True,
            "linkedin": linkedin, "blog": f"# {title}\n\n{blog}",
            "seo": {"title": title, "meta": linkedin.split(".")[0] + "."},
            "topic_ref": f"{{{{id:topic:demo-topic-{topic_key}}}}}"}
    if scheduled_in is not None:
        data["scheduled_for"] = at(scheduled_in)
    return row("draft", f"demo-draft-{key}", title, data, scope)


DRAFTS = [
    draft("allergens", FOOD, "allergens", "Allergen text on small packs", "ready_for_review",
          "Start with your smallest label. Draft guidance proposes a minimum text height and bold allergen "
          "names, and small packs have the least room to give.",
          "Draft guidance proposes a minimum text height for allergen text on small packs, with allergen "
          "names in bold. It is a draft, so nothing changes yet.\n\nPrint your smallest label at actual size "
          "and measure it. If it is already tight, ask your designer what would have to move."),
    draft("relabelling", FOOD, "relabelling", "Planning a relabel without wasting stock", "approved",
          "Relabelling worries food firms. Count the labels you hold before you order new ones.",
          "Members of one trade federation ranked relabelling as their biggest worry.\n\nCount the labels "
          "you hold, work out how many weeks they last, and set the new print date from that number."),
    draft("lead-times", NEWSLETTER, "lead-times", "Order packaging earlier this quarter", "scheduled",
          "Tray suppliers are warning of longer waits. We suggest ordering a few weeks earlier than usual.",
          "Some tray suppliers say new materials are taking longer to arrive. If you usually order a month "
          "ahead, add a few weeks this quarter and confirm the date in writing.", scheduled_in=3),
    draft("slower-trays", NEWSLETTER, "lead-times", "A note on slower tray deliveries", "published",
          "Heads up: some tray suppliers are quoting longer waits. Check your next delivery date this week.",
          "We have heard that some tray suppliers are quoting longer waits. Ask yours for a confirmed date "
          "this week, so there is time to adjust your order if you need to.", scheduled_in=-4),
]

FILES = {"scopes": SCOPES, "sources": SOURCES, "news": NEWS_ROWS, "topics": TOPICS, "drafts": DRAFTS}


def main(out: Path) -> None:
    out.mkdir(parents=True, exist_ok=True)
    for name, rows in FILES.items():
        (out / f"{name}.json").write_text(json.dumps({"rows": rows}, indent=2))


if __name__ == "__main__":
    main(Path(sys.argv[1]))
