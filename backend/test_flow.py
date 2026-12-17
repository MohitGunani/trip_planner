"""Offline integration tests. No cloud credentials required."""

import os, unittest

os.environ.update(MOCK_AI="true", LOCAL="true")
from app import process


class Flow(unittest.TestCase):
    def setUp(self) -> None:
        self.room = process(dict(action="demo"))

    def send(self, action: str, **data: object) -> dict:
        return process(
            dict(
                action=action, code=self.room["code"], token=self.room["token"], **data
            )
        )

    def test_demo(self) -> None:
        self.assertRaises(ValueError, self.send, "apply", i=4)
        self.send("vote", i=4, j=1)
        self.assertEqual(self.send("apply", i=4)["version"], 2)
        self.assertEqual(self.send("chat", text="skip temple")["version"], 2)
        self.assertEqual(self.send("ignore", i=6)["version"], 2)
        self.assertEqual(
            self.send("video", text="https://instagram.com/reel/test")["messages"][-1][
                "sender"
            ],
            "Sync",
        )
        self.assertEqual(
            self.send("video", text="Note: steep stairs")["messages"][-1]["payload"][
                "verdict"
            ],
            "Skip",
        )

    def test_join(self) -> None:
        self.room = process(
            dict(
                action="create",
                origin="Delhi",
                destination="",
                start="2026-12-25",
                end="2026-12-26",
                groupMode="Friends",
            )
        )
        m = self.room["members"][0]
        m.update(
            name="Priya",
            choices=["₹8k", "2 hrs", "Veg", "Private room", "Balanced 8 AM"],
        )
        self.assertEqual(len(self.send("card", card=m)["shortlist"]), 3)
        self.assertEqual(len(self.send("choose", destination="Jaipur")["plans"]), 3)
        self.assertEqual(len(self.send("join")["members"]), 2)
        self.assertNotIn("secret", self.send("read")["members"][0])
