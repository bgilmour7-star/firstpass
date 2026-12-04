#!/usr/bin/env python3
"""Keeps the Firstpass Project board in step with issues and pull requests.

Rules (the board is the source of truth for status; this script only sets it on events):
  issue opened          -> the "Suggested status:" line in its body, else Later
  issue labeled parked  -> Parked      labeled roadmap -> Later
  issue closed          -> Deployed (Parked if closed as not planned)
  issue reopened        -> Ready to build
  comment "/status X"   -> X (owner only, issues only)
  PR opened / ready     -> Review (draft PR -> Building) for each issue it closes
  PR converted to draft -> Building
  PR merged             -> Deployed
  manual "backfill" run -> add every open issue; set status only where it is empty
Warns on the issue when more than WIP_LIMIT tickets are in Building.
"""
import json, os, re, sys, urllib.request

OWNER = os.environ.get("PROJECT_OWNER", "bgilmour7-star")
NUMBER = int(os.environ.get("PROJECT_NUMBER", "1"))
REPO = os.environ.get("GITHUB_REPOSITORY", "bgilmour7-star/firstpass")
WIP_LIMIT = 2
DEFAULT_STATUSES = {"Todo", "No Status"}
STATUSES = ["Later", "Discovery", "Design", "Ready to build", "Building", "Review", "Deployed", "Parked"]


# ---- pure helpers (tested without the network) ----

def norm(s):
    return re.sub(r"[^a-z]+", " ", s.lower()).strip()

def match_status(text):
    """'ready' / 'Ready to build' / 'building' -> canonical name, else None."""
    t = norm(text)
    for s in STATUSES:
        if norm(s) == t:
            return s
    hits = [s for s in STATUSES if norm(s).startswith(t)] if t else []
    return hits[0] if len(hits) == 1 else None

def suggested_status(body):
    m = re.search(r"\*\*Suggested status:\*\*\s*([^\n]+)", body or "")
    return match_status(m.group(1)) if m else None

def linked_issues(body):
    return sorted({int(n) for n in re.findall(r"\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s+#(\d+)", body or "", re.I)})

def status_for_pr(action, pr):
    if action in ("opened", "reopened"):
        return "Building" if pr.get("draft") else "Review"
    if action == "ready_for_review":
        return "Review"
    if action == "converted_to_draft":
        return "Building"
    if action == "closed":
        return "Deployed" if pr.get("merged") else None
    return None

def command_status(body):
    """'/status parked, switched to the coach emails' -> Parked. Reason text after the status is fine."""
    m = re.match(r"\s*/status[ \t]+([^\n]+)", body or "", re.I)
    if not m: return None
    words = re.findall(r"[A-Za-z]+", m.group(1))
    for n in range(min(3, len(words)), 0, -1):
        hit = match_status(" ".join(words[:n]))
        if hit: return hit
    return None


# ---- GitHub access ----

def call(url, token, data=None, method=None):
    req = urllib.request.Request(url, method=method or ("POST" if data else "GET"),
        data=json.dumps(data).encode() if data is not None else None,
        headers={"Authorization": f"Bearer {token}", "Accept": "application/vnd.github+json",
                 "Content-Type": "application/json", "User-Agent": "firstpass-board"})
    with urllib.request.urlopen(req) as r:
        return json.loads(r.read() or b"null")

def rest(path, data=None, method=None):
    return call(f"https://api.github.com/{path}", os.environ["GITHUB_TOKEN"], data, method)

def gql(query, variables=None):
    out = call("https://api.github.com/graphql", os.environ["PROJECT_TOKEN"], {"query": query, "variables": variables or {}})
    if out.get("errors"):
        sys.exit(f"GraphQL error: {json.dumps(out['errors'])[:600]}")
    return out["data"]

_project = {}
def project():
    if not _project:
        d = gql("""query($o:String!,$n:Int!){user(login:$o){projectV2(number:$n){id
          field(name:"Status"){... on ProjectV2SingleSelectField{id options{id name}}}}}}""", {"o": OWNER, "n": NUMBER})
        p = d["user"]["projectV2"]
        if not p or not p.get("field"):
            sys.exit("Could not read the project or its Status field. Check PROJECT_TOKEN has the `project` scope.")
        opts = {o["name"]: o["id"] for o in p["field"]["options"]}
        missing = [s for s in STATUSES if s not in opts]
        if missing:
            sys.exit(f"Status field is missing options {missing}; found {list(opts)}.")
        _project.update(id=p["id"], field=p["field"]["id"], opts=opts)
    return _project

