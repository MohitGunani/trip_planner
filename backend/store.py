import os, copy, json
from decimal import Decimal
from typing import Any

memory: dict[str, dict] = {}
local = os.getenv("LOCAL") == "true"


def table(name: str) -> Any:
    import boto3

    return boto3.resource("dynamodb").Table(os.environ[name])


def rows(name: str, code: str, latest: bool = False) -> list:
    from boto3.dynamodb.conditions import Key

    t = table(name)
    args = dict(
        KeyConditionExpression=Key("tripId").eq(code),
        ConsistentRead=True,
        ScanIndexForward=not latest,
    )
    if latest:
        args["Limit"] = 1
    out = []
    while True:
        page = t.query(**args)
        out.extend(page["Items"])
        if "LastEvaluatedKey" not in page or latest:
            return out
        args["ExclusiveStartKey"] = page["LastEvaluatedKey"]


def load(code: str) -> dict:
    if local:
        return copy.deepcopy(memory.get(code, {}))
    r = table("Trips").get_item(Key={"tripId": code}, ConsistentRead=True).get("Item")
    if not r:
        return {}
    r["members"] = [x["data"] for x in rows("Members", code)]
    r["messages"] = [x["data"] for x in rows("Messages", code)]
    versions = rows("Itineraries", code, True)
    r["plans"] = versions[0]["options"] if versions else []
    return json.loads(json.dumps(r, default=int))


def save(r: dict, old: dict) -> None:
    # Commit changed rows and guard against concurrent replans/votes.
    r["revision"] = old.get("revision", 0) + 1
    code = r["code"]
    if local:
        memory[code] = copy.deepcopy(r)
        return
    import boto3
    from boto3.dynamodb.types import TypeSerializer

    enc = TypeSerializer().serialize
    writes = []

    def put(name: str, item: dict, **kwargs: Any) -> None:
        writes.append(
            {
                "Put": dict(
                    TableName=os.environ[name],
                    Item={k: enc(v) for k, v in dict(item, tripId=code).items()},
                    **kwargs
                )
            }
        )

    guard = (
        dict(
            ConditionExpression="revision = :v",
            ExpressionAttributeValues={":v": enc(old["revision"])},
        )
        if old
        else dict(ConditionExpression="attribute_not_exists(tripId)")
    )
    put(
        "Trips",
        {k: v for k, v in r.items() if k not in ["messages", "members", "plans"]},
        **guard
    )
    for m in r["members"]:
        if m not in old.get("members", []):
            put(
                "Members",
                dict(
                    memberId=m["id"],
                    name=m["name"],
                    constraints=m["choices"],
                    freeText=m["note"],
                    updatedAt=r["updatedAt"],
                    data=m,
                ),
            )
    for i, m in enumerate(r["messages"]):
        if i >= len(old.get("messages", [])) or old["messages"][i] != m:
            put("Messages", dict(createdAt=m["stamp"], data=m, **m))
    if r["version"] > old.get("version", 0):
        put(
            "Itineraries",
            dict(
                version=r["version"],
                options=r["plans"],
                receipts=[p["receipts"] for p in r["plans"]],
                createdAt=r["updatedAt"],
            ),
        )
    boto3.client("dynamodb").transact_write_items(TransactItems=writes)
