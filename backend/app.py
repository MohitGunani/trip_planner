import json, secrets, copy, hashlib, logging, datetime as dt
from pathlib import Path
import store, aiProvider as ai
from transcript import extract
from pydantic import Field, ValidationError


class Card(ai.Strict):
    id: str
    name: str = Field(min_length=1, max_length=40)
    choices: list[str] = Field(min_length=5, max_length=5)
    note: str
    must: str
    avoid: str


def require(test: object, msg: str = "Check your input and try again.") -> None:
    if not test:
        raise ValueError(msg)


def process(d: dict) -> dict:
    a = d["action"]
    code = d.get("code", "")
    token = d.get("token", "")
    new = a in ("create", "demo")
    if new:
        code = secrets.token_hex(6).upper()
        if a == "demo":
            r = json.loads(Path(__file__).with_name("demoData.json").read_text())
        else:
            r = {
                k: d[k].strip()
                for k in ["origin", "destination", "groupMode", "start", "end"]
            }
            if r["destination"].lower() == "help us decide":
                r["destination"] = ""
            require(r["origin"] and max(map(len, r.values())) <= 80)
            require(
                0
                <= (
                    dt.date.fromisoformat(r["end"]) - dt.date.fromisoformat(r["start"])
                ).days
                < 10,
                "Choose 1 to 10 days in order.",
            )
            r.update(members=[], messages=[], plans=[])
        r.update(code=code, accepted=[], version=int(a == "demo"), status="open")
    else:
        r = store.load(code)
    require(r, "Room not found. Check your code.")
    old = {} if new else copy.deepcopy(r)
    if new or a == "join":
        token = secrets.token_hex(24)
        require(len(r["members"]) < 20, "Room full.")
        if a == "demo":
            me = r["members"][0]
        else:
            me = dict(
                id=secrets.token_hex(6), name="", choices=[], note="", must="", avoid=""
            )
            r["members"].append(me)
        me["secret"] = hashlib.sha256(token.encode()).hexdigest()
    else:
        me = next(
            (
                m
                for m in r["members"]
                if m.get("secret") == hashlib.sha256(token.encode()).hexdigest()
            ),
            None,
        )
        require(me, "Join this room again.")
        if a != "read":
            require(me["choices"] or a == "card")

    def message(
        text: str, kind: str = "chat", sender: str = "Sync", **payload: object
    ) -> None:
        m = dict(sender=sender, text=text, type=kind)
        if payload:
            m["payload"] = payload
        r["messages"].append(m)

    def context() -> dict:
        return {
            k: r[k]
            for k in ["origin", "destination", "groupMode", "start", "end", "accepted"]
        } | {
            "members": [
                {k: v for k, v in m.items() if k != "secret"}
                for m in r["members"]
                if m["choices"]
            ]
        }

    generate = False
    if a == "card":
        card = Card.model_validate(d["card"]).model_dump()
        require(card["id"] == me["id"] and card["name"].strip())
        require(
            all(m is me or m["name"] != card["name"] for m in r["members"]),
            "Choose a unique name.",
        )
        require(
            card["choices"][0] in ["₹8k", "₹15k", "₹25k", "Flexible"]
            and card["choices"][1] in ["2 hrs", "4 hrs", "6+ hrs"]
        )
        me.update(card)
        if r["plans"]:
            message(
                me["name"]
                + " updated preferences: "
                + ", ".join(
                    card["choices"]
                    + [card["must"], "Avoid " + card["avoid"], card["note"]]
                ),
                "change_card",
                status="",
            )
        else:
            generate = True
        if len({m["choices"][4] for m in context()["members"]}) > 1 and not any(
            m["type"] == "poll" for m in r["messages"]
        ):
            message(
                "Different wake-up times. Choose a start.",
                "poll",
                options=["08:00 breakfast", "09:30 café"],
                votes={},
            )
    if a == "choose":
        require(d["destination"] in [s["place"] for s in r.get("shortlist", [])])
        r["destination"] = d["destination"]
        r.pop("shortlist")
        generate = True
    if a in ("chat", "video"):
        text = d["text"].strip()
        require(0 < len(text) <= 2000, "Send 1–2000 characters.")
        message(text, sender=me["name"])
        if a == "video":
            source, note = extract(text)
            if not note:
                message(
                    "Captions unavailable. Paste Reel caption or quick note starting with “Note: ”."
                )
            else:
                v = ai.reality(context(), note)
                message(source + " · " + v.pop("summary"), "video_card", **v)
        else:
            change = ai.analyze(context(), text)
            if change["kind"] == "poll":
                require(len(change["options"]) == 2)
                message(change["summary"], "poll", options=change["options"], votes={})
            elif change["kind"] == "change_card":
                message(
                    "Detected change from " + me["name"] + ": " + change["summary"],
                    "change_card",
                    status="",
                )
    if a in ("vote", "ignore", "apply"):
        m = r["messages"][d["i"]]
        q = m["payload"]
        require(not q.get("status"), "Already resolved.")
        if a == "vote":
            require(d["j"] in (0, 1))
            q["votes"][me["id"]] = d["j"]
        elif a == "ignore":
            q["status"] = "Skipped"
        else:
            decision = m["text"]
            if "votes" in q:
                votes = list(q["votes"].values())
                require(
                    votes.count(0) != votes.count(1),
                    "No winner yet. Ask another member to vote.",
                )
                decision = q["options"][int(votes.count(1) > votes.count(0))]
            q["status"] = "Applied · " + decision
            if m["type"] != "change_card" or not "updated preferences:" in decision:
                r["accepted"].append(decision)
            generate = True
    if generate:
        ctx = context()
        if ai.mock and a == "apply" and r["plans"]:
            ctx["previous"] = r["plans"]
        r.update(ai.plan(ctx))
        if r["plans"]:
            r["version"] += 1
    if a != "read":
        require(
            len(r["messages"]) <= 250, "Demo room history full. Start another room."
        )
        r["updatedAt"] = dt.datetime.now(dt.timezone.utc).isoformat()
        for i, m in enumerate(r["messages"]):
            m.setdefault("stamp", f"{i:08}-" + r["updatedAt"])
        store.save(r, old)
    for member in r["members"]:
        member.pop("secret", None)
    return dict(r, me=me["id"], token=token, mock=ai.mock)


def handle(event: dict, actions: tuple) -> dict:
    try:
        d = json.loads(event["body"])
        require(d["action"] in actions)
        result = process(d)
        status = 200
    except ValidationError:
        status = 422
        result = {"error": "Invalid card or AI response. Check fields and retry."}
    except (ValueError, KeyError, IndexError, TypeError) as e:
        status = 400
        result = {"error": str(e) if type(e) == ValueError else "Check request fields."}
    except Exception as e:
        logging.error(type(e).__name__)
        status = 503
        result = {"error": "Could not save. Refresh the room or retry shortly."}
    print("Request status", status)
    return dict(
        statusCode=status,
        headers={"Content-Type": "application/json"},
        body=json.dumps(result, ensure_ascii=False),
    )


def generatePlan(event: dict, context: object) -> dict:
    return handle(
        event,
        ("read", "create", "demo", "join", "card", "choose", "apply", "ignore", "vote"),
    )


def analyzeChatChange(event: dict, context: object) -> dict:
    return handle(event, ("chat",))


def analyzeVideoLink(event: dict, context: object) -> dict:
    return handle(event, ("video",))