def set_status(node_id, number, status, only_if_empty=False):
    p = project()
    item = gql("""mutation($p:ID!,$c:ID!){addProjectV2ItemById(input:{projectId:$p,contentId:$c}){item{id
        fieldValueByName(name:"Status"){... on ProjectV2ItemFieldSingleSelectValue{name}}}}}""",
        {"p": p["id"], "c": node_id})["addProjectV2ItemById"]["item"]
    current = (item.get("fieldValueByName") or {}).get("name")
    # "Todo" / "No Status" are the board's own defaults for a new item, not a choice anyone made.
    if only_if_empty and current and current not in DEFAULT_STATUSES:
        print(f"#{number}: keeps {current}"); return
    if current == status:
        print(f"#{number}: already {status}"); return
    gql("""mutation($p:ID!,$i:ID!,$f:ID!,$o:String!){updateProjectV2ItemFieldValue(input:{projectId:$p,itemId:$i,
        fieldId:$f,value:{singleSelectOptionId:$o}}){projectV2Item{id}}}""",
        {"p": p["id"], "i": item["id"], "f": p["field"], "o": p["opts"][status]})
    print(f"#{number}: {current or 'none'} -> {status}")
    if status == "Building":
        warn_if_over_limit(number)

def warn_if_over_limit(number):
    building, after = [], None
    while True:
        d = gql("""query($id:ID!,$a:String){node(id:$id){... on ProjectV2{items(first:100,after:$a){pageInfo{hasNextPage endCursor}
          nodes{fieldValueByName(name:"Status"){... on ProjectV2ItemFieldSingleSelectValue{name}}
          content{... on Issue{number title state}}}}}}}""", {"id": project()["id"], "a": after})["node"]["items"]
        for n in d["nodes"]:
            c, s = n.get("content") or {}, (n.get("fieldValueByName") or {}).get("name")
            if s == "Building" and c.get("state") == "OPEN":
                building.append(f"#{c['number']} {c['title']}")
        if not d["pageInfo"]["hasNextPage"]: break
        after = d["pageInfo"]["endCursor"]
    if len(building) > WIP_LIMIT:
        rest(f"repos/{REPO}/issues/{number}/comments", {"body":
            f"⚠️ {len(building)} tickets are in Building (limit {WIP_LIMIT}):\n" + "\n".join(f"- {b}" for b in building) +
            "\n\nFinish one, or park one with a comment: `/status parked` and a one-line reason."})

def issue_node(n):
    i = rest(f"repos/{REPO}/issues/{n}")
    return None if i.get("pull_request") else i["node_id"]


# ---- events ----

def main():
    if not os.environ.get("PROJECT_TOKEN"):
        sys.exit("PROJECT_TOKEN is not set. Add it as a repo secret (see docs/work-tracking.md).")
    ev = os.environ.get("GITHUB_EVENT_NAME")
    e = json.load(open(os.environ["GITHUB_EVENT_PATH"]))
    if ev == "workflow_dispatch":
        page = 1
        while True:
            batch = rest(f"repos/{REPO}/issues?state=open&per_page=100&page={page}")
            for i in batch:
                if i.get("pull_request"): continue
                labels = {l["name"] for l in i["labels"]}
                st = "Later" if "roadmap" in labels else (suggested_status(i["body"]) or "Later")
                set_status(i["node_id"], i["number"], st, only_if_empty=True)
            if len(batch) < 100: break
            page += 1
    elif ev == "issues":
        i, a = e["issue"], e["action"]
        labels = {l["name"] for l in i["labels"]}
        if a == "opened":
            st = "Later" if "roadmap" in labels else (suggested_status(i["body"]) or "Later")
        elif a == "closed":
            st = "Parked" if i.get("state_reason") == "not_planned" else "Deployed"
        elif a == "reopened":
            st = "Ready to build"
        elif a == "labeled":
            st = {"parked": "Parked", "roadmap": "Later"}.get(e["label"]["name"])
        else:
            st = None
        if st: set_status(i["node_id"], i["number"], st)
    elif ev == "issue_comment":
        if e["comment"].get("author_association") not in ("OWNER", "MEMBER"):
            print("Ignoring /status from a non-owner."); return
        st = command_status(e["comment"]["body"])
        if not st:
            rest(f"repos/{REPO}/issues/{e['issue']['number']}/comments",
                 {"body": "Didn't recognise that status. Use one of: " + ", ".join(f"`{s}`" for s in STATUSES)})
            return
        set_status(e["issue"]["node_id"], e["issue"]["number"], st)
    elif ev == "pull_request":
        pr = e["pull_request"]
        st = status_for_pr(e["action"], pr)
        if not st: return
        nums = linked_issues(pr.get("body"))
        if not nums: print("PR has no 'Closes #n'; nothing to move.")
        for n in nums:
            node = issue_node(n)
            if node: set_status(node, n, st)

if __name__ == "__main__":
    main()
