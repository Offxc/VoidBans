#!/usr/bin/env python3
"""Rewrites a Caddyfile for moving VoidBans from its own hostname into a folder of another one.

Usage: caddy-into-folder.py <Caddyfile> <old-host> <new-url> [root-domain]   (prints the new file; changes nothing)

What the old hostname's block did to reach the app now happens under <folder> of the new hostname, and the old
hostname only redirects there, so links already handed out keep working. Nothing else in the file changes.
"""
import re
import sys


def closing(text, brace):
    """Index just past the brace that closes the one at `brace`."""
    depth = 0
    for i in range(brace, len(text)):
        if text[i] == "{":
            depth += 1
        elif text[i] == "}":
            depth -= 1
            if depth == 0:
                return i + 1
    raise SystemExit("a block in the Caddyfile is not closed")


def blocks(text):
    """(start, opening brace, end, address line) for every site block at the top level."""
    found, i = [], 0
    for m in re.finditer(r"^([^\s#}(][^\n]*?)[ \t]*\{[ \t]*$", text, re.M):
        if m.start() < i:
            continue
        brace = text.rindex("{", m.start(), m.end())
        i = closing(text, brace)
        found.append((m.start(), brace, i, m.group(1).strip()))
    return found


def find(text, host, root_domain):
    names = {host}
    if root_domain and (host == root_domain or host.endswith("." + root_domain)):
        names.add(host[: -len(root_domain)] + "{$ROOT_DOMAIN}")
    for block in blocks(text):
        addresses = {re.sub(r"^https?://", "", a.strip()) for a in block[3].split(",")}
        if names & addresses:
            return block
    return None


def split_off(inner, names):
    """Takes the top-level directives called `names` (with their blocks) out of a block's body."""
    kept, taken, lines, i = [], [], inner.split("\n"), 0
    depth = 0
    while i < len(lines):
        line = lines[i]
        words = line.split()
        chunk = [line]
        if depth == 0 and words and words[0] in names:
            opened = line.count("{") - line.count("}")
            # a placeholder such as {env.X} opens and closes on the same line, so it adds nothing
            while opened > 0 and i + 1 < len(lines):
                i += 1
                chunk.append(lines[i])
                opened += lines[i].count("{") - lines[i].count("}")
            taken += chunk
        else:
            depth += line.count("{") - line.count("}")
            kept += chunk
        i += 1
    return "\n".join(kept), "\n".join(taken)


def reindent(body, tabs):
    lines = body.strip("\n").split("\n")
    margin = min((len(x) - len(x.lstrip()) for x in lines if x.strip()), default=0)
    return "\n".join(("\t" * tabs + x[margin:]) if x.strip() else "" for x in lines)


def move(text, old_host, new_url, root_domain=""):
    host, _, rest = new_url.split("://", 1)[1].partition("/")
    folder = "/" + rest.strip("/")
    name = folder.strip("/").replace("/", "-")

    old = find(text, old_host, root_domain)
    if not old:
        raise SystemExit("no block for %s in the Caddyfile" % old_host)
    main_block = find(text, host, root_domain)
    if not main_block:
        raise SystemExit("no block for %s in the Caddyfile" % host)
    if old[0] == main_block[0]:
        raise SystemExit("%s and %s share one block; change the file by hand" % (old_host, host))
    if re.search(r"^\s*@%s\s" % re.escape(name), text[main_block[1]:main_block[2]], re.M):
        raise SystemExit("the block for %s already serves %s" % (host, folder))

    inner = text[old[1] + 1:old[2] - 1]
    app, certificate = split_off(inner, {"tls"})
    app, _ = split_off(app, {"log", "bind"})
    if not re.search(r"^\s*reverse_proxy\s", app, re.M):
        raise SystemExit("the block for %s does not pass requests to an app; was it already moved?" % old_host)

    handle = "\n\t# The ban site.\n\t@%s path %s %s/*\n\thandle @%s {\n%s\n\t}\n" % (name, folder, folder, name, reindent(app, 2))
    redirect = "{\n%s\tredir %s{uri} 302\n}" % (reindent(certificate, 1) + "\n" if certificate.strip() else "", new_url)

    # Change the later block first, so the earlier block's position stays right.
    edits = sorted(
        [(old[1], old[2], redirect), (main_block[1] + 1, main_block[1] + 1, handle)],
        reverse=True,
    )
    for start, end, new in edits:
        text = text[:start] + new + text[end:]
    return text


def main():
    if len(sys.argv) not in (4, 5):
        raise SystemExit(__doc__)
    path, old_host, new_url = sys.argv[1:4]
    if not re.fullmatch(r"https://[a-z0-9.-]+(/[a-z0-9-]+)+/?", new_url):
        raise SystemExit("the new address should look like https://example.com/folder")
    sys.stdout.write(move(open(path).read(), old_host, new_url.rstrip("/"), sys.argv[4] if len(sys.argv) == 5 else ""))


if __name__ == "__main__":
    main()
