import React, { useState as state, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Compass,
  Plus,
  ArrowRight,
  Play,
  Share2,
  Send,
  Copy,
  Users,
  MapPinned,
  KeyRound,
} from "lucide-react";
import lake from "./udaipur.webp";
import "@fontsource-variable/manrope";
import "./style.css";
import demo from "../backend/demoData.json";
type Member = (typeof demo.members)[number];
type Payload = {
  options?: string[];
  votes?: Record<string, number>;
  fit?: string;
  safety?: string;
  verdict?: string;
  status?: string;
};
type Plan = {
  cost: string;
  rooms: string;
  days: string[][];
  receipts: { name: string; status: string; reason: string }[];
};
type Room = Omit<typeof demo, "messages" | "plans"> & {
  code: string;
  me: string;
  version: number;
  plans: Plan[];
  shortlist?: { place: string; scores: Record<string, number> }[];
  messages: { sender: string; text: string; type: string; payload?: Payload }[];
  mock: boolean;
};
const groups = [
  "Budget per person",
  "Daily travel",
  "Food",
  "Room comfort",
  "Wake-up pace",
];
const chips = [
  ["₹8k", "₹15k", "₹25k", "Flexible"],
  ["2 hrs", "4 hrs", "6+ hrs"],
  ["Veg", "Jain/Satvik", "No street food", "Open to all"],
  ["Ground floor/lift", "AC essential", "Private room", "Budget sharing"],
  ["Early bird 6 AM", "Balanced 8 AM", "Relaxed 9:30+ AM"],
];
const tabs = ["Balanced Harmony", "Comfort & Easy Pace", "Budget-Smart"];
const seed: Room = {
  ...demo,
  me: "a",
  code: "UDAIPUR",
  mock: true,
  plans: demo.plans,
  version: 1,
};
function App() {
  const [r, set] = state(seed),
    [screen, go] = state("home"),
    [modal, show] = state(""),
    [index, pick] = state(0),
    [mobile, toggle] = state(false),
    [busy, wait] = state(""),
    [error, warn] = state(""),
    [draft, write] = state(""),
    [code, enter] = state(location.hash.slice(1)),
    [card, edit] = state<Member>(demo.members[0]),
    [preview, review] = state(-1);
  const p = r.plans[index],
    link = location.origin + location.pathname + "#" + r.code;
  const token = React.useRef("");
  const sequence = React.useRef(0);
  const pending = React.useRef(false);
  const history = React.useRef<HTMLDivElement>(null);
  useEffect(() => {
    const key = location.hash.slice(1);
    if (!key) return;
    const saved = sessionStorage.getItem("trip-" + key);
    if (saved) void run("resume", { code: key, token: saved });
    else show("Join trip");
  }, []);
  useEffect(() => {
    const el = history.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [r.messages.length, screen, mobile]);
  useEffect(() => {
    if (screen === "home") return;
    const timer = setInterval(() => {
      if (!pending.current && !document.hidden) void run("read");
    }, 4000);
    return () => clearInterval(timer);
  }, [r, screen]);
  async function run(action: string, data: Record<string, unknown> = {}) {
    // A member action takes precedence over a background refresh.
    if (pending.current && action === "read") return;
    const request = ++sequence.current;
    pending.current = true;
    if (
      action === "chat" &&
      /youtu\.be|youtube\.com|instagram\.com|^note:|^reel:/i.test(draft)
    )
      action = "video";
    if (action !== "read") {
      warn("");
      wait(
        (
          {
            video: "Checking group fit…",
            chat: "Checking for changes…",
            apply: "Updating itinerary…",
            card: "Saving preferences…",
            choose: "Planning your days…",
          } as Record<string, string>
        )[action] || "Syncing…",
      );
    }
    try {
      const route =
        action === "video"
          ? "analyzeVideoLink"
          : action === "chat"
            ? "analyzeChatChange"
            : "generatePlan";
      const response = await fetch(
        (import.meta.env.VITE_API_URL || "/api") + "/" + route,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: action === "resume" ? "read" : action,
            code: r.code,
            token: token.current,
            ...data,
          }),
          signal: AbortSignal.timeout(31000),
        },
      );
      const result = await response.json();
      if (request !== sequence.current) return;
      if (!response.ok)
        throw Error(result.error || "Sync failed. Please retry.");
      const room: Room = result;
      token.current = result.token;
      set(room);
      if (action !== "read") {
        sessionStorage.setItem("trip-" + room.code, result.token);
        window.history.replaceState(null, "", "#" + room.code);
      }
      if (action === "read") return;
      if (action === "chat" || action === "video") write("");
      if (
        action === "create" ||
        action === "join" ||
        (action === "resume" &&
          !room.members.find((m) => m.id === room.me)?.choices.length)
      ) {
        edit(room.members.find((m) => m.id === room.me)!);
        go("card");
      } else go("room");
      show("");
    } catch (e) {
      if (request !== sequence.current) return;
      if (action === "resume") show("Join trip");
      warn(
        e instanceof Error && e.message && !e.message.includes("JSON")
          ? e.message
          : "Connection failed. Check the API and retry.",
      );
    } finally {
      if (request !== sequence.current) return;
      pending.current = false;
      wait("");
    }
  }
  function copy(s: string) {
    if (!navigator.clipboard) {
      window.prompt("Copy this text", s);
      return;
    }
    navigator.clipboard
      .writeText(s)
      .then(() => warn("Copied!"))
      .catch(() => warn("Select the text and copy manually."));
  }
  const share =
    p &&
    [
      `🧭 *${r.origin} → ${r.destination}* • ${r.start} – ${r.end}`,
      tabs[index],
      "Estimated range per person: " + p.cost,
      "Planning guidance: " + p.rooms,
      ...p.days.map((day, i) => "*Day " + (i + 1) + "*\n" + day.join("\n")),
    ].join("\n\n");
  const controls = (
    <>
      <button onClick={() => copy(link)}>
        <Copy />
        {r.code}
      </button>
      <button
        onClick={() => {
          edit(r.members.find((m) => m.id === r.me)!);
          go("card");
        }}
      >
        My Nakhre
      </button>
      {p && (
        <button className="primary" onClick={() => show("Share trip")}>
          <Share2 />
          Share
        </button>
      )}
    </>
  );
  return (
    <>
      <header>
        <button
          className="logo"
          onClick={() => location.assign(location.pathname)}
        >
          <Compass />
          <span>
            Trip<b>Sync</b>
          </span>
        </button>
        {screen === "room" ? (
          controls
        ) : screen === "home" ? (
          <button className="light" onClick={() => show("Join trip")}>
            <KeyRound />
            Join trip
          </button>
        ) : (
          <button onClick={() => copy(link)}>
            <Copy />
            {r.code}
          </button>
        )}
      </header>
      {screen === "home" ? (
        <main>
          <img
            className="scene"
            src={lake}
            alt="A boat crossing Lake Pichola near Udaipur’s palaces"
          />
          <section className="hero">
            <small>
              <MapPinned /> AI GROUP TRIP PLANNER
            </small>
            <h1>
              Plan your trip,
              <br />
              <em>together.</em>
            </h1>
            <p>
              Share your travel ideas, compare budgets and vote on an itinerary
              that works for everyone.
            </p>
            <div className="flex gap-3 flex-wrap">
              <button
                className="primary"
                onClick={() => show("Create new trip")}
              >
                <Plus />
                Create New Trip
              </button>
              <button className="light" onClick={() => show("Join trip")}>
                Join with Code or Link <ArrowRight />
              </button>
            </div>
            <button className="demo" onClick={() => run("demo")}>
              <Play />
              Load Demo Family Trip
            </button>
          </section>
        </main>
      ) : screen === "card" ? (
        <form
          className="box mx-auto max-w-2xl my-5"
          onSubmit={(e) => {
            e.preventDefault();
            run("card", { card });
          }}
        >
          <small>
            <Users />
            {r.members.filter((m) => m.choices.length).length}/
            {r.members.length} Ready •{" "}
            {r.members
              .filter((m) => m.choices.length)
              .map((m) => m.name)
              .join(", ")}
          </small>
          <h2>Your Nakhre</h2>
          <label>
            Name
            <input
              required
              value={card.name}
              onChange={(e) => edit({ ...card, name: e.target.value })}
            />
          </label>
          {groups.map((g, i) => (
            <fieldset key={g}>
              <legend>{g}</legend>
              {chips[i].map((c) => (
                <button
                  key={c}
                  type="button"
                  className={card.choices[i] === c ? "active" : ""}
                  onClick={() => {
                    let choices = [...card.choices];
                    choices[i] = c;
                    edit({ ...card, choices });
                  }}
                >
                  {c}
                </button>
              ))}
            </fieldset>
          ))}
          {(["must", "avoid", "note"] as const).map((k, i) => (
            <label key={k}>
              {["Must-do tags", "Hard-no tags", "Any other nakhre?"][i]}
              <input
                placeholder={
                  i === 2
                    ? "Papa cannot climb steep stairs…"
                    : "Separate with commas"
                }
                value={card[k]}
                onChange={(e) => edit({ ...card, [k]: e.target.value })}
              />
            </label>
          ))}
          <button
            disabled={card.choices.filter(Boolean).length !== 5}
            className="primary"
          >
            {p
              ? "Save & propose changes"
              : "Open Group Workspace & Generate Plans"}
          </button>
        </form>
      ) : (
        <article>
          <div className="flex justify-between items-center flex-wrap">
            <h2>
              {r.origin} → {r.destination || "Help us decide"}
            </h2>
            <div>
              {r.start} – {r.end} · {r.members.length} members ·{" "}
              {r.mock ? "Local simulation" : "Bedrock"} · v{r.version}
            </div>
          </div>
          <div className="md:hidden">
            <button onClick={() => toggle(false)}>Chat</button>
            <button onClick={() => toggle(true)}>Live Itinerary</button>
          </div>
          <div className="grid md:grid-cols-[.85fr_1.15fr] gap-5">
            <section
              className={"box flex-col " + (mobile ? "hidden md:flex" : "flex")}
            >
              <h3>Group chat</h3>
              <div ref={history} className="scroll grow">
                {r.messages.map(({ sender, text, type, payload: q }, i) => (
                  <div key={i} className={q ? "bubble ai" : "bubble"}>
                    <b>
                      {sender} {type === "video_card" && "· Trip Check"}{" "}
                      {type === "poll" && "· Quick vote"}{" "}
                      {type === "change_card" && "· Change proposal"}
                    </b>
                    <div>{text}</div>
                    {q && (
                      <>
                        <strong>{q.verdict}</strong>
                        <div>{q.safety}</div>
                        <div>{q.fit}</div>
                        {q.status ? (
                          <small>{q.status}</small>
                        ) : type === "poll" ? (
                          <>
                            {q.options?.map((o, j) => (
                              <button
                                className={
                                  q.votes?.[r.me] === j ? "active" : ""
                                }
                                key={j}
                                onClick={() => run("vote", { i, j })}
                              >
                                {o} ·{" "}
                                {
                                  Object.values(q.votes || {}).filter(
                                    (v) => v === j,
                                  ).length
                                }
                              </button>
                            ))}
                            <button onClick={() => run("apply", { i })}>
                              Apply winner
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              className="primary"
                              onClick={() => {
                                review(i);
                                show("Preview change");
                              }}
                            >
                              {type === "video_card"
                                ? "Add to Itinerary"
                                : "Preview & Apply"}
                            </button>
                            <button onClick={() => run("ignore", { i })}>
                              {q.fit ? "Skip" : "Ignore"}
                            </button>
                          </>
                        )}
                      </>
                    )}
                  </div>
                ))}
              </div>
              <form
                className="flex items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (draft.trim()) run("chat", { text: draft });
                }}
              >
                <input
                  placeholder="Message, YouTube link or Reel note…"
                  value={draft}
                  onChange={(e) => write(e.target.value)}
                />
                <button className="primary" aria-label="Send">
                  <Send />
                </button>
              </form>
            </section>
            <section
              className={"box scroll " + (!mobile ? "hidden md:block" : "")}
            >
              <h3>{p ? "Live itinerary" : "Choose a destination"}</h3>
              {!p &&
                r.shortlist?.map((s) => (
                  <button
                    className="block my-3"
                    key={s.place}
                    onClick={() => run("choose", { destination: s.place })}
                  >
                    {s.place} ·{" "}
                    {Object.entries(s.scores)
                      .map(([n, v]) => n + " " + v + "%")
                      .join(" · ")}
                  </button>
                ))}
              {p && (
                <>
                  {tabs.map((t, i) => (
                    <button
                      className={i === index ? "active" : ""}
                      key={t}
                      onClick={() => pick(i)}
                    >
                      {t}
                    </button>
                  ))}
                  <div className="bubble ai">
                    <b>Estimated range · {p.cost} / person</b>
                    <div>Planning guidance · {p.rooms}</div>
                  </div>
                  <h3>Nakhre receipt</h3>
                  {p.receipts.map((a, i) => (
                    <details key={i}>
                      <summary>
                        {a.name}{" "}
                        <strong className={a.status}>{a.status}</strong>
                      </summary>
                      {a.reason}
                    </details>
                  ))}
                  {p.days.map((day, i) => (
                    <div key={i}>
                      <h3>Day {i + 1}</h3>
                      {day.map((s, j) => (
                        <div className="slot" key={j}>
                          {s}
                        </div>
                      ))}
                    </div>
                  ))}
                </>
              )}
            </section>
          </div>
        </article>
      )}
      {modal && (
        <aside>
          <section className="box">
            <button className="float-right" onClick={() => show("")}>
              Close
            </button>
            <h2>{modal}</h2>
            {modal === "Join trip" ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  run("join", {
                    code: code.split("#").pop()?.trim().toUpperCase(),
                  });
                }}
              >
                <input
                  required
                  placeholder="Trip code or link"
                  value={code}
                  onChange={(e) => enter(e.target.value)}
                />
                <button className="primary">Join trip</button>
              </form>
            ) : modal === "Create new trip" ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  run(
                    "create",
                    Object.fromEntries(new FormData(e.currentTarget)),
                  );
                }}
              >
                <select name="groupMode">
                  <option>Family</option>
                  <option>Friends</option>
                </select>
                {["origin", "destination", "start", "end"].map((n, i) => (
                  <label key={n}>
                    {n}
                    <input
                      name={n}
                      type={i > 1 ? "date" : "text"}
                      required={i !== 1}
                      placeholder={i ? "Help us decide" : "Origin city"}
                    />
                  </label>
                ))}
                <button className="primary">Create room</button>
              </form>
            ) : modal === "Share trip" ? (
              <>
                <pre className="whitespace-pre-wrap">{share}</pre>
                <button className="primary" onClick={() => copy(share)}>
                  Copy for WhatsApp
                </button>
              </>
            ) : (
              <>
                <p>{r.messages[preview]?.text}</p>
                <p>Regenerate all three options with this change?</p>
                <button
                  className="primary"
                  onClick={() => run("apply", { i: preview })}
                >
                  Apply change
                </button>
              </>
            )}
          </section>
        </aside>
      )}
      {busy && (
        <aside>
          <b className="box">{busy}</b>
        </aside>
      )}
      {error && (
        <button role="alert" className="toast" onClick={() => warn("")}>
          {error} ×
        </button>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
