"""LOCAL DEMO ONLY: answer https://feed.demo.invalid/ from the files beside this one.

demo/run.sh puts this folder on PYTHONPATH for the local tenant, nothing else
does, and .dockerignore keeps it out of every image. The source reader's egress
guard refuses loopback and private addresses, so a locally served feed cannot be
read; this answers one made-up host in process and hands every other address to
the real, guarded transport. (startsim-nbold)
"""
import importlib.machinery
import importlib.util
import os
import sys
from urllib.parse import urlsplit

HOST = "feed.demo.invalid"
HERE = os.path.dirname(os.path.abspath(__file__))


def _run_the_one_we_shadow():
    others = [p for p in sys.path if os.path.abspath(p or ".") != HERE]
    spec = importlib.machinery.PathFinder.find_spec("sitecustomize", others)
    if spec and spec.loader:
        spec.loader.exec_module(importlib.util.module_from_spec(spec))


def _install():
    try:
        import startsimpli_connectors  # noqa: F401
    except ModuleNotFoundError:
        return  # not the tenant's interpreter
    try:
        import inspect

        from startsimpli_connectors import reading
        from startsimpli_connectors.http import Response

        real = reading.source_transport
        if "source_transport()" not in inspect.getsource(reading.read_source):
            raise RuntimeError("read_source no longer builds its transport with source_transport()")
    except Exception as error:  # noqa: BLE001 - any change of the seam must stop the demo
        sys.stderr.write(f"demo feed shim: the source reader has changed: {error}\n")
        os._exit(1)

    def transport(**kwargs):
        guarded = real(**kwargs)

        def send(method, url, **options):
            parts = urlsplit(url)
            if parts.hostname != HOST:
                return guarded(method, url, **options)
            if parts.path in ("", "/", "/feed.xml"):
                with open(os.path.join(HERE, "feed.xml"), "rb") as feed:
                    return Response(200, feed.read(), {"Content-Type": "application/rss+xml"})
            page = os.path.join(HERE, "pages", os.path.basename(parts.path) + ".html")
            if os.path.isfile(page):
                with open(page, "rb") as article:
                    return Response(200, article.read(), {"Content-Type": "text/html; charset=utf-8"})
            return Response(404, b"", {})

        return send

    reading.source_transport = transport
    try:
        from startsimpli_connectors.reading import article  # reads one article's whole text
    except ImportError:
        return  # a tenant without that route
    if "source_transport()" not in inspect.getsource(article.read_article):
        sys.stderr.write("demo feed shim: the article reader has changed\n")
        os._exit(1)
    article.source_transport = transport


_run_the_one_we_shadow()
_install()
