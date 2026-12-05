"""LOCAL DEMO ONLY: exit 0 only when the local tenant keeps documents per project.

    check_per_project.py <devauth url> <tenant url> <app slug> <devauth config>

run.sh asks before it offers a demo whose writer address is unset.
"""
import json
import sys
import urllib.request


def get_json(url, body=None, headers=None):
    request = urllib.request.Request(url, json.dumps(body).encode() if body else None,
                                     {"Content-Type": "application/json", "Host": "localhost", **(headers or {})})
    with urllib.request.urlopen(request, timeout=20) as answer:
        return json.load(answer)


def main(devauth, tenant, slug, config):
    with open(config) as handle:
        user = json.load(handle)["users"][0]
    token = get_json(f"{devauth}/api/v1/auth/token/",
                     {"email": user["email"], "password": user["password"], "app": slug})["access"]
    types = get_json(f"{tenant}/api/v1/schema/types/?page_size=200",
                     headers={"Authorization": f"Bearer {token}"})["results"]
    news = next((t for t in types if t.get("key") == "news_item"), {})
    return 0 if ((news.get("config") or {}).get("scope") or {}).get("path_attribute") else 1


if __name__ == "__main__":
    sys.exit(main(*sys.argv[1:]))
